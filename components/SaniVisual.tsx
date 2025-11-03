
import React from 'react';
import type { ConnectionState } from '../types';

interface SaniVisualProps {
  connectionState: ConnectionState;
}

const StatusIndicator: React.FC<{ state: ConnectionState }> = ({ state }) => {
  const baseClasses = "absolute bottom-4 right-4 text-xs font-bold uppercase px-3 py-1 rounded-full flex items-center gap-2 transition-all duration-300";
  
  switch (state) {
    case 'connected':
      return <div className={`${baseClasses} bg-blue-500/20 text-blue-300 ring-1 ring-blue-500`}><span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></span>Active</div>;
    case 'connecting':
      return <div className={`${baseClasses} bg-yellow-500/20 text-yellow-300 ring-1 ring-yellow-500`}>Connecting...</div>;
    case 'error':
      return <div className={`${baseClasses} bg-red-500/20 text-red-300 ring-1 ring-red-500`}>Error</div>;
    case 'idle':
    default:
      return <div className={`${baseClasses} bg-gray-500/20 text-gray-300 ring-1 ring-gray-500`}>Offline</div>;
  }
};

export const SaniVisual: React.FC<SaniVisualProps> = ({ connectionState }) => {
  const connected = connectionState === 'connected' || connectionState === 'connecting';

  return (
    <div className="relative aspect-square w-full max-w-md mx-auto group">
      <div 
        className={`absolute inset-0 bg-blue-500 rounded-full transition-all duration-1000 ${connected ? 'blur-3xl opacity-20' : 'blur-xl opacity-10'}`}
      ></div>
      <img
        src="https://picsum.photos/seed/sani-ai/800/800"
        alt="SANI Visual Anchor"
        className={`w-full h-full object-cover rounded-lg shadow-2xl transition-all duration-500 border border-gray-800 ${connected ? 'grayscale-0 scale-100' : 'grayscale scale-95'}`}
      />
       <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20 rounded-lg"></div>
      <StatusIndicator state={connectionState} />
    </div>
  );
};
