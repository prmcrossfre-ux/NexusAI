// Powered by OnSpace.AI — TTS Hook
import { useState, useCallback, useRef, useEffect } from 'react';
import { Audio, AVPlaybackStatus } from 'expo-av';
import {
  synthesizeSpeech, buildAudioUri, cleanTextForTTS,
  TTSOptions, VoiceProfile, fetchVoiceRoster, VoiceRoster,
} from '@/services/ttsService';

export type PlaybackState = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

interface UseTTSReturn {
  // Playback state
  playbackState: PlaybackState;
  currentMsgId: string | null;
  progress: number; // 0–1
  durationMs: number;
  positionMs: number;
  errorMsg: string | null;

  // Controls
  speak: (text: string, msgId: string, options?: TTSOptions) => Promise<void>;
  stopSpeaking: () => Promise<void>;
  pauseResume: () => Promise<void>;

  // Voice roster
  roster: VoiceRoster | null;
  loadRoster: () => Promise<void>;
}

export function useTTS(): UseTTSReturn {
  const [playbackState, setPlaybackState] = useState<PlaybackState>('idle');
  const [currentMsgId, setCurrentMsgId] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [durationMs, setDurationMs] = useState(0);
  const [positionMs, setPositionMs] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [roster, setRoster] = useState<VoiceRoster | null>(null);

  const soundRef = useRef<Audio.Sound | null>(null);
  const audioModeSetRef = useRef(false);

  // Set audio mode once
  useEffect(() => {
    if (!audioModeSetRef.current) {
      audioModeSetRef.current = true;
      Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
        shouldDuckAndroid: true,
      }).catch(() => {});
    }

    return () => {
      soundRef.current?.unloadAsync().catch(() => {});
    };
  }, []);

  const stopSpeaking = useCallback(async () => {
    try {
      if (soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
    } catch {}
    setPlaybackState('idle');
    setCurrentMsgId(null);
    setProgress(0);
    setPositionMs(0);
    setDurationMs(0);
  }, []);

  const speak = useCallback(async (text: string, msgId: string, options: TTSOptions = {}) => {
    // Stop any current playback
    await stopSpeaking();

    const cleaned = cleanTextForTTS(text);
    if (!cleaned) return;

    setCurrentMsgId(msgId);
    setPlaybackState('loading');
    setErrorMsg(null);
    setProgress(0);

    try {
      const result = await synthesizeSpeech(cleaned, options);

      if (result.error || (!result.audioBase64 && !result.audioUrl)) {
        setErrorMsg(result.error ?? 'No audio data');
        setPlaybackState('error');
        return;
      }

      const uri = result.audioUrl
        ? result.audioUrl
        : buildAudioUri(result.audioBase64!, result.mimeType ?? 'audio/mp3');

      const { sound } = await Audio.Sound.createAsync(
        { uri },
        { shouldPlay: true, volume: 1.0, rate: 1.0 },
        (status: AVPlaybackStatus) => {
          if (!status.isLoaded) return;
          const dur = status.durationMillis ?? 0;
          const pos = status.positionMillis ?? 0;
          setDurationMs(dur);
          setPositionMs(pos);
          setProgress(dur > 0 ? pos / dur : 0);

          if (status.didJustFinish) {
            setPlaybackState('idle');
            setCurrentMsgId(null);
            setProgress(1);
            sound.unloadAsync().catch(() => {});
            soundRef.current = null;
          }
        }
      );

      soundRef.current = sound;
      setPlaybackState('playing');
    } catch (e: any) {
      setErrorMsg(e?.message ?? 'TTS failed');
      setPlaybackState('error');
    }
  }, [stopSpeaking]);

  const pauseResume = useCallback(async () => {
    const sound = soundRef.current;
    if (!sound) return;
    try {
      const status = await sound.getStatusAsync();
      if (!status.isLoaded) return;
      if (status.isPlaying) {
        await sound.pauseAsync();
        setPlaybackState('paused');
      } else {
        await sound.playAsync();
        setPlaybackState('playing');
      }
    } catch {}
  }, []);

  const loadRoster = useCallback(async () => {
    try {
      const r = await fetchVoiceRoster();
      setRoster(r);
    } catch {}
  }, []);

  return {
    playbackState,
    currentMsgId,
    progress,
    durationMs,
    positionMs,
    errorMsg,
    speak,
    stopSpeaking,
    pauseResume,
    roster,
    loadRoster,
  };
}
