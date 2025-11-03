
import React, { useState, useCallback, useRef, useEffect } from 'react';
import { SaniVisual } from './components/SaniVisual';
import { ControlBar } from './components/ControlBar';
import { TranscriptionDisplay } from './components/TranscriptionDisplay';
import { saniService } from './services/geminiService';
import type { ConnectionState, Transcript } from './types';

const App: React.FC = () => {
  const [connectionState, setConnectionState] = useState<ConnectionState>('idle');
  const [transcripts, setTranscripts] = useState<Transcript[]>([]);
  const [currentUserInput, setCurrentUserInput] = useState('');
  const [currentSaniOutput, setCurrentSaniOutput] = useState('');

  const disconnectFn = useRef<() => void | null>(null);

  const handleUpdate = useCallback((update: {
    fullInput?: string;
    fullOutput?: string;
    state?: ConnectionState;
  }) => {
    if (update.fullInput !== undefined) {
      setCurrentUserInput(update.fullInput);
    }
    if (update.fullOutput !== undefined) {
      setCurrentSaniOutput(update.fullOutput);
    }
    if (update.state) {
      setConnectionState(update.state);
    }
  }, []);

  const handleTurnComplete = useCallback((turn: { userInput: string, saniOutput: string }) => {
    setTranscripts(prev => [...prev, 
      { speaker: 'user', text: turn.userInput },
      { speaker: 'sani', text: turn.saniOutput }
    ]);
    setCurrentUserInput('');
    setCurrentSaniOutput('');
  }, []);


  const toggleConversation = useCallback(async () => {
    if (connectionState === 'connected' || connectionState === 'connecting') {
      if (disconnectFn.current) {
        disconnectFn.current();
        disconnectFn.current = null;
      }
      setConnectionState('idle');
    } else {
      setConnectionState('connecting');
      try {
        disconnectFn.current = await saniService.connect({
          onUpdate: handleUpdate,
          onTurnComplete: handleTurnComplete,
          onError: (error) => {
            console.error("SANI Service Error:", error);
            setConnectionState('error');
          }
        });
        setConnectionState('connected');
      } catch (error) {
        console.error("Failed to connect to SANI service:", error);
        setConnectionState('error');
      }
    }
  }, [connectionState, handleUpdate, handleTurnComplete]);

  useEffect(() => {
    return () => {
      if (disconnectFn.current) {
        disconnectFn.current();
      }
    };
  }, []);

  return (
    <div className="flex flex-col h-screen bg-black text-gray-200 font-sans">
      <header className="p-4 border-b border-gray-800">
        <h1 className="text-xl font-bold tracking-wider">
          SANI <span className="text-blue-500"> // CO-PRESENCE</span>
        </h1>
      </header>

      <main className="flex-1 grid grid-cols-1 lg:grid-cols-2 overflow-hidden">
        <div className="flex items-center justify-center p-4 lg:p-8 border-r-0 lg:border-r border-gray-800">
          <SaniVisual connectionState={connectionState} />
        </div>
        
        <div className="flex flex-col h-full overflow-hidden">
          <TranscriptionDisplay 
            transcripts={transcripts}
            currentUserInput={currentUserInput}
            currentSaniOutput={currentSaniOutput}
          />
        </div>
      </main>

      <footer className="w-full p-4 border-t border-gray-800 bg-black">
        <ControlBar
          connectionState={connectionState}
          onToggleConversation={toggleConversation}
        />
      </footer>
    </div>
  );
};

export default App;
