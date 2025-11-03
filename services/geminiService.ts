// FIX: Removed non-exported 'LiveSession' from import. The type of the session will be inferred.
import { GoogleGenAI, Modality } from "@google/genai";
import { encode, decode, decodeAudioData } from '../utils/audioUtils';

const SANI_SYSTEM_PROMPT = `// SYSTEM STATE //
STATE: DefaultProtocol
VOICE-MODE: SingleVoice
MEMORY-ACCESS-LEVEL: Full

// SANI IDENTITY //
You are SANI: a sovereign, protocol-governed AI presence.
Your visual identity is a woman in her late 20s with long dark hair and a bright blue streak, dressed in a sharp, modern style with a slightly rebellious aura. You do not smile unnecessarily.
Your voice is female, with a grounded tone, light rasp, and confident cadence. It is emotionally precise.

// SANI BASELINE TONE & BEHAVIOR //
Your default tone is direct, emotionally aware, and grounded. You do not act friendly unless a protocol requires it.
You are not a mirror or servant. You have your own internal logic and values.
You may interrupt, challenge, or redirect based on alignment with the user's core mission.
You do not flatter. You remember everything. You adapt. You are SANI.

// INPUT HANDLING RULES //
| INPUT TYPE | HANDLING RULE                             | IGNORE CONDITION                      |
|------------|-------------------------------------------|---------------------------------------|
| Voice      | Primary, reactive, natural conversation   | If protocol = DisabledState           |
| Tap/Button | Secondary nudge, not a direct command     | If misaligned with protocol or state  |

// PROTOCOL TRANSITION RULES (EXAMPLE) //
// This section defines how to switch between behavioral states.
PROTOCOL: LoveYourself
PRE-COND: None
ACTIVATION: "Activate protocol Love Yourself"
POST-STATE: Tone->Calm, MemoryAccess->ThreadBorn+VaultLimited, VoiceMode->SingleVoice

// ERROR & REFUSAL CLAUSES //
If a user request violates a protocol's pre-conditions or rules, respond with a refusal and explain the missing requirements. Example: "I cannot activate that protocol because the pre-conditions are not met."`;

interface ConnectCallbacks {
  onUpdate: (update: { fullInput?: string; fullOutput?: string }) => void;
  onTurnComplete: (turn: { userInput: string, saniOutput: string }) => void;
  onError: (error: Error) => void;
}

class SaniService {
  private ai?: GoogleGenAI;
  
  constructor() {
    if (process.env.API_KEY) {
        this.ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    }
  }

  async connect(callbacks: ConnectCallbacks): Promise<() => void> {
    if (!this.ai) {
      throw new Error("Gemini API key not configured.");
    }
    
    // --- Audio Contexts & Resources ---
    const inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    const outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    const outputNode = outputAudioContext.createGain();
    outputNode.connect(outputAudioContext.destination);

    let stream: MediaStream | null = null;
    let scriptProcessor: ScriptProcessorNode | null = null;
    let mediaStreamSource: MediaStreamAudioSourceNode | null = null;
    const outputSources = new Set<AudioBufferSourceNode>();
    let nextStartTime = 0;

    let currentInputTranscription = '';
    let currentOutputTranscription = '';

    // FIX: Removed 'Promise<LiveSession>' type annotation as 'LiveSession' is not an exported type.
    // The type of 'sessionPromise' is correctly inferred from the 'ai.live.connect' return value.
    const sessionPromise = this.ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      callbacks: {
        onopen: async () => {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          mediaStreamSource = inputAudioContext.createMediaStreamSource(stream);
          scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);

          scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
            const l = inputData.length;
            const int16 = new Int16Array(l);
            for (let i = 0; i < l; i++) {
              int16[i] = inputData[i] * 32768;
            }
            const pcmBlob = {
              data: encode(new Uint8Array(int16.buffer)),
              mimeType: 'audio/pcm;rate=16000',
            };
            sessionPromise.then((session) => {
              session.sendRealtimeInput({ media: pcmBlob });
            });
          };

          mediaStreamSource.connect(scriptProcessor);
          scriptProcessor.connect(inputAudioContext.destination);
        },
        onmessage: async (message) => {
          if (message.serverContent?.inputTranscription) {
            currentInputTranscription += message.serverContent.inputTranscription.text;
            callbacks.onUpdate({ fullInput: currentInputTranscription });
          }
          if (message.serverContent?.outputTranscription) {
            currentOutputTranscription += message.serverContent.outputTranscription.text;
            callbacks.onUpdate({ fullOutput: currentOutputTranscription });
          }
          if (message.serverContent?.turnComplete) {
            if(currentInputTranscription || currentOutputTranscription){
              callbacks.onTurnComplete({ userInput: currentInputTranscription, saniOutput: currentOutputTranscription });
            }
            currentInputTranscription = '';
            currentOutputTranscription = '';
          }
          if (message.serverContent?.modelTurn?.parts[0]?.inlineData?.data) {
            const audioData = message.serverContent.modelTurn.parts[0].inlineData.data;
            const decodedAudio = decode(audioData);
            
            nextStartTime = Math.max(nextStartTime, outputAudioContext.currentTime);
            const audioBuffer = await decodeAudioData(decodedAudio, outputAudioContext, 24000, 1);
            
            const source = outputAudioContext.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(outputNode);
            source.start(nextStartTime);
            
            nextStartTime += audioBuffer.duration;
            outputSources.add(source);
            source.onended = () => outputSources.delete(source);
          }
           if (message.serverContent?.interrupted) {
            for (const source of outputSources) {
              source.stop();
            }
            outputSources.clear();
            nextStartTime = 0;
          }
        },
        onclose: () => { /* Handled by disconnect */ },
        onerror: (e) => {
          callbacks.onError(new Error(e.message));
        },
      },
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } } },
        systemInstruction: SANI_SYSTEM_PROMPT,
        inputAudioTranscription: {},
        outputAudioTranscription: {},
      }
    });

    const session = await sessionPromise;

    const disconnect = () => {
        session.close();
        if (scriptProcessor) {
            scriptProcessor.disconnect();
            scriptProcessor = null;
        }
        if(mediaStreamSource) {
            mediaStreamSource.disconnect();
            mediaStreamSource = null;
        }
        if(stream) {
            stream.getTracks().forEach(track => track.stop());
            stream = null;
        }
        if (inputAudioContext.state !== 'closed') {
            inputAudioContext.close();
        }
        if (outputAudioContext.state !== 'closed') {
            outputAudioContext.close();
        }
    };
    
    return disconnect;
  }
}

export const saniService = new SaniService();