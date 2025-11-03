
export type ConnectionState = 'idle' | 'connecting' | 'connected' | 'error';

export interface Transcript {
  speaker: 'user' | 'sani';
  text: string;
}
