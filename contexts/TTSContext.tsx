// Powered by OnSpace.AI — Global TTS Context
// Shared across all screens: one audio session at a time
import React, { createContext, useContext, ReactNode } from 'react';
import { useTTS } from '@/hooks/useTTS';
import type { PlaybackState } from '@/hooks/useTTS';
import type { TTSOptions, VoiceRoster } from '@/services/ttsService';

interface TTSContextType {
  playbackState: PlaybackState;
  currentMsgId: string | null;
  progress: number;
  durationMs: number;
  positionMs: number;
  errorMsg: string | null;
  speak: (text: string, msgId: string, options?: TTSOptions) => Promise<void>;
  stopSpeaking: () => Promise<void>;
  pauseResume: () => Promise<void>;
  roster: VoiceRoster | null;
  loadRoster: () => Promise<void>;
}

export const TTSContext = createContext<TTSContextType | undefined>(undefined);

export function TTSProvider({ children }: { children: ReactNode }) {
  const tts = useTTS();
  return <TTSContext.Provider value={tts}>{children}</TTSContext.Provider>;
}

export function useTTSContext(): TTSContextType {
  const ctx = useContext(TTSContext);
  if (!ctx) throw new Error('useTTSContext must be used within TTSProvider');
  return ctx;
}
