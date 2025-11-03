
import React from 'react';
import type { ConnectionState } from '../types';

interface ControlBarProps {
  connectionState: ConnectionState;
  onToggleConversation: () => void;
}

const MicIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM10.75 18.25a.75.75 0 0 0 0 1.5h2.5a.75.75 0 0 0 0-1.5h-2.5z"></path>
    <path d="M12 15a5 5 0 0 0 5-5V5a5 5 0 0 0-10 0v5a5 5 0 0 0 5 5zM11 5a1 1 0 0 1 2 0v6a1 1 0 0 1-2 0V5z"></path>
  </svg>
);


export const ControlBar: React.FC<ControlBarProps> = ({ connectionState, onToggleConversation }) => {
  const isConnecting = connectionState === 'connecting';
  const isConnected = connectionState === 'connected';

  let buttonClasses = "w-16 h-16 rounded-full flex items-center justify-center transition-all duration-300 ease-in-out focus:outline-none focus:ring-4";
  let buttonText = "Start";

  if (isConnecting) {
    buttonClasses += " bg-yellow-500 text-black animate-pulse focus:ring-yellow-300";
    buttonText = "Connecting";
  } else if (isConnected) {
    buttonClasses += " bg-red-600 text-white hover:bg-red-700 focus:ring-red-400";
    buttonText = "Stop";
  } else {
    buttonClasses += " bg-blue-600 text-white hover:bg-blue-700 focus:ring-blue-400";
    buttonText = "Connect";
  }

  return (
    <div className="flex flex-col items-center justify-center space-y-2">
       <button
        onClick={onToggleConversation}
        disabled={isConnecting}
        className={buttonClasses}
        aria-label={buttonText}
      >
        <MicIcon className="w-8 h-8"/>
      </button>
      <p className="text-sm text-gray-400 uppercase tracking-wider">{buttonText}</p>
    </div>
  );
};
