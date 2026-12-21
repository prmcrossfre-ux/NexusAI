// Powered by OnSpace.AI
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, TextInput,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator,
  Modal, ScrollView, Dimensions,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, Easing, runOnJS,
} from 'react-native-reanimated';
import { BlurView } from 'expo-blur';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useChats } from '@/hooks/useChats';
import { useAlert } from '@/template/ui';
import MessageBubble from '@/components/ui/MessageBubble';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { generateImage } from '@/services/aiService';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

const MODELS = [
  { id: 'google/gemini-3-flash-preview', label: 'Gemini 3 Flash', desc: 'Быстрый · Умный', icon: '⚡' },
  { id: 'google/gemini-3-pro-preview', label: 'Gemini 3 Pro', desc: 'Мощный · Глубокий', icon: '🧠' },
  { id: 'google/gemini-2.5-flash-lite', label: 'Gemini 2.5 Lite', desc: 'Молниеносный', icon: '🚀' },
  { id: 'openai/gpt-5-mini', label: 'GPT-5 Mini', desc: 'Баланс скорости', icon: '✨' },
  { id: 'openai/gpt-5.1', label: 'GPT-5.1', desc: 'Флагман OpenAI', icon: '👑' },
  { id: 'openai/gpt-5-nano', label: 'GPT-5 Nano', desc: 'Ультра быстрый', icon: '⚡' },
];

const MODES = [
  { id: 'roleplay', label: 'Ролевой', icon: '🎭', systemSuffix: 'You are in deep immersive roleplay mode. Be expressive, dramatic, and fully embody your character.' },
  { id: 'creative', label: 'Творческий', icon: '🎨', systemSuffix: 'You are in creative mode. Help with stories, art, ideas, and world-building with rich imagination.' },
  { id: 'chat', label: 'Чат', icon: '💬', systemSuffix: 'You are in casual chat mode. Be friendly, natural, and conversational.' },
  { id: 'analytical', label: 'Анализ', icon: '🔬', systemSuffix: 'You are in structured analytical mode. Be concise, rigorous, and evidence-oriented.' },
];

function wallpaperKey(roleId?: string) {
  return `wallpaper_${roleId ?? 'default'}`;
}

async function getCachedWallpaper(roleId?: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(wallpaperKey(roleId));
  } catch {
    return null;
  }
}

async function setCachedWallpaper(roleId: string | undefined, url: string) {
  try {
    await AsyncStorage.setItem(wallpaperKey(roleId), url);
  } catch {
    // ignore storage errors
  }
}

function buildWallpaperPrompt(roleName: string, emoji: string, accentColor: string, description?: string): string {
  return `Cinematic atmospheric full-screen wallpaper for AI character named "${roleName}" (${emoji}). ${description ?? ''}. Detailed dark digital art background, neon ${accentColor} energy streams, glowing particles, deep space nebula, abstract ethereal atmosphere, 9:16 portrait composition, no text, no faces, purely abstract atmospheric environment, dramatic volumetric lighting.`;
}

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    chats, messages, loadingMessages, sending,
    openChatById, sendMessage, regenerateMessage, setActiveChatModel,
    saveMemory, activeChat: contextChat,
  } = useChats();
  const { showAlert } = useAlert();

  const [input, setInput] = useState('');
  const [inputFocused, setInputFocused] = useState(false);
  const [chatNotFound, setChatNotFound] = useState(false);
  const [wallpaperUrl, setWallpaperUrl] = useState<string | null>(null);
  const [wallpaperLoading, setWallpaperLoading] = useState(false);
  const [showModelPicker, setShowModelPicker] = useState(false);
  const [showModePicker, setShowModePicker] = useState(false);
  const [currentMode, setCurrentMode] = useState(MODES[0]);
  const [uiVisible, setUiVisible] = useState(true);
  const flatRef = useRef<FlatList>(null);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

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

  const clearHideTimer = useCallback(() => {
    if (hideTimer.current) {
      clearTimeout(hideTimer.current);
      hideTimer.current = null;
    }
  }, []);

  const showUI = useCallback((keepPinned = false) => {
    setUiVisible(true);
    headerOpacity.value = withTiming(1, { duration: 240 });
    footerOpacity.value = withTiming(1, { duration: 240 });
    clearHideTimer();
    if (keepPinned || inputFocused || showModelPicker || showModePicker) {
      return;
    }
    hideTimer.current = setTimeout(() => {
      headerOpacity.value = withTiming(0, { duration: 480 });
      footerOpacity.value = withTiming(0, { duration: 480 });
      runOnJS(setUiVisible)(false);
    }, 5000);
  }, [clearHideTimer, headerOpacity, footerOpacity, inputFocused, showModelPicker, showModePicker]);

  useEffect(() => {
    if (inputFocused || showModelPicker || showModePicker) {
      showUI(true);
    } else {
      showUI(false);
    }
    return clearHideTimer;
  }, [inputFocused, showModelPicker, showModePicker, showUI, clearHideTimer]);

  const chat = chats.find((c) => c.id === id) ?? (contextChat?.id === id ? contextChat : null);
  const currentModel = chat?.model_id ?? 'google/gemini-3-flash-preview';
  const currentModelInfo = MODELS.find((m) => m.id === currentModel) ?? MODELS[0];

  // Deep-link safe chat loader
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    setChatNotFound(false);
    openChatById(id).then((loaded) => {
      if (!cancelled && !loaded) {
        setChatNotFound(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Wallpaper loader: prefer cached wallpaper or role avatar before generating a 2K image
  useEffect(() => {
    if (!chat) return;
    let cancelled = false;
    const roleId = chat.role_id;
    const roleAvatar = chat.role?.avatar_url;

    async function loadWallpaper() {
      const cached = await getCachedWallpaper(roleId);
      if (cancelled) return;
      if (cached) {
        setWallpaperUrl(cached);
        return;
      }
      if (roleAvatar) {
        setWallpaperUrl(roleAvatar);
        return;
      }
      setWallpaperLoading(true);
      try {
        const prompt = buildWallpaperPrompt(
          chat!.role?.name ?? 'Nexus AI',
          chat!.role?.avatar_emoji ?? '🤖',
          chat!.role?.accent_color ?? '#8B5CF6',
          chat!.role?.description
        );
        const result = await generateImage(prompt, { purpose: 'wallpaper', aspect_ratio: '9:16', image_size: '2K' });
        if (!cancelled && !result.error && result.imageUrl) {
          setWallpaperUrl(result.imageUrl);
          await setCachedWallpaper(roleId, result.imageUrl);
        }
      } catch {
        // fallback gradient stays visible
      } finally {
        if (!cancelled) setWallpaperLoading(false);
      }
    }

    loadWallpaper();
    return () => {
      cancelled = true;
    };
  }, [chat?.id, chat?.role_id, chat?.role?.avatar_url]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatRef.current?.scrollToEnd({ animated: true });
      }, 120);
    }
  }, [messages.length]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sending || !chat) return;
    setInput('');
    showUI(true);
    try {
      await sendMessage(text, currentMode.systemSuffix);
    } catch (e: any) {
      setInput(text);
      showAlert('Ошибка отправки', e?.message || 'Не удалось отправить сообщение');
    }
  }, [input, sending, chat, sendMessage, currentMode.systemSuffix, showUI, showAlert]);

  const handleRegenerate = useCallback(async (messageId: string) => {
    try {
      await regenerateMessage(messageId, currentMode.systemSuffix);
    } catch (e: any) {
      showAlert('Ошибка', e?.message || 'Не удалось пересоздать ответ');
    }
  }, [regenerateMessage, currentMode.systemSuffix, showAlert]);

  const handleSaveMemory = useCallback((content: string) => {
    showAlert('Сохранить в память?', `"${content.slice(0, 80)}${content.length > 80 ? '...' : ''}"`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Сохранить',
        onPress: async () => {
          try {
            await saveMemory(content.slice(0, 300));
            showAlert('Сохранено', 'Факт добавлен в память ИИ');
          } catch {
            showAlert('Ошибка', 'Не удалось сохранить');
          }
        },
      },
    ]);
  }, [saveMemory, showAlert]);

  const handleSelectModel = useCallback(async (modelId: string) => {
    setShowModelPicker(false);
    try {
      await setActiveChatModel(modelId);
    } catch (e: any) {
      showAlert('Ошибка', e?.message || 'Не удалось сменить модель');
    }
  }, [setActiveChatModel, showAlert]);

  const handleRegenerateWallpaper = useCallback(async () => {
    if (!chat || wallpaperLoading) return;
    await AsyncStorage.removeItem(wallpaperKey(chat.role_id));
    setWallpaperUrl(null);
    setWallpaperLoading(true);
    try {
      const prompt = buildWallpaperPrompt(
        chat.role?.name ?? 'Nexus AI',
        chat.role?.avatar_emoji ?? '🤖',
        chat.role?.accent_color ?? '#8B5CF6',
        chat.role?.description
      );
      const result = await generateImage(prompt, { purpose: 'wallpaper', aspect_ratio: '9:16', image_size: '2K' });
      if (result.error || !result.imageUrl) {
        showAlert('Ошибка', result.error || 'Не удалось сгенерировать обои');
        return;
      }
      setWallpaperUrl(result.imageUrl);
      await setCachedWallpaper(chat.role_id, result.imageUrl);
    } catch (e: any) {
      showAlert('Ошибка', e?.message || 'Не удалось сгенерировать обои');
    } finally {
      setWallpaperLoading(false);
    }
  }, [chat, wallpaperLoading, showAlert]);

  const handleImageRequest = useCallback(async () => {
    showUI(true);
    if (!input.trim()) {
      setInput('нарисуй ');
      return;
    }
    const text = input.trim();
    setInput('');
    try {
      await sendMessage(text, currentMode.systemSuffix);
    } catch (e: any) {
      setInput(text);
      showAlert('Ошибка отправки', e?.message || 'Не удалось отправить запрос');
    }
  }, [input, sendMessage, currentMode.systemSuffix, showUI, showAlert]);

  const accent = chat?.role?.accent_color || Colors.primary;
  const emoji = chat?.role?.avatar_emoji || '🤖';
  const roleName = chat?.role?.name || 'Nexus AI';
  const roleAvatarUrl = chat?.role?.avatar_url;
  const roleDesc = chat?.role?.description;

  if (chatNotFound) {
    return (
      <View style={[styles.root, styles.notFoundWrap]}>
        <StatusBar barStyle="light-content" />
        <Ionicons name="chatbubble-ellipses-outline" size={56} color={Colors.textMuted} />
        <Text style={styles.notFoundTitle}>Чат не найден</Text>
        <Text style={styles.notFoundDesc}>Возможно, он был удалён или ссылка устарела.</Text>
        <Pressable
          onPress={() => router.replace('/')}
          accessibilityRole="button"
          accessibilityLabel="Вернуться к списку чатов"
          style={styles.notFoundBtn}
        >
          <Text style={styles.notFoundBtnText}>К чатам</Text>
        </Pressable>
      </View>
    );
  }

  return (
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
        colors={['rgba(13,13,26,0.85)', 'rgba(13,13,26,0.30)', 'rgba(13,13,26,0.78)']}
        style={styles.overlay}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
      />

      {/* Top accent glow */}
      <LinearGradient
        colors={[accent + '30', 'transparent']}
        style={styles.topGlow}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        pointerEvents="none"
      />

      {/* Header */}
      <Animated.View
        pointerEvents={uiVisible ? 'auto' : 'none'}
        style={[styles.header, { paddingTop: insets.top + 2 }, headerStyle]}
      >
        <BlurView intensity={60} tint="dark" style={styles.headerBlur}>
          <View style={styles.headerInner}>
            <Pressable
              onPress={() => router.back()}
              style={styles.backBtn}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Назад к чатам"
            >
              <Ionicons name="chevron-back" size={24} color="rgba(255,255,255,0.9)" />
            </Pressable>

            <View style={[styles.headerAvatar, { borderColor: accent + '80', overflow: 'hidden' }]}>
              {roleAvatarUrl ? (
                <Image source={{ uri: roleAvatarUrl }} style={StyleSheet.absoluteFillObject} contentFit="cover" transition={200} />
              ) : (
                <LinearGradient colors={[accent + '55', accent + '22']} style={styles.headerAvatarGradient}>
                  <Text style={styles.headerEmoji}>{emoji}</Text>
                </LinearGradient>
              )}
              <View style={[styles.onlineDot, { backgroundColor: Colors.success, borderColor: 'rgba(0,0,0,0.6)' }]} />
            </View>

            <View style={styles.headerInfo}>
              <Text style={styles.headerName} numberOfLines={1}>{roleName}</Text>
              {roleDesc ? (
                <Text style={styles.headerDesc} numberOfLines={1}>{roleDesc}</Text>
              ) : (
                <Text style={styles.headerStatus}>● {currentMode.label}</Text>
              )}
            </View>

            <View style={styles.headerRight}>
              <Pressable
                onPress={handleRegenerateWallpaper}
                disabled={wallpaperLoading || !chat}
                accessibilityRole="button"
                accessibilityLabel="Сгенерировать новые обои чата"
                style={styles.wallpaperBtn}
                hitSlop={6}
              >
                {wallpaperLoading ? (
                  <ActivityIndicator size="small" color={accent} />
                ) : (
                  <Ionicons name="sparkles-outline" size={16} color="rgba(255,255,255,0.8)" />
                )}
              </Pressable>

              <Pressable
                onPress={() => {
                  setShowModelPicker(true);
                  showUI(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Выбрать модель ИИ"
                style={styles.modelBadge}
              >
                <Text style={styles.modelBadgeIcon}>{currentModelInfo.icon}</Text>
                <Text style={styles.modelBadgeText} numberOfLines={1}>
                  {currentModelInfo.label}
                </Text>
                <Ionicons name="chevron-down" size={12} color="rgba(255,255,255,0.6)" />
              </Pressable>
            </View>
          </View>
        </BlurView>
      </Animated.View>

      {/* Messages */}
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
            contentContainerStyle={[
              styles.messageList,
              { paddingTop: insets.top + 80, paddingBottom: 140 + insets.bottom },
            ]}
            showsVerticalScrollIndicator={false}
            onScrollBeginDrag={() => showUI(false)}
            ListEmptyComponent={
              <Pressable onPress={() => showUI(false)} style={styles.emptyChat}>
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
                  <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFillObject} />
                  <Text style={styles.emptyHintText}>
                    Напишите что угодно — или «нарисуй...»{'\n'}для генерации изображений
                  </Text>
                </View>
              </Pressable>
            }
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                roleEmoji={emoji}
                roleAvatarUrl={roleAvatarUrl || undefined}
                accentColor={accent}
                onRegenerate={handleRegenerate}
                onSaveMemory={handleSaveMemory}
                onPress={() => showUI(false)}
              />
            )}
          />
        )}

        {/* Footer */}
        <Animated.View
          pointerEvents={uiVisible ? 'auto' : 'none'}
          style={[styles.footer, { paddingBottom: insets.bottom + 4 }, footerStyle]}
        >
          <BlurView intensity={70} tint="dark" style={styles.footerBlur}>
            <View style={styles.quickActions}>
              <Pressable
                onPress={() => {
                  setShowModePicker(true);
                  showUI(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Выбрать режим чата"
                style={[styles.quickBtn, { borderColor: accent + '60', backgroundColor: accent + '18' }]}
              >
                <Text style={styles.quickBtnIcon}>{currentMode.icon}</Text>
                <Text style={[styles.quickBtnLabel, { color: accent }]}>{currentMode.label}</Text>
              </Pressable>

              <Pressable
                onPress={handleImageRequest}
                accessibilityRole="button"
                accessibilityLabel="Запросить генерацию изображения"
                style={styles.quickBtn}
              >
                <Ionicons name="image-outline" size={16} color="rgba(255,255,255,0.75)" />
                <Text style={styles.quickBtnLabel}>Рисунок</Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  setShowModelPicker(true);
                  showUI(true);
                }}
                accessibilityRole="button"
                accessibilityLabel="Сменить модель ИИ"
                style={styles.quickBtn}
              >
                <Text style={styles.quickBtnIcon}>{currentModelInfo.icon}</Text>
                <Text style={styles.quickBtnLabel} numberOfLines={1}>
                  {currentModelInfo.label.split(' ').slice(-1)[0]}
                </Text>
              </Pressable>
            </View>

            <View style={styles.inputRow}>
              <View style={[styles.inputPill, { borderColor: inputFocused ? accent + '99' : 'rgba(255,255,255,0.14)' }]}>
                <TextInput
                  style={styles.inputText}
                  value={input}
                  onChangeText={(text) => {
                    setInput(text);
                    showUI(true);
                  }}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder="Написать сообщение..."
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  multiline
                  maxLength={4000}
                  accessibilityLabel="Поле ввода сообщения"
                />
              </View>

              <Pressable
                onPress={handleSend}
                disabled={!input.trim() || sending || !chat}
                accessibilityRole="button"
                accessibilityLabel="Отправить сообщение"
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

      {/* Model picker */}
      <Modal
        visible={showModelPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModelPicker(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowModelPicker(false)} />
          <View style={styles.sheet}>
            <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFillObject} />
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Модель ИИ</Text>
            <Text style={styles.sheetSub}>Применяется к этому чату</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
              {MODELS.map((m) => {
                const selected = m.id === currentModel;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => handleSelectModel(m.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Выбрать модель ${m.label}`}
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
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Mode picker */}
      <Modal
        visible={showModePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModePicker(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowModePicker(false)} />
          <View style={styles.sheet}>
            <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFillObject} />
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Режим чата</Text>
            <Text style={styles.sheetSub}>Добавляет инструкцию стиля к системному промпту</Text>
            {MODES.map((mode) => {
              const selected = mode.id === currentMode.id;
              return (
                <Pressable
                  key={mode.id}
                  onPress={() => {
                    setCurrentMode(mode);
                    setShowModePicker(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Выбрать режим ${mode.label}`}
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
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  notFoundWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    gap: Spacing.sm,
  },
  notFoundTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginTop: Spacing.sm,
  },
  notFoundDesc: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  notFoundBtn: {
    marginTop: Spacing.md,
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.full,
  },
  notFoundBtnText: {
    color: '#fff',
    fontWeight: Typography.semiBold,
    fontSize: Typography.md,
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
  headerInfo: { flex: 1, minWidth: 0 },
  headerName: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: '#fff',
    includeFontPadding: false,
  },
  headerDesc: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.5)',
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
    gap: 6,
    flexShrink: 0,
  },
  wallpaperBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
  },
  modelBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: BorderRadius.full,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    maxWidth: 140,
  },
  modelBadgeIcon: { fontSize: 12 },
  modelBadgeText: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: Typography.semiBold,
    includeFontPadding: false,
    flexShrink: 1,
  },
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
    color: 'rgba(255,255,255,0.45)',
    fontSize: Typography.sm,
    includeFontPadding: false,
  },
  messageList: {
    flexGrow: 1,
  },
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
    ...StyleSheet.absoluteFillObject,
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
    color: 'rgba(255,255,255,0.55)',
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
    color: 'rgba(255,255,255,0.55)',
    textAlign: 'center',
    lineHeight: Typography.xs * 1.6,
    includeFontPadding: false,
    zIndex: 2,
  },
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
    color: 'rgba(255,255,255,0.65)',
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
    backgroundColor: 'rgba(13,13,26,0.85)',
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
    color: 'rgba(255,255,255,0.4)',
    marginTop: 2,
    includeFontPadding: false,
  },
});
