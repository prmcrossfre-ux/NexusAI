// Powered by OnSpace.AI — TTS Service
import { getSupabaseClient } from '@/template/core';
import { FunctionsHttpError } from '@supabase/supabase-js';

export interface VoiceOption {
  id: string;
  label: string;
  lang?: string;
  gender?: string;
}

export interface VoiceRoster {
  qwen: VoiceOption[];
  gemini: VoiceOption[];
}

export interface TTSResult {
  audioBase64?: string;
  mimeType?: string;
  audioUrl?: string;
  error?: string;
}

export interface TTSOptions {
  provider?: 'qwen' | 'gemini';
  voice?: string;
  speed?: number;
  stylePrompt?: string;
  voiceCloneUrl?: string;
  voicePrompt?: string;
  cacheKey?: string;
}

// Provider & voice display metadata for UI
export const PROVIDER_META = {
  qwen: {
    label: 'Qwen TTS',
    icon: '🎙️',
    color: '#A855F7',
    description: 'Alibaba · Голосовое клонирование',
    supportsCloning: true,
    supportsPrompt: true,
  },
  gemini: {
    label: 'Gemini TTS',
    icon: '✨',
    color: '#4285F4',
    description: 'Google · 30 голосов · Style prompts',
    supportsCloning: false,
    supportsPrompt: true,
  },
} as const;

// Default fallback voices for quick use
export const DEFAULT_VOICES: Record<string, { qwen: string; gemini: string }> = {
  female: { qwen: 'cherry', gemini: 'Zephyr' },
  male:   { qwen: 'ethan',  gemini: 'Puck'   },
  warm:   { qwen: 'serena', gemini: 'Sulafat' },
  deep:   { qwen: 'dylan',  gemini: 'Charon' },
};

let _cachedRoster: VoiceRoster | null = null;

export async function fetchVoiceRoster(): Promise<VoiceRoster> {
  if (_cachedRoster) return _cachedRoster;

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.functions.invoke('ai-tts', {
    body: { action: 'list_voices' },
  });

  if (error) throw new Error('Failed to load voice roster');
  _cachedRoster = data as VoiceRoster;
  return _cachedRoster;
}

export async function synthesizeSpeech(
  text: string,
  options: TTSOptions = {}
): Promise<TTSResult> {
  if (!text?.trim()) return { error: 'Empty text' };

  const supabase = getSupabaseClient();
  const { data, error } = await supabase.functions.invoke('ai-tts', {
    body: {
      action: 'synthesize',
      text,
      provider: options.provider ?? 'qwen',
      voice: options.voice,
      speed: options.speed ?? 1.0,
      stylePrompt: options.stylePrompt,
      voiceCloneUrl: options.voiceCloneUrl,
      voicePrompt: options.voicePrompt,
      cacheKey: options.cacheKey,
    },
  });

  if (error) {
    let errorMessage = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const textContent = await error.context?.text();
        errorMessage = textContent || error.message;
      } catch {}
    }
    return { error: errorMessage };
  }

  return {
    audioBase64: data?.audioBase64,
    mimeType: data?.mimeType ?? 'audio/mp3',
    audioUrl: data?.audioUrl,
  };
}

// Build a data URI from base64 audio for expo-av playback
export function buildAudioUri(audioBase64: string, mimeType: string): string {
  return `data:${mimeType};base64,${audioBase64}`;
}

// Trim TTS text: strip markdown/images/URLs and limit length
export function cleanTextForTTS(raw: string): string {
  return raw
    .replace(/!\[.*?\]\(.*?\)/g, '')        // remove markdown images
    .replace(/\[.*?\]\(.*?\)/g, '')          // remove markdown links
    .replace(/https?:\/\/\S+/g, '')          // remove bare URLs
    .replace(/```[\s\S]*?```/g, '')          // remove code blocks
    .replace(/`[^`]+`/g, '')                 // remove inline code
    .replace(/[*_~#>]+/g, '')                // remove markdown markers
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}

// Voice profile DB operations
export interface VoiceProfile {
  id: string;
  name: string;
  provider: 'qwen' | 'gemini';
  voice_id?: string;
  voice_prompt?: string;
  clone_audio_url?: string;
  preview_text?: string;
  preview_audio_url?: string;
  icon: string;
  accent_color: string;
  created_at: string;
}

export async function getVoiceProfiles(): Promise<VoiceProfile[]> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('voice_profiles')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data ?? []) as VoiceProfile[];
}

export async function createVoiceProfile(profile: Omit<VoiceProfile, 'id' | 'created_at'>): Promise<VoiceProfile> {
  const supabase = getSupabaseClient();
  const { data, error } = await supabase
    .from('voice_profiles')
    .insert(profile)
    .select()
    .single();
  if (error) throw error;
  return data as VoiceProfile;
}

export async function updateVoiceProfile(id: string, updates: Partial<VoiceProfile>): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('voice_profiles').update(updates).eq('id', id);
  if (error) throw error;
}

export async function deleteVoiceProfile(id: string): Promise<void> {
  const supabase = getSupabaseClient();
  const { error } = await supabase.from('voice_profiles').delete().eq('id', id);
  if (error) throw error;
}
