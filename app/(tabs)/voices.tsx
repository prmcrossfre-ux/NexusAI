// Powered by OnSpace.AI — Voice Lab Screen
// Full voice management: presets, custom creation, voice cloning, playback preview
import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, TextInput,
  Modal, ActivityIndicator, StatusBar, Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useAlert } from '@/template/ui';
import { useTTSContext } from '@/contexts/TTSContext';
import {
  VoiceProfile, getVoiceProfiles, createVoiceProfile,
  updateVoiceProfile, deleteVoiceProfile, PROVIDER_META,
} from '@/services/ttsService';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';

const { width: SW, height: SH } = Dimensions.get('window');

const SAMPLE_TEXT_RU = 'Привет! Это образец моего голоса. Я готов к общению.';
const SAMPLE_TEXT_EN = 'Hello! This is a sample of my voice. Ready for conversation.';

const VOICE_ICONS = ['🎙️','🔊','🎵','🎤','🦜','🧬','🌊','⚡','🔮','🎭','👁️','🌙'];
const ACCENT_COLORS = ['#8B5CF6','#EC4899','#4285F4','#10A37F','#EF4444','#F59E0B','#06B6D4','#D4A96A'];

// Qwen built-in voices for quick selection
const QWEN_PRESET_VOICES = [
  { id: 'cherry',      label: 'Cherry',       icon: '🌸', desc: 'EN Female · Clear',    lang: 'EN' },
  { id: 'ethan',       label: 'Ethan',        icon: '👨', desc: 'EN Male · Warm',       lang: 'EN' },
  { id: 'serena',      label: 'Serena',       icon: '👩', desc: 'EN Female · Smooth',   lang: 'EN' },
  { id: 'chelsie',     label: 'Chelsie',      icon: '💫', desc: 'EN Female · Bright',   lang: 'EN' },
  { id: 'dylan',       label: 'Dylan',        icon: '🎸', desc: 'EN Male · Deep',       lang: 'EN' },
  { id: 'zhiyu',       label: 'Zhiyu',        icon: '🌺', desc: 'ZH Female · Soft',     lang: 'ZH' },
  { id: 'longhua',     label: 'Longhua',      icon: '🏔️', desc: 'ZH Male · Rich',       lang: 'ZH' },
  { id: 'loongstella', label: 'Loongstella',  icon: '⭐', desc: 'ZH Female · Youthful', lang: 'ZH' },
  { id: 'longxiang',   label: 'Longxiang',    icon: '🌊', desc: 'ZH Male · Steady',     lang: 'ZH' },
  { id: 'longcheng',   label: 'Longcheng',    icon: '🏯', desc: 'ZH Male · Mature',     lang: 'ZH' },
];

// Gemini built-in voices
const GEMINI_PRESET_VOICES = [
  { id: 'Zephyr',     label: 'Zephyr',      icon: '🌬️', desc: 'Bright · F' },
  { id: 'Puck',       label: 'Puck',        icon: '🧚', desc: 'Upbeat · M' },
  { id: 'Charon',     label: 'Charon',      icon: '⚓', desc: 'Informative · M' },
  { id: 'Kore',       label: 'Kore',        icon: '🌙', desc: 'Firm · F' },
  { id: 'Fenrir',     label: 'Fenrir',      icon: '🐺', desc: 'Excitable · M' },
  { id: 'Leda',       label: 'Leda',        icon: '🦢', desc: 'Youthful · F' },
  { id: 'Aoede',      label: 'Aoede',       icon: '🎶', desc: 'Breezy · F' },
  { id: 'Callirrhoe', label: 'Callirrhoe',  icon: '🌊', desc: 'Easy-going · F' },
  { id: 'Enceladus',  label: 'Enceladus',   icon: '🪐', desc: 'Breathy · M' },
  { id: 'Iapetus',    label: 'Iapetus',     icon: '💎', desc: 'Clear · M' },
  { id: 'Umbriel',    label: 'Umbriel',     icon: '🌑', desc: 'Easy-going · M' },
  { id: 'Algieba',    label: 'Algieba',     icon: '⭐', desc: 'Smooth · M' },
  { id: 'Despina',    label: 'Despina',     icon: '🌸', desc: 'Smooth · F' },
  { id: 'Erinome',    label: 'Erinome',     icon: '🔮', desc: 'Clear · F' },
  { id: 'Algenib',    label: 'Algenib',     icon: '🌌', desc: 'Gravelly · M' },
  { id: 'Rasalgethi', label: 'Rasalgethi',  icon: '🌟', desc: 'Informative · M' },
  { id: 'Laomedeia',  label: 'Laomedeia',   icon: '💫', desc: 'Upbeat · F' },
  { id: 'Achernar',   label: 'Achernar',    icon: '🌠', desc: 'Soft · F' },
  { id: 'Alnilam',    label: 'Alnilam',     icon: '✨', desc: 'Firm · M' },
  { id: 'Schedar',    label: 'Schedar',     icon: '🔵', desc: 'Even · F' },
  { id: 'Gacrux',     label: 'Gacrux',      icon: '🎯', desc: 'Mature · M' },
  { id: 'Pulcherrima',label: 'Pulcherrima', icon: '🌻', desc: 'Forward · F' },
  { id: 'Achird',     label: 'Achird',      icon: '☀️', desc: 'Friendly · F' },
  { id: 'Zubenelgenubi',label:'Zubenelgenubi',icon:'🎙️',desc:'Casual · M' },
  { id: 'Vindemiatrix',label:'Vindemiatrix', icon: '🌿', desc: 'Gentle · F' },
  { id: 'Sadatoni',   label: 'Sadatoni',    icon: '🌅', desc: 'Soothing · M' },
  { id: 'Sulafat',    label: 'Sulafat',     icon: '🔥', desc: 'Warm · M' },
  { id: 'Zaniah',     label: 'Zaniah',      icon: '💛', desc: 'Warm · F' },
  { id: 'Orus',       label: 'Orus',        icon: '⚔️', desc: 'Firm · M' },
  { id: 'Autonoe',    label: 'Autonoe',     icon: '🌷', desc: 'Bright · F' },
];

type ProviderTab = 'qwen' | 'gemini';

export default function VoicesScreen() {
  const insets = useSafeAreaInsets();
  const { showAlert } = useAlert();
  const { speak, stopSpeaking, playbackState, currentMsgId } = useTTSContext();

  const [profiles, setProfiles] = useState<VoiceProfile[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [activeProvider, setActiveProvider] = useState<ProviderTab>('qwen');
  const [activeTab, setActiveTab] = useState<'presets' | 'custom'>('presets');

  // Create form state
  const [formName, setFormName] = useState('');
  const [formProvider, setFormProvider] = useState<ProviderTab>('qwen');
  const [formVoiceId, setFormVoiceId] = useState('cherry');
  const [formVoicePrompt, setFormVoicePrompt] = useState('');
  const [formCloneUrl, setFormCloneUrl] = useState('');
  const [formStylePrompt, setFormStylePrompt] = useState('');
  const [formIcon, setFormIcon] = useState('🎙️');
  const [formColor, setFormColor] = useState(Colors.primary);
  const [formSaving, setFormSaving] = useState(false);
  const [previewingId, setPreviewingId] = useState<string | null>(null);

  const numCols = SW > 600 ? 3 : 2;
  const cardW = (SW - Spacing.md * 2 - Spacing.sm * (numCols - 1)) / numCols;

  useEffect(() => {
    loadProfiles();
  }, []);

  const loadProfiles = async () => {
    setLoading(true);
    try {
      const data = await getVoiceProfiles();
      setProfiles(data);
    } catch {}
    finally { setLoading(false); }
  };

  const resetForm = () => {
    setFormName('');
    setFormProvider('qwen');
    setFormVoiceId('cherry');
    setFormVoicePrompt('');
    setFormCloneUrl('');
    setFormStylePrompt('');
    setFormIcon('🎙️');
    setFormColor(Colors.primary);
  };

  const handlePreviewVoice = useCallback(async (
    voiceId: string,
    provider: ProviderTab,
    previewId: string,
    stylePrompt?: string,
    voicePrompt?: string,
    cloneUrl?: string,
  ) => {
    if (playbackState === 'playing' && currentMsgId === previewId) {
      await stopSpeaking();
      setPreviewingId(null);
      return;
    }
    setPreviewingId(previewId);
    const sampleText = provider === 'qwen' ? SAMPLE_TEXT_EN : SAMPLE_TEXT_EN;
    try {
      await speak(sampleText, previewId, {
        provider,
        voice: voiceId,
        stylePrompt,
        voicePrompt,
        voiceCloneUrl: cloneUrl,
        speed: 1.0,
      });
    } finally {
      setPreviewingId(null);
    }
  }, [speak, stopSpeaking, playbackState, currentMsgId]);

  const handleSaveProfile = async () => {
    if (!formName.trim()) { showAlert('Введите название голоса'); return; }
    setFormSaving(true);
    try {
      const created = await createVoiceProfile({
        name: formName.trim(),
        provider: formProvider,
        voice_id: formVoiceId,
        voice_prompt: formVoicePrompt.trim() || undefined,
        clone_audio_url: formCloneUrl.trim() || undefined,
        preview_text: formProvider === 'qwen' ? SAMPLE_TEXT_EN : SAMPLE_TEXT_EN,
        preview_audio_url: undefined,
        icon: formIcon,
        accent_color: formColor,
      });
      setProfiles((prev) => [created, ...prev]);
      setShowCreateModal(false);
      resetForm();
      showAlert('Голос создан', `"${created.name}" добавлен в библиотеку`);
    } catch (e: any) {
      showAlert('Ошибка', e.message || 'Не удалось создать голос');
    } finally {
      setFormSaving(false);
    }
  };

  const handleDeleteProfile = (profile: VoiceProfile) => {
    showAlert(`Удалить голос "${profile.name}"?`, undefined, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: async () => {
        try {
          await deleteVoiceProfile(profile.id);
          setProfiles((prev) => prev.filter((p) => p.id !== profile.id));
        } catch (e: any) {
          showAlert('Ошибка', e.message);
        }
      }},
    ]);
  };

  const isPlayingId = (id: string) => playbackState === 'playing' && currentMsgId === id;

  const presetsForProvider = activeProvider === 'qwen' ? QWEN_PRESET_VOICES : GEMINI_PRESET_VOICES;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      {/* ── Header ── */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Голоса</Text>
          <Text style={styles.headerSub}>Qwen TTS · Gemini TTS · Клонирование</Text>
        </View>
        <Pressable
          onPress={() => { resetForm(); setShowCreateModal(true); }}
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.8 }]}
        >
          <LinearGradient
            colors={[Colors.primary, Colors.accent]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
            style={styles.addBtnGrad}
          >
            <Ionicons name="add" size={24} color="#fff" />
          </LinearGradient>
        </Pressable>
      </View>

      {/* ── Provider tabs ── */}
      <View style={styles.providerBar}>
        {(['qwen', 'gemini'] as ProviderTab[]).map((p) => {
          const meta = PROVIDER_META[p];
          const isActive = activeProvider === p;
          return (
            <Pressable
              key={p}
              onPress={() => setActiveProvider(p)}
              style={[styles.providerTab, isActive && { borderColor: meta.color, backgroundColor: meta.color + '18' }]}
            >
              <Text style={styles.providerTabIcon}>{meta.icon}</Text>
              <View>
                <Text style={[styles.providerTabLabel, isActive && { color: meta.color }]}>{meta.label}</Text>
                <Text style={styles.providerTabDesc}>{meta.description}</Text>
              </View>
              {isActive && <View style={[styles.providerActiveDot, { backgroundColor: meta.color }]} />}
            </Pressable>
          );
        })}
      </View>

      {/* ── Content tabs ── */}
      <View style={styles.tabBar}>
        {(['presets', 'custom'] as const).map((t) => (
          <Pressable
            key={t}
            onPress={() => setActiveTab(t)}
            style={[styles.tabBtn, activeTab === t && { borderBottomColor: Colors.primary }]}
          >
            <Text style={[styles.tabLabel, activeTab === t && { color: Colors.primary }]}>
              {t === 'presets' ? `Встроенные · ${presetsForProvider.length}` : `Мои голоса · ${profiles.filter(p => p.provider === activeProvider).length}`}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* ── Content ── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 80 }]}
        showsVerticalScrollIndicator={false}
      >
        {activeTab === 'presets' ? (
          <View style={styles.grid}>
            {presetsForProvider.map((v) => {
              const previewId = `preset_${activeProvider}_${v.id}`;
              const isPlaying = isPlayingId(previewId);
              const isPreviewing = previewingId === previewId;
              const meta = PROVIDER_META[activeProvider];
              return (
                <View key={v.id} style={[styles.voiceCard, { width: cardW }]}>
                  <LinearGradient
                    colors={[meta.color + '22', meta.color + '08']}
                    style={StyleSheet.absoluteFillObject as any}
                    start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                  />
                  {/* Icon */}
                  <View style={[styles.voiceIconWrap, { backgroundColor: meta.color + '25', borderColor: meta.color + '50' }]}>
                    <Text style={styles.voiceIcon}>{v.icon}</Text>
                  </View>

                  <Text style={styles.voiceName}>{v.label}</Text>
                  <Text style={styles.voiceDesc}>{v.desc}</Text>

                  {'lang' in v && (
                    <View style={[styles.langBadge, { backgroundColor: meta.color + '20' }]}>
                      <Text style={[styles.langBadgeText, { color: meta.color }]}>{(v as any).lang}</Text>
                    </View>
                  )}

                  {/* Play preview */}
                  <Pressable
                    onPress={() => handlePreviewVoice(v.id, activeProvider, previewId)}
                    style={[styles.playBtn, (isPlaying || isPreviewing) && { backgroundColor: meta.color }]}
                  >
                    {isPreviewing && !isPlaying ? (
                      <ActivityIndicator size="small" color={meta.color} />
                    ) : (
                      <Ionicons
                        name={isPlaying ? 'stop' : 'play'}
                        size={16}
                        color={isPlaying || isPreviewing ? '#fff' : meta.color}
                      />
                    )}
                  </Pressable>
                </View>
              );
            })}
          </View>
        ) : (
          <>
            {loading ? (
              <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
            ) : profiles.filter(p => p.provider === activeProvider).length === 0 ? (
              <View style={styles.emptyCustom}>
                <Text style={styles.emptyIcon}>🎙️</Text>
                <Text style={styles.emptyTitle}>Нет кастомных голосов</Text>
                <Text style={styles.emptyDesc}>
                  {activeProvider === 'qwen'
                    ? 'Создайте голос с клонированием или промптом'
                    : 'Создайте голос с Gemini style prompt'}
                </Text>
                <Pressable
                  onPress={() => { resetForm(); setFormProvider(activeProvider); setShowCreateModal(true); }}
                  style={({ pressed }) => [styles.emptyBtn, pressed && { opacity: 0.8 }]}
                >
                  <LinearGradient
                    colors={[Colors.primary, Colors.accent]}
                    style={styles.emptyBtnGrad}
                  >
                    <Ionicons name="add" size={16} color="#fff" />
                    <Text style={styles.emptyBtnText}>Создать голос</Text>
                  </LinearGradient>
                </Pressable>
              </View>
            ) : (
              <View style={styles.grid}>
                {profiles.filter(p => p.provider === activeProvider).map((profile) => {
                  const previewId = `custom_${profile.id}`;
                  const isPlaying = isPlayingId(previewId);
                  const isPreviewing = previewingId === previewId;
                  return (
                    <View key={profile.id} style={[styles.voiceCard, { width: cardW }]}>
                      <LinearGradient
                        colors={[profile.accent_color + '22', profile.accent_color + '08']}
                        style={StyleSheet.absoluteFillObject as any}
                        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                      />
                      <View style={[styles.voiceIconWrap, { backgroundColor: profile.accent_color + '25', borderColor: profile.accent_color + '50' }]}>
                        <Text style={styles.voiceIcon}>{profile.icon}</Text>
                      </View>
                      <Text style={styles.voiceName}>{profile.name}</Text>
                      <Text style={styles.voiceDesc}>{profile.voice_prompt?.slice(0, 40) || profile.voice_id || 'Custom'}</Text>

                      {profile.clone_audio_url && (
                        <View style={[styles.cloneBadge, { backgroundColor: Colors.warning + '20' }]}>
                          <Ionicons name="copy-outline" size={11} color={Colors.warning} />
                          <Text style={[styles.cloneBadgeText, { color: Colors.warning }]}>Клон</Text>
                        </View>
                      )}

                      <View style={styles.customCardActions}>
                        <Pressable
                          onPress={() => handlePreviewVoice(
                            profile.voice_id ?? 'cherry',
                            profile.provider as ProviderTab,
                            previewId,
                            profile.voice_prompt,
                            undefined,
                            profile.clone_audio_url,
                          )}
                          style={[styles.playBtn, (isPlaying || isPreviewing) && { backgroundColor: profile.accent_color }]}
                        >
                          {isPreviewing && !isPlaying ? (
                            <ActivityIndicator size="small" color={profile.accent_color} />
                          ) : (
                            <Ionicons
                              name={isPlaying ? 'stop' : 'play'}
                              size={16}
                              color={isPlaying || isPreviewing ? '#fff' : profile.accent_color}
                            />
                          )}
                        </Pressable>
                        <Pressable
                          onPress={() => handleDeleteProfile(profile)}
                          style={styles.deleteCardBtn}
                          hitSlop={8}
                        >
                          <Ionicons name="trash-outline" size={14} color={Colors.error} />
                        </Pressable>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </>
        )}
      </ScrollView>

      {/* ── Create Voice Modal ── */}
      <Modal visible={showCreateModal} transparent animationType="slide" onRequestClose={() => setShowCreateModal(false)}>
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowCreateModal(false)} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.md }]}>
            <BlurView intensity={85} tint="dark" style={StyleSheet.absoluteFillObject as any} />
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Создать голос</Text>

            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: SH * 0.75 }}>
              {/* Provider switch */}
              <Text style={styles.fieldLabel}>Провайдер</Text>
              <View style={styles.providerSwitchRow}>
                {(['qwen', 'gemini'] as ProviderTab[]).map((p) => {
                  const meta = PROVIDER_META[p];
                  return (
                    <Pressable
                      key={p}
                      onPress={() => setFormProvider(p)}
                      style={[styles.providerSwitchBtn, formProvider === p && { borderColor: meta.color, backgroundColor: meta.color + '22' }]}
                    >
                      <Text style={{ fontSize: 18 }}>{meta.icon}</Text>
                      <Text style={[styles.providerSwitchLabel, formProvider === p && { color: meta.color }]}>{meta.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Icon picker */}
              <Text style={styles.fieldLabel}>Иконка</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.sm }}>
                {VOICE_ICONS.map((ic) => (
                  <Pressable
                    key={ic}
                    onPress={() => setFormIcon(ic)}
                    style={[styles.iconPickBtn, formIcon === ic && { borderColor: formColor, backgroundColor: formColor + '22' }]}
                  >
                    <Text style={{ fontSize: 20 }}>{ic}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Color picker */}
              <Text style={styles.fieldLabel}>Цвет</Text>
              <View style={styles.colorRow}>
                {ACCENT_COLORS.map((c) => (
                  <Pressable
                    key={c}
                    onPress={() => setFormColor(c)}
                    style={[styles.colorDot, { backgroundColor: c }, formColor === c && styles.colorDotSelected]}
                  />
                ))}
              </View>

              {/* Name */}
              <Text style={styles.fieldLabel}>Название голоса *</Text>
              <TextInput
                style={styles.input}
                value={formName}
                onChangeText={setFormName}
                placeholder="Мой уникальный голос"
                placeholderTextColor={Colors.textMuted}
                maxLength={50}
              />

              {/* Base voice selection */}
              <Text style={styles.fieldLabel}>Базовый голос ({formProvider === 'qwen' ? 'Qwen' : 'Gemini'})</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.sm }}>
                {(formProvider === 'qwen' ? QWEN_PRESET_VOICES : GEMINI_PRESET_VOICES).map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => setFormVoiceId(v.id)}
                    style={[styles.voiceChip, formVoiceId === v.id && { borderColor: PROVIDER_META[formProvider].color, backgroundColor: PROVIDER_META[formProvider].color + '22' }]}
                  >
                    <Text style={{ fontSize: 14 }}>{v.icon}</Text>
                    <Text style={[styles.voiceChipLabel, formVoiceId === v.id && { color: PROVIDER_META[formProvider].color }]}>{v.label}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Style prompt — both providers */}
              <Text style={styles.fieldLabel}>
                {formProvider === 'qwen' ? 'Голосовой промпт (стиль звучания)' : 'Style prompt (Gemini)'}
              </Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={formProvider === 'qwen' ? formVoicePrompt : formStylePrompt}
                onChangeText={formProvider === 'qwen' ? setFormVoicePrompt : setFormStylePrompt}
                placeholder={
                  formProvider === 'qwen'
                    ? 'Speak in a deep, mysterious tone with slight echo...'
                    : 'Speak slowly and calmly, like a meditation guide...'
                }
                placeholderTextColor={Colors.textMuted}
                multiline
                textAlignVertical="top"
                maxLength={300}
              />

              {/* Voice clone URL — Qwen only */}
              {formProvider === 'qwen' && (
                <>
                  <Text style={styles.fieldLabel}>URL аудио для клонирования (Qwen)</Text>
                  <TextInput
                    style={styles.input}
                    value={formCloneUrl}
                    onChangeText={setFormCloneUrl}
                    placeholder="https://example.com/voice-sample.mp3"
                    placeholderTextColor={Colors.textMuted}
                    autoCapitalize="none"
                    keyboardType="url"
                  />
                  <Text style={styles.cloneHint}>
                    Загрузите WAV/MP3 (3–10 сек) в Storage и вставьте публичный URL для клонирования голоса
                  </Text>
                </>
              )}
            </ScrollView>

            <Pressable
              onPress={handleSaveProfile}
              disabled={formSaving}
              style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.85 }]}
            >
              <LinearGradient
                colors={[Colors.primary, Colors.accent]}
                start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={styles.saveBtnGrad}
              >
                {formSaving ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <>
                    <Ionicons name="save-outline" size={18} color="#fff" />
                    <Text style={styles.saveBtnText}>Сохранить голос</Text>
                  </>
                )}
              </LinearGradient>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  // Header
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md,
    borderBottomWidth: 1, borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: Typography.xl, fontWeight: Typography.bold,
    color: Colors.textPrimary, includeFontPadding: false,
  },
  headerSub: {
    fontSize: Typography.xs, color: Colors.textMuted,
    marginTop: 2, includeFontPadding: false,
  },
  addBtn: { borderRadius: 22 },
  addBtnGrad: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', ...Shadows.md,
  },

  // Provider bar
  providerBar: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  providerTab: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceElevated,
    position: 'relative',
  },
  providerTabIcon: { fontSize: 20 },
  providerTabLabel: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textPrimary, includeFontPadding: false,
  },
  providerTabDesc: {
    fontSize: 10, color: Colors.textMuted, includeFontPadding: false,
  },
  providerActiveDot: {
    position: 'absolute', top: 8, right: 8,
    width: 7, height: 7, borderRadius: 4,
  },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  tabBtn: {
    flex: 1, paddingVertical: 12, alignItems: 'center',
    borderBottomWidth: 2, borderBottomColor: 'transparent',
  },
  tabLabel: {
    fontSize: Typography.sm, fontWeight: Typography.semiBold,
    color: Colors.textMuted, includeFontPadding: false,
  },

  // Content
  content: { padding: Spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },

  // Voice card
  voiceCard: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    alignItems: 'center',
    gap: 6,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  voiceIconWrap: {
    width: 52, height: 52, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5,
  },
  voiceIcon: { fontSize: 26 },
  voiceName: {
    fontSize: Typography.sm, fontWeight: Typography.bold,
    color: Colors.textPrimary, includeFontPadding: false,
    textAlign: 'center',
  },
  voiceDesc: {
    fontSize: 11, color: Colors.textMuted,
    includeFontPadding: false, textAlign: 'center',
  },
  langBadge: {
    paddingHorizontal: 8, paddingVertical: 2,
    borderRadius: BorderRadius.full, marginTop: 2,
  },
  langBadgeText: { fontSize: 10, fontWeight: Typography.bold, includeFontPadding: false },
  cloneBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 3,
    paddingHorizontal: 7, paddingVertical: 2,
    borderRadius: BorderRadius.full, marginTop: 2,
  },
  cloneBadgeText: { fontSize: 10, fontWeight: Typography.semiBold, includeFontPadding: false },
  playBtn: {
    marginTop: 6, width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center', justifyContent: 'center',
  },
  customCardActions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginTop: 4 },
  deleteCardBtn: {
    width: 30, height: 30, borderRadius: 15,
    backgroundColor: Colors.error + '18',
    alignItems: 'center', justifyContent: 'center',
  },

  // Empty state
  emptyCustom: { alignItems: 'center', paddingVertical: 60, gap: Spacing.md },
  emptyIcon: { fontSize: 52 },
  emptyTitle: {
    fontSize: Typography.lg, fontWeight: Typography.bold,
    color: Colors.textPrimary, includeFontPadding: false,
  },
  emptyDesc: {
    fontSize: Typography.sm, color: Colors.textMuted,
    textAlign: 'center', lineHeight: Typography.sm * 1.5,
    includeFontPadding: false,
  },
  emptyBtn: { borderRadius: BorderRadius.full, marginTop: 4 },
  emptyBtnGrad: {
    flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  emptyBtnText: { color: '#fff', fontSize: Typography.sm, fontWeight: Typography.semiBold, includeFontPadding: false },

  // Sheet
  sheetOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
  sheet: {
    borderTopLeftRadius: BorderRadius.xxl, borderTopRightRadius: BorderRadius.xxl,
    padding: Spacing.lg,
    borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden', backgroundColor: 'rgba(13,13,26,0.5)',
  },
  sheetHandle: {
    width: 40, height: 4, borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center', marginBottom: Spacing.md,
  },
  sheetTitle: {
    fontSize: Typography.xl, fontWeight: Typography.bold,
    color: '#fff', includeFontPadding: false, marginBottom: Spacing.md,
  },

  // Form
  fieldLabel: {
    fontSize: Typography.xs, fontWeight: Typography.bold,
    color: Colors.textMuted, letterSpacing: 1,
    textTransform: 'uppercase', marginBottom: Spacing.sm,
    marginTop: Spacing.md, includeFontPadding: false,
  },
  providerSwitchRow: { flexDirection: 'row', gap: Spacing.sm, marginBottom: Spacing.sm },
  providerSwitchBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.sm,
    padding: Spacing.sm, borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.surfaceElevated,
  },
  providerSwitchLabel: {
    fontSize: Typography.sm, fontWeight: Typography.semiBold,
    color: Colors.textSecondary, includeFontPadding: false,
  },
  iconPickBtn: {
    width: 44, height: 44, borderRadius: 12, marginRight: 8,
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 2, borderColor: 'transparent',
  },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: Spacing.sm },
  colorDot: { width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: 'transparent' },
  colorDotSelected: { borderColor: '#fff', transform: [{ scale: 1.2 }] },
  voiceChip: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 12, paddingVertical: 7,
    borderRadius: BorderRadius.full, marginRight: 8,
    borderWidth: 1.5, borderColor: Colors.border,
    backgroundColor: Colors.surfaceElevated,
  },
  voiceChipLabel: {
    fontSize: Typography.xs, color: Colors.textSecondary,
    fontWeight: Typography.medium, includeFontPadding: false,
  },
  input: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.md, borderWidth: 1, borderColor: Colors.border,
    paddingHorizontal: Spacing.md, paddingVertical: Spacing.md,
    fontSize: Typography.md, color: Colors.textPrimary,
    includeFontPadding: false,
  },
  textArea: { minHeight: 90, paddingTop: Spacing.md, textAlignVertical: 'top' },
  cloneHint: {
    fontSize: Typography.xs, color: Colors.textMuted,
    marginTop: 4, lineHeight: Typography.xs * 1.5, includeFontPadding: false,
  },
  saveBtn: { marginTop: Spacing.lg, borderRadius: BorderRadius.full },
  saveBtnGrad: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: Spacing.sm,
    paddingVertical: 14, borderRadius: BorderRadius.full,
  },
  saveBtnText: { color: '#fff', fontSize: Typography.md, fontWeight: Typography.bold, includeFontPadding: false },
});
