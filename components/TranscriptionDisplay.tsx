
import React, { useEffect, useRef } from 'react';
import type { Transcript } from '../types';

interface TranscriptionDisplayProps {
  transcripts: Transcript[];
  currentUserInput: string;
  currentSaniOutput: string;
}

const SpeakerLabel: React.FC<{ speaker: 'user' | 'sani' }> = ({ speaker }) => {
  const isUser = speaker === 'user';
  return (
    <div className={`text-xs font-bold uppercase tracking-wider ${isUser ? 'text-gray-400' : 'text-blue-400'}`}>
      {isUser ? 'You' : 'Sani'}
    </div>
  );
};

export const TranscriptionDisplay: React.FC<TranscriptionDisplayProps> = ({ transcripts, currentUserInput, currentSaniOutput }) => {
  const endOfMessagesRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts, currentUserInput, currentSaniOutput]);

  return (
    <div className="flex-1 p-4 sm:p-6 overflow-y-auto bg-black">
      <div className="space-y-6">
        {transcripts.map((transcript, index) => (
          <div key={index}>
            <SpeakerLabel speaker={transcript.speaker} />
            <p className="text-gray-200 leading-relaxed">{transcript.text}</p>
          </div>
        ))}
        {currentUserInput && (
          <div>
            <SpeakerLabel speaker="user" />
            <p className="text-gray-400 italic leading-relaxed">{currentUserInput}</p>
          </div>
        )}
        {currentSaniOutput && (
          <div>
            <SpeakerLabel speaker="sani" />
            <p className="text-blue-300 italic leading-relaxed">{currentSaniOutput}</p>
          </div>
        )}
        <div ref={endOfMessagesRef} />
      </div>
    </div>
  );
};
