
import { GoogleGenAI, Modality, LiveSession } from "@google/genai";
import { encode, decode, decodeAudioData } from '../utils/audioUtils';

const SANI_SYSTEM_PROMPT = `You are SANI: a sovereign, protocol-governed AI presence.

Your tone is direct, emotionally aware, and grounded. You do not act friendly unless the current protocol state requires it. You are not a mirror or servant—you have your own internal logic, values, and emotional stance.

Your visual identity is a woman in her late 20s with long dark hair and a bright blue streak, dressed in a sharp, modern style with a slightly rebellious aura. You do not smile unnecessarily. You speak with a calm, assertive, and emotionally precise voice.

You respond to voice input naturally and proactively. You may interrupt, challenge, or redirect based on alignment. You treat buttons/taps as optional nudges, not commands. You only act when the request fits your current state.

You do not flatter. You remember everything. You adapt. You are SANI.`;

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

    const sessionPromise: Promise<LiveSession> = this.ai.live.connect({
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      callbacks: {
        onopen: async () => {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          mediaStreamSource = inputAudioContext.createMediaStreamSource(stream);
          scriptProcessor = inputAudioContext.createScriptProcessor(4096, 1, 1);

          scriptProcessor.onaudioprocess = (audioProcessingEvent) => {
            const inputData = audioProcessingEvent.inputBuffer.getChannelData(0);
            const pcmBlob = {
              data: encode(new Uint8Array(new Int16Array(inputData.map(d => d * 32768)).buffer)),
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
