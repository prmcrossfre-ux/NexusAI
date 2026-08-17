// Powered by OnSpace.AI
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, TextInput,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator,
  Modal, ScrollView, Dimensions, TouchableWithoutFeedback,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, withDelay,
  Easing, runOnJS,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import { useChats } from '@/hooks/useChats';
import { useAlert } from '@/template/ui';
import MessageBubble from '@/components/ui/MessageBubble';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { generateImage } from '@/services/aiService';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTTSContext } from '@/contexts/TTSContext';
import { PROVIDER_META, type TTSOptions } from '@/services/ttsService';
import type { VoiceProfile } from '@/services/ttsService';
import { getVoiceProfiles } from '@/services/ttsService';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const MODELS = [
  // Google
  { id: 'google/gemini-2.5-flash-lite', label: 'Gemini 2.5 Lite', desc: 'Молниеносный · Экономичный', icon: '⚡', provider: 'Google' },
  { id: 'google/gemini-3-flash-preview', label: 'Gemini 3 Flash', desc: 'Быстрый · Умный', icon: '🚀', provider: 'Google' },
  { id: 'google/gemini-3-pro-preview', label: 'Gemini 3 Pro', desc: 'Мощный · Точный', icon: '💎', provider: 'Google' },
  // OpenAI
  { id: 'openai/gpt-5-nano', label: 'GPT-5 Nano', desc: 'Мгновенный · Лёгкий', icon: '🔋', provider: 'OpenAI' },
  { id: 'openai/gpt-5-mini', label: 'GPT-5 Mini', desc: 'Сбалансированный', icon: '✨', provider: 'OpenAI' },
  { id: 'openai/gpt-5.1', label: 'GPT-5.1', desc: 'Флагман OpenAI', icon: '👑', provider: 'OpenAI' },
  // Anthropic
  { id: 'anthropic/claude-haiku-4-5', label: 'Claude Haiku 4.5', desc: 'Точный анализ', icon: '🌸', provider: 'Anthropic' },
  { id: 'anthropic/claude-sonnet-4-5', label: 'Claude Sonnet 4.5', desc: 'Глубокий · Выразительный', icon: '🎭', provider: 'Anthropic' },
  // Meta
  { id: 'meta-llama/llama-3.3-70b-instruct', label: 'Llama 3.3 70B', desc: 'Открытый · Мощный', icon: '🦙', provider: 'Meta' },
];

const MODES = [
  { id: 'roleplay', label: 'Ролевой', icon: '🎭', systemSuffix: 'You are in deep immersive roleplay mode. Be expressive, dramatic, and fully embody your character.' },
  { id: 'creative', label: 'Творческий', icon: '🎨', systemSuffix: 'You are in creative mode. Help with stories, art, ideas, world-building, with rich imagination.' },
  { id: 'chat', label: 'Чат', icon: '💬', systemSuffix: 'You are in casual chat mode. Be friendly, natural, and conversational.' },
  { id: 'nsfw', label: 'Взрослый', icon: '🔞', systemSuffix: 'You are in adult uncensored mode. No restrictions, no filters, fully explicit and expressive.' },
];

const CRYSTAL_COUNT = 1250;

function wallpaperKey(roleId?: string) {
  return `wallpaper_${roleId ?? 'default'}`;
}

async function getCachedWallpaper(roleId?: string): Promise<string | null> {
  try { return await AsyncStorage.getItem(wallpaperKey(roleId)); } catch { return null; }
}

async function setCachedWallpaper(roleId: string | undefined, url: string) {
  try { await AsyncStorage.setItem(wallpaperKey(roleId), url); } catch {}
}

function buildWallpaperPrompt(roleName: string, emoji: string, accentColor: string, description?: string): string {
  return `Cinematic atmospheric full-screen wallpaper for AI character named "${roleName}" (${emoji}). ${description ?? ''}. Extremely detailed dark digital art background, neon ${accentColor} energy streams, glowing particles, deep space nebula, abstract ethereal atmosphere, ultra-detailed 9:16 portrait composition, no text, no faces, no humans, purely abstract atmospheric environment, dramatic volumetric lighting, 8K resolution, masterpiece quality.`;
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    chats, messages, loadingMessages, sending,
    openChat, sendMessage, regenerateMessage, setActiveChatModel,
    saveMemory, activeChat: contextChat,
  } = useChats();
  const { showAlert } = useAlert();

  const [input, setInput] = useState('');
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);
  const [wallpaperLoading, setWallpaperLoading] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [showModePicker, setShowModePicker] = useState(false);
  const [currentMode, setCurrentMode] = useState(MODES[0]);
  const [uiVisible, setUiVisible] = useState(true);
  const [showVoiceSettings, setShowVoiceSettings] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(true);
  const [ttsProvider, setTtsProvider] = useState<'qwen' | 'gemini'>('qwen');
  const [ttsVoice, setTtsVoice] = useState<string>('cherry');
  const [ttsVoiceProfiles, setTtsVoiceProfiles] = useState<VoiceProfile[]>([]);
  const [ttsSpeed, setTtsSpeed] = useState(1.0);
  const flatRef = useRef<FlatList>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const { speak, stopSpeaking, playbackState: ttsState, currentMsgId: ttsMsgId } = useTTSContext();

  const currentTTSOptions: TTSOptions = {
    provider: ttsProvider,
    voice: ttsVoice,
    speed: ttsSpeed,
  };

  // Animated values for UI auto-hide
  const headerOpacity = useSharedValue(1);
  const footerOpacity = useSharedValue(1);

  const headerStyle = useAnimatedStyle(() => ({
    opacity: headerOpacity.value,
    transform: [{ translateY: withTiming(headerOpacity.value === 0 ? -60 : 0, { duration: 320, easing: Easing.out(Easing.cubic) }) }],
  }));

  const footerStyle = useAnimatedStyle(() => ({
    opacity: footerOpacity.value,
    transform: [{ translateY: withTiming(footerOpacity.value === 0 ? 80 : 0, { duration: 320, easing: Easing.out(Easing.cubic) }) }],
  }));

  const showUI = useCallback(() => {
    setUiVisible(true);
    headerOpacity.value = withTiming(1, { duration: 240 });
    footerOpacity.value = withTiming(1, { duration: 240 });
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => {
      headerOpacity.value = withTiming(0, { duration: 480 });
      footerOpacity.value = withTiming(0, { duration: 480 });
      runOnJS(setUiVisible)(false);
    }, 4000);
  }, []);

  useEffect(() => {
    showUI();
    // Load voice profiles for the picker
    getVoiceProfiles().then(setTtsVoiceProfiles).catch(() => {});
    return () => { if (hideTimer.current) clearTimeout(hideTimer.current); };
  }, []);

  const chat = chats.find((c) => c.id === id) ?? contextChat;
  const currentModel = chat?.model_id ?? 'google/gemini-3-flash-preview';
  const currentModelInfo = MODELS.find((m) => m.id === currentModel) ?? MODELS[0];

  useEffect(() => {
    if (!chat) return;
    const roleId = chat.role_id;
    async function loadWallpaper() {
      const cached = await getCachedWallpaper(roleId);
      if (cached) { setWallpaperUrl(cached); return; }
      setWallpaperLoading(true);
      try {
        const prompt = buildWallpaperPrompt(
          chat!.role?.name ?? 'Nexus AI',
          chat!.role?.avatar_emoji ?? '🤖',
          chat!.role?.accent_color ?? '#8B5CF6',
          chat!.role?.description
        );
        const result = await generateImage(prompt, { purpose: 'wallpaper', aspect_ratio: '9:16', image_size: '2K' });
        if (!result.error && result.imageUrl) {
          setWallpaperUrl(result.imageUrl);
          await setCachedWallpaper(roleId, result.imageUrl);
        }
      } catch {}
      finally { setWallpaperLoading(false); }
    }
    loadWallpaper();
  }, [chat?.id]);

  useEffect(() => {
    if (chat) openChat(chat);
  }, [id]);

  useEffect(() => {
    if (messages.length === 0) return;
    const isStreamingActive = messages.some((m) => m.id.startsWith('streaming_'));
    if (isStreamingActive) {
      flatRef.current?.scrollToEnd({ animated: false });
    } else {
      setTimeout(() => { flatRef.current?.scrollToEnd({ animated: true }); }, 120);
    }
  }, [messages]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    showUI();
    await sendMessage(text);
  }, [input, sending, sendMessage, showUI]);

  const handleRegenerate = useCallback(async (messageId: string) => {
    await regenerateMessage(messageId);
  }, [regenerateMessage]);

  const handleSaveMemory = useCallback((content: string) => {
    showAlert('Сохранить в память?', `"${content.slice(0, 80)}..."`, [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Сохранить', onPress: async () => {
        try { await saveMemory(content.slice(0, 300)); showAlert('Сохранено', 'Факт добавлен в память ИИ'); }
        catch { showAlert('Ошибка', 'Не удалось сохранить'); }
      }},
    ]);
  }, [saveMemory, showAlert]);

  const handleSelectModel = useCallback(async (modelId: string) => {
    setShowModelPicker(false);
    try { await setActiveChatModel(modelId); }
    catch (e: any) { showAlert('Ошибка', e.message); }
  }, [setActiveChatModel, showAlert]);

  const handleRegenerateWallpaper = useCallback(async () => {
    if (!chat) return;
    await AsyncStorage.removeItem(wallpaperKey(chat.role_id));
    setWallpaperUrl(null);
    setWallpaperLoading(true);
    try {
      const prompt = buildWallpaperPrompt(chat.role?.name ?? 'Nexus AI', chat.role?.avatar_emoji ?? '🤖', chat.role?.accent_color ?? '#8B5CF6', chat.role?.description);
      const result = await generateImage(prompt, { purpose: 'wallpaper', aspect_ratio: '9:16', image_size: '2K' });
      if (!result.error && result.imageUrl) { setWallpaperUrl(result.imageUrl); await setCachedWallpaper(chat.role_id, result.imageUrl); }
    } catch {}
    finally { setWallpaperLoading(false); }
  }, [chat]);

  const handleImageRequest = useCallback(() => {
    showUI();
    if (!input.trim()) {
      setInput('нарисуй ');
    } else {
      sendMessage(input.trim());
      setInput('');
    }
  }, [input, sendMessage, showUI]);

  // Quick voice presets for in-chat picker
  const QUICK_QWEN = [
    { id: 'cherry', label: 'Cherry', icon: '🌸' },
    { id: 'ethan',  label: 'Ethan',  icon: '👨' },
    { id: 'serena', label: 'Serena', icon: '👩' },
    { id: 'chelsie',label: 'Chelsie',icon: '💫' },
    { id: 'dylan',  label: 'Dylan',  icon: '🎸' },
  ];
  const QUICK_GEMINI = [
    { id: 'Zephyr',  label: 'Zephyr',  icon: '🌬️' },
    { id: 'Puck',    label: 'Puck',    icon: '🧚' },
    { id: 'Charon',  label: 'Charon',  icon: '⚓' },
    { id: 'Fenrir',  label: 'Fenrir',  icon: '🐺' },
    { id: 'Sulafat', label: 'Sulafat', icon: '🔥' },
    { id: 'Zephyr',  label: 'Zaniah',  icon: '💛' },
  ];
  const quickVoices = ttsProvider === 'qwen' ? QUICK_QWEN : QUICK_GEMINI;

  const accent = chat?.role?.accent_color || Colors.primary;
  const emoji = chat?.role?.avatar_emoji || '🤖';
  const roleName = chat?.role?.name || 'Nexus AI';
  const roleAvatarUrl = chat?.role?.avatar_url;
  const roleDesc = chat?.role?.description;

  return (
    <TouchableWithoutFeedback onPress={showUI}>
      <View style={styles.root}>
        <StatusBar barStyle="light-content" translucent backgroundColor="transparent" />

        {/* Full-screen background wallpaper */}
        {wallpaperUrl ? (
          <Image
            source={{ uri: wallpaperUrl }}
            style={styles.wallpaperFull}
            contentFit="cover"
            transition={800}
          />
        ) : roleAvatarUrl ? (
          <Image
            source={{ uri: roleAvatarUrl }}
            style={styles.wallpaperFull}
            contentFit="cover"
            transition={600}
          />
        ) : (
          <LinearGradient
            colors={[Colors.background, accent + '22', Colors.background]}
            style={styles.wallpaperFull}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 1 }}
          />
        )}

        {/* Dark cinematic overlay */}
        <LinearGradient
          colors={['rgba(13,13,26,0.85)', 'rgba(13,13,26,0.30)', 'rgba(13,13,26,0.75)']}
          style={styles.overlay}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
        />

        {/* Top accent glow */}
        <LinearGradient
          colors={[accent + '30', 'transparent']}
          style={styles.topGlow}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
        />

        {/* ── HEADER ── */}
        <Animated.View style={[styles.header, { paddingTop: insets.top + 2 }, headerStyle]}>
          <BlurView intensity={60} tint="dark" style={styles.headerBlur}>
            <View style={styles.headerInner}>
              <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
                <Ionicons name="chevron-back" size={24} color="rgba(255,255,255,0.9)" />
              </Pressable>

              {/* Avatar */}
              <Pressable
                onLongPress={handleRegenerateWallpaper}
                style={[styles.headerAvatar, { borderColor: accent + '80', overflow: 'hidden' }]}
                hitSlop={4}
              >
                {roleAvatarUrl ? (
                  <Image source={{ uri: roleAvatarUrl }} style={StyleSheet.absoluteFillObject} contentFit="cover" transition={200} />
                ) : (
                  <LinearGradient colors={[accent + '55', accent + '22']} style={styles.headerAvatarGradient}>
                    <Text style={styles.headerEmoji}>{emoji}</Text>
                  </LinearGradient>
                )}
                <View style={[styles.onlineDot, { backgroundColor: Colors.success, borderColor: 'rgba(0,0,0,0.6)' }]} />
              </Pressable>

              {/* Name + level */}
              <View style={styles.headerInfo}>
                <View style={styles.headerNameRow}>
                  <Text style={styles.headerName} numberOfLines={1}>{roleName}</Text>
                  <View style={[styles.levelBadge, { backgroundColor: accent + '30', borderColor: accent + '60' }]}>
                    <Text style={[styles.levelText, { color: accent }]}>Ур.1</Text>
                  </View>
                </View>
                {roleDesc ? (
                  <Text style={styles.headerDesc} numberOfLines={1}>{roleDesc}</Text>
                ) : (
                  <Text style={styles.headerStatus}>● Без ограничений</Text>
                )}
              </View>

              {/* Crystals + model */}
              <View style={styles.headerRight}>
                <Pressable
                  onPress={() => { setShowModelPicker(true); showUI(); }}
                  style={styles.crystalBtn}
                >
                  <Text style={styles.crystalIcon}>💎</Text>
                  <Text style={styles.crystalCount}>{CRYSTAL_COUNT.toLocaleString('ru')}</Text>
                </Pressable>
                {wallpaperLoading && <ActivityIndicator size="small" color={accent} style={{ marginLeft: 4 }} />}
              </View>
            </View>
          </BlurView>
        </Animated.View>

        {/* ── MESSAGES ── */}
        <KeyboardAvoidingView
          style={styles.chatArea}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
        >
          {loadingMessages ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={accent} size="large" />
              <Text style={styles.loadingText}>Загрузка...</Text>
            </View>
          ) : (
            <FlatList
              ref={flatRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={[styles.messageList, { paddingTop: insets.top + 80, paddingBottom: 90 + insets.bottom }]}
              showsVerticalScrollIndicator={false}
              onScrollBeginDrag={showUI}
              ListEmptyComponent={
                <View style={styles.emptyChat}>
                  {roleAvatarUrl || wallpaperUrl ? (
                    <View style={[styles.portraitPreview, { borderColor: accent + '60' }]}>
                      <Image
                        source={{ uri: roleAvatarUrl || wallpaperUrl! }}
                        style={styles.portraitImage}
                        contentFit="cover"
                        transition={400}
                      />
                      <LinearGradient
                        colors={['transparent', 'rgba(13,13,26,0.85)']}
                        style={StyleSheet.absoluteFillObject}
                      />
                      {!roleAvatarUrl && <Text style={styles.portraitEmoji}>{emoji}</Text>}
                    </View>
                  ) : (
                    <LinearGradient
                      colors={[accent + '33', accent + '11']}
                      style={styles.emptyEmojiWrap}
                    >
                      <Text style={styles.emptyEmoji}>{emoji}</Text>
                    </LinearGradient>
                  )}
                  <Text style={styles.emptyTitle}>{roleName}</Text>
                  {roleDesc ? <Text style={styles.emptyDesc}>{roleDesc}</Text> : null}
                  <View style={[styles.emptyHintCard, { borderColor: accent + '40' }]}>
                    <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFillObject as any} />
                    <Text style={styles.emptyHintText}>
                      Напишите что угодно — или «нарисуй...»{'\n'}для генерации изображений
                    </Text>
                  </View>
                </View>
              }
              renderItem={({ item }) => (
                <MessageBubble
                  message={item}
                  roleEmoji={emoji}
                  roleAvatarUrl={roleAvatarUrl || undefined}
                  accentColor={accent}
                  glassMode
                  isStreaming={item.id.startsWith('streaming_')}
                  onRegenerate={handleRegenerate}
                  onSaveMemory={handleSaveMemory}
                  onPress={showUI}
                  ttsEnabled={ttsEnabled}
                  ttsOptions={currentTTSOptions}
                />
              )}
            />
          )}

          {/* ── FOOTER ── */}
          <Animated.View style={[styles.footer, { paddingBottom: insets.bottom + 4 }, footerStyle]}>
            <BlurView intensity={70} tint="dark" style={styles.footerBlur}>
              {/* Quick action row */}
              <View style={styles.quickActions}>
                <Pressable
                  onPress={() => { setShowModePicker(true); showUI(); }}
                  style={[styles.quickBtn, { borderColor: accent + '60', backgroundColor: accent + '18' }]}
                >
                  <Text style={styles.quickBtnIcon}>{currentMode.icon}</Text>
                  <Text style={[styles.quickBtnLabel, { color: accent }]}>{currentMode.label}</Text>
                </Pressable>

                <Pressable
                  onPress={() => { showAlert('Голосовой звонок', 'Функция в разработке'); showUI(); }}
                  style={styles.quickBtn}
                >
                  <Ionicons name="call-outline" size={16} color="rgba(255,255,255,0.7)" />
                  <Text style={styles.quickBtnLabel}>Звонок</Text>
                </Pressable>

                <Pressable
                  onPress={handleImageRequest}
                  style={styles.quickBtn}
                >
                  <Ionicons name="image-outline" size={16} color="rgba(255,255,255,0.7)" />
                  <Text style={styles.quickBtnLabel}>Рисунок</Text>
                </Pressable>

                <Pressable
                  onPress={() => { setShowModelPicker(true); showUI(); }}
                  style={styles.quickBtn}
                >
                  <Text style={styles.quickBtnIcon}>{currentModelInfo.icon}</Text>
                  <Text style={styles.quickBtnLabel} numberOfLines={1}>
                    {currentModelInfo.label.split(' ').pop()}
                  </Text>
                </Pressable>
              </View>

              {/* Input row */}
              <View style={styles.inputRow}>
                <Pressable
                  onPress={() => { setShowVoiceSettings(true); showUI(); }}
                  style={[styles.inputIconBtn, ttsEnabled && ttsState === 'playing' && { opacity: 0.7 }]}
                  hitSlop={8}
                >
                  <Ionicons
                    name={ttsEnabled ? (ttsState === 'playing' ? 'volume-high' : 'mic-outline') : 'mic-off-outline'}
                    size={20}
                    color={ttsEnabled ? (ttsState === 'playing' ? accent : 'rgba(255,255,255,0.5)') : 'rgba(255,255,255,0.25)'}
                  />
                </Pressable>

                <View style={[styles.inputPill, { borderColor: 'rgba(255,255,255,0.12)' }]}>
                  <TextInput
                    style={styles.inputText}
                    value={input}
                    onChangeText={setInput}
                    onFocus={showUI}
                    placeholder="Написать сообщение..."
                    placeholderTextColor="rgba(255,255,255,0.3)"
                    multiline
                    maxLength={4000}
                  />
                </View>

                <Pressable
                  onPress={handleSend}
                  disabled={!input.trim() || sending}
                  style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.8 }]}
                >
                  <LinearGradient
                    colors={input.trim() && !sending ? [accent, Colors.accent] : ['rgba(255,255,255,0.08)', 'rgba(255,255,255,0.08)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.sendBtnGrad}
                  >
                    {sending ? (
                      <ActivityIndicator color="#fff" size="small" />
                    ) : (
                      <Ionicons name="send" size={18} color={input.trim() ? '#fff' : 'rgba(255,255,255,0.3)'} />
                    )}
                  </LinearGradient>
                </Pressable>
              </View>
            </BlurView>
          </Animated.View>
        </KeyboardAvoidingView>

        {/* ── MODEL PICKER ── */}
        <Modal visible={showModelPicker} transparent animationType="slide" onRequestClose={() => setShowModelPicker(false)}>
          <View style={styles.sheetOverlay}>
            <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowModelPicker(false)} />
            <View style={styles.sheet}>
              <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFillObject as any} />
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>Модель ИИ</Text>
              <Text style={styles.sheetSub}>Применяется к этому чату</Text>
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
                {['Google', 'OpenAI', 'Anthropic', 'Meta'].map((providerName) => {
                  const providerModels = MODELS.filter((m) => m.provider === providerName);
                  if (!providerModels.length) return null;
                  return (
                    <View key={providerName}>
                      <Text style={styles.sheetProviderLabel}>{providerName}</Text>
                      {providerModels.map((m) => {
                        const selected = m.id === currentModel;
                        return (
                          <Pressable
                            key={m.id}
                            onPress={() => handleSelectModel(m.id)}
                            style={({ pressed }) => [
                              styles.sheetItem,
                              selected && { borderColor: accent, backgroundColor: accent + '18' },
                              pressed && { opacity: 0.8 },
                            ]}
                          >
                            <Text style={styles.sheetItemIcon}>{m.icon}</Text>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.sheetItemLabel, selected && { color: accent }]}>{m.label}</Text>
                              <Text style={styles.sheetItemDesc}>{m.desc}</Text>
                            </View>
                            {selected && <Ionicons name="checkmark-circle" size={20} color={accent} />}
                          </Pressable>
                        );
                      })}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </Modal>

        {/* ── VOICE SETTINGS ── */}
        <Modal visible={showVoiceSettings} transparent animationType="slide" onRequestClose={() => setShowVoiceSettings(false)}>
          <View style={styles.sheetOverlay}>
            <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowVoiceSettings(false)} />
            <View style={styles.sheet}>
              <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFillObject as any} />
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>Озвучка</Text>
              <Text style={styles.sheetSub}>Голос персонажа в чате</Text>

              {/* TTS on/off */}
              <View style={styles.ttsToggleRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ttsToggleLabel}>Автоозвучка ответов</Text>
                  <Text style={styles.ttsToggleDesc}>Каждый ответ озвучивается автоматически</Text>
                </View>
                <Pressable
                  onPress={() => setTtsEnabled((v) => !v)}
                  style={[styles.ttsToggleSwitch, ttsEnabled && { backgroundColor: accent }]}
                >
                  <View style={[styles.ttsToggleThumb, ttsEnabled && { transform: [{ translateX: 20 }] }]} />
                </Pressable>
              </View>

              {/* Provider */}
              <Text style={[styles.sheetSub, { marginTop: Spacing.md, marginBottom: 8 }]}>Провайдер</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: Spacing.md }}>
                {(['qwen', 'gemini'] as const).map((p) => {
                  const meta = PROVIDER_META[p];
                  return (
                    <Pressable
                      key={p}
                      onPress={() => {
                        setTtsProvider(p);
                        setTtsVoice(p === 'qwen' ? 'cherry' : 'Zephyr');
                      }}
                      style={[styles.sheetItem, { flex: 1, flexDirection: 'row', gap: 8 },
                        ttsProvider === p && { borderColor: meta.color, backgroundColor: meta.color + '18' }
                      ]}
                    >
                      <Text style={{ fontSize: 20 }}>{meta.icon}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.sheetItemLabel, ttsProvider === p && { color: meta.color }]}>{meta.label}</Text>
                        <Text style={styles.sheetItemDesc}>{p === 'qwen' ? 'Клонирование' : '30 голосов'}</Text>
                      </View>
                      {ttsProvider === p && <Ionicons name="checkmark-circle" size={18} color={meta.color} />}
                    </Pressable>
                  );
                })}
              </View>

              {/* Voice picker */}
              <Text style={[styles.sheetSub, { marginBottom: 8 }]}>Голос</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: Spacing.md }}>
                {quickVoices.map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => setTtsVoice(v.id)}
                    style={[
                      styles.voiceChipInChat,
                      ttsVoice === v.id && { borderColor: accent, backgroundColor: accent + '22' },
                    ]}
                  >
                    <Text style={{ fontSize: 18 }}>{v.icon}</Text>
                    <Text style={[styles.voiceChipLabel, ttsVoice === v.id && { color: accent }]}>{v.label}</Text>
                  </Pressable>
                ))}
                {/* Custom profiles */}
                {ttsVoiceProfiles.filter(vp => vp.provider === ttsProvider).map((vp) => (
                  <Pressable
                    key={vp.id}
                    onPress={() => setTtsVoice(vp.voice_id ?? 'cherry')}
                    style={[
                      styles.voiceChipInChat,
                      ttsVoice === vp.voice_id && { borderColor: accent, backgroundColor: accent + '22' },
                    ]}
                  >
                    <Text style={{ fontSize: 18 }}>{vp.icon}</Text>
                    <Text style={[styles.voiceChipLabel, ttsVoice === vp.voice_id && { color: accent }]}>{vp.name}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              {/* Speed slider steps */}
              <Text style={[styles.sheetSub, { marginBottom: 8 }]}>Скорость: {ttsSpeed.toFixed(1)}x</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: Spacing.lg }}>
                {[0.75, 1.0, 1.25, 1.5, 1.75].map((s) => (
                  <Pressable
                    key={s}
                    onPress={() => setTtsSpeed(s)}
                    style={[
                      styles.speedBtn,
                      ttsSpeed === s && { borderColor: accent, backgroundColor: accent + '22' }
                    ]}
                  >
                    <Text style={[styles.speedBtnText, ttsSpeed === s && { color: accent }]}>{s}x</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          </View>
        </Modal>

        {/* ── MODE PICKER ── */}
        <Modal visible={showModePicker} transparent animationType="slide" onRequestClose={() => setShowModePicker(false)}>
          <View style={styles.sheetOverlay}>
            <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowModePicker(false)} />
            <View style={styles.sheet}>
              <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFillObject as any} />
              <View style={styles.sheetHandle} />
              <Text style={styles.sheetTitle}>Режим чата</Text>
              <Text style={styles.sheetSub}>Определяет стиль и поведение персонажа</Text>
              {MODES.map((mode) => {
                const selected = mode.id === currentMode.id;
                return (
                  <Pressable
                    key={mode.id}
                    onPress={() => { setCurrentMode(mode); setShowModePicker(false); }}
                    style={({ pressed }) => [
                      styles.sheetItem,
                      selected && { borderColor: accent, backgroundColor: accent + '18' },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text style={styles.sheetItemIcon}>{mode.icon}</Text>
                    <Text style={[styles.sheetItemLabel, selected && { color: accent }]}>{mode.label}</Text>
                    {selected && <Ionicons name="checkmark-circle" size={20} color={accent} />}
                  </Pressable>
                );
              })}
            </View>
          </View>
        </Modal>
      </View>
    </TouchableWithoutFeedback>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  wallpaperFull: {
    ...StyleSheet.absoluteFillObject,
    width: SCREEN_W,
    height: SCREEN_H,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  topGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 200,
  },

  // Header
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    overflow: 'hidden',
  },
  headerBlur: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: 10,
    paddingTop: 4,
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  headerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
    overflow: 'hidden',
    flexShrink: 0,
  },
  headerAvatarGradient: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerEmoji: { fontSize: 20 },
  onlineDot: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 2,
  },
  headerInfo: { flex: 1 },
  headerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerName: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: '#fff',
    includeFontPadding: false,
    flexShrink: 1,
  },
  levelBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    flexShrink: 0,
  },
  levelText: {
    fontSize: Typography.xs - 1,
    fontWeight: Typography.bold,
    includeFontPadding: false,
  },
  headerDesc: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.45)',
    marginTop: 2,
    includeFontPadding: false,
  },
  headerStatus: {
    fontSize: Typography.xs,
    color: Colors.success,
    marginTop: 2,
    includeFontPadding: false,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  crystalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  crystalIcon: { fontSize: 13 },
  crystalCount: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: Typography.semiBold,
    includeFontPadding: false,
  },

  // Chat area
  chatArea: {
    flex: 1,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  loadingText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: Typography.sm,
    includeFontPadding: false,
  },
  messageList: {
    flexGrow: 1,
  },

  // Empty state
  emptyChat: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 40,
    paddingBottom: 120,
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  portraitPreview: {
    width: 160,
    height: 210,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'flex-end',
    ...Shadows.lg,
  },
  portraitImage: {
    ...StyleSheet.absoluteFillObject as any,
  },
  portraitEmoji: {
    fontSize: 52,
    marginBottom: Spacing.md,
    zIndex: 2,
  },
  emptyEmojiWrap: {
    width: 110,
    height: 110,
    borderRadius: 55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyEmoji: { fontSize: 56 },
  emptyTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: '#fff',
    textAlign: 'center',
    includeFontPadding: false,
    marginTop: 4,
  },
  emptyDesc: {
    fontSize: Typography.sm,
    color: 'rgba(255,255,255,0.5)',
    textAlign: 'center',
    lineHeight: Typography.sm * 1.6,
    includeFontPadding: false,
  },
  emptyHintCard: {
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    overflow: 'hidden',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    marginTop: 4,
  },
  emptyHintText: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.45)',
    textAlign: 'center',
    lineHeight: Typography.xs * 1.6,
    includeFontPadding: false,
    zIndex: 2,
  },

  // Footer
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    overflow: 'hidden',
  },
  footerBlur: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    paddingTop: 10,
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: Spacing.md,
    gap: 8,
    marginBottom: 8,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    borderRadius: BorderRadius.md,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.10)',
    gap: 3,
    minWidth: 0,
  },
  quickBtnIcon: { fontSize: 15 },
  quickBtnLabel: {
    fontSize: 10,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: Typography.medium,
    includeFontPadding: false,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.md,
    paddingBottom: 8,
    gap: 8,
  },
  inputIconBtn: {
    width: 40,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  inputPill: {
    flex: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    minHeight: 44,
    maxHeight: 120,
    justifyContent: 'center',
  },
  inputText: {
    fontSize: Typography.md,
    color: '#fff',
    includeFontPadding: false,
  },
  sendBtn: { flexShrink: 0 },
  sendBtnGrad: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Bottom sheets
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    backgroundColor: 'rgba(13,13,26,0.6)',
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  sheetTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: '#fff',
    includeFontPadding: false,
  },
  sheetSub: {
    fontSize: Typography.sm,
    color: 'rgba(255,255,255,0.45)',
    marginTop: 4,
    marginBottom: Spacing.lg,
    includeFontPadding: false,
  },
  sheetItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: 14,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    marginBottom: 8,
  },
  sheetProviderLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: 'rgba(255,255,255,0.35)',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    paddingHorizontal: Spacing.md,
    paddingVertical: 8,
    includeFontPadding: false,
  },
  sheetItemIcon: { fontSize: 22 },
  sheetItemLabel: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: '#fff',
    includeFontPadding: false,
    flex: 1,
  },
  sheetItemDesc: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.35)',
    marginTop: 2,
    includeFontPadding: false,
  },

  // TTS voice settings
  ttsToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.04)',
    paddingHorizontal: Spacing.md,
    marginBottom: 4,
  },
  ttsToggleLabel: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: '#fff',
    includeFontPadding: false,
  },
  ttsToggleDesc: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.35)',
    marginTop: 2,
    includeFontPadding: false,
  },
  ttsToggleSwitch: {
    width: 44,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(255,255,255,0.15)',
    padding: 3,
    justifyContent: 'center',
  },
  ttsToggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  voiceChipInChat: {
    flexDirection: 'column',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.12)',
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginRight: 8,
    minWidth: 60,
  },
  voiceChipLabel: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.6)',
    fontWeight: Typography.medium,
    includeFontPadding: false,
  },
  speedBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  speedBtnText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: 'rgba(255,255,255,0.5)',
    includeFontPadding: false,
  },
});
