// Powered by OnSpace.AI
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, TextInput,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator,
  Modal, ScrollView,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { useChats } from '@/hooks/useChats';
import { useAlert } from '@/template/ui';
import MessageBubble from '@/components/ui/MessageBubble';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { generateImage } from '@/services/aiService';

import AsyncStorage from '@react-native-async-storage/async-storage';

const MODELS = [
  { id: 'google/gemini-3-flash-preview', label: 'Gemini 3 Flash', desc: 'Быстрый · Умный', icon: '⚡' },
  { id: 'google/gemini-3-pro-preview', label: 'Gemini 3 Pro', desc: 'Мощный · Медленнее', icon: '🧠' },
  { id: 'google/gemini-2.5-flash-lite', label: 'Gemini 2.5 Lite', desc: 'Самый быстрый', icon: '🚀' },
  { id: 'openai/gpt-5-mini', label: 'GPT-5 Mini', desc: 'Баланс скорости', icon: '✨' },
  { id: 'openai/gpt-5.1', label: 'GPT-5.1', desc: 'Флагман OpenAI', icon: '👑' },
  { id: 'openai/gpt-5-nano', label: 'GPT-5 Nano', desc: 'Ультра быстрый', icon: '⚡' },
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
  } catch {}
}

function buildWallpaperPrompt(roleName: string, emoji: string, accentColor: string, description?: string): string {
  return `Cinematic atmospheric wallpaper for an AI character named "${roleName}" (${emoji}). ${description ? description + '.' : ''} Abstract digital art background, dark and moody, neon ${accentColor} energy streams, glowing particles, deep space nebula, ultra-detailed, 9:16 portrait, no text, no faces, no people, purely atmospheric abstract art, dramatic lighting, 8K quality, masterpiece.`;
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
  const flatRef = useRef<FlatList>(null);

  const chat = chats.find((c) => c.id === id) ?? contextChat;
  const currentModel = chat?.model_id ?? 'google/gemini-3-flash-preview';
  const currentModelInfo = MODELS.find((m) => m.id === currentModel) ?? MODELS[0];

  // Load or generate wallpaper for the role
  useEffect(() => {
    if (!chat) return;
    const roleId = chat.role_id;

    async function loadWallpaper() {
      const cached = await getCachedWallpaper(roleId);
      if (cached) {
        setWallpaperUrl(cached);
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
        // Use pro model + 9:16 aspect for better wallpaper quality
        const result = await generateImage(prompt, {
          purpose: 'wallpaper',
          aspect_ratio: '9:16',
          image_size: '2K',
        });
        if (!result.error && result.imageUrl) {
          setWallpaperUrl(result.imageUrl);
          await setCachedWallpaper(roleId, result.imageUrl);
        }
      } catch {
        // Wallpaper is optional
      } finally {
        setWallpaperLoading(false);
      }
    }

    loadWallpaper();
  }, [chat?.id]);

  useEffect(() => {
    if (chat) {
      openChat(chat);
    }
  }, [id]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages.length]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || sending) return;
    setInput('');
    await sendMessage(text);
  }, [input, sending, sendMessage]);

  const handleRegenerate = useCallback(async (messageId: string) => {
    await regenerateMessage(messageId);
  }, [regenerateMessage]);

  const handleSaveMemory = useCallback((content: string) => {
    showAlert(
      'Сохранить в память?',
      `"${content.slice(0, 80)}${content.length > 80 ? '...' : ''}"`,
      [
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
      ]
    );
  }, [saveMemory, showAlert]);

  const handleSelectModel = useCallback(async (modelId: string) => {
    setShowModelPicker(false);
    try {
      await setActiveChatModel(modelId);
    } catch (e: any) {
      showAlert('Ошибка', e.message);
    }
  }, [setActiveChatModel, showAlert]);

  const handleRegenerateWallpaper = useCallback(async () => {
    if (!chat) return;
    const roleId = chat.role_id;
    await AsyncStorage.removeItem(wallpaperKey(roleId));
    setWallpaperUrl(null);
    setWallpaperLoading(true);
    try {
      const prompt = buildWallpaperPrompt(
        chat.role?.name ?? 'Nexus AI',
        chat.role?.avatar_emoji ?? '🤖',
        chat.role?.accent_color ?? '#8B5CF6',
        chat.role?.description
      );
      const result = await generateImage(prompt, {
        purpose: 'wallpaper',
        aspect_ratio: '9:16',
        image_size: '2K',
      });
      if (!result.error && result.imageUrl) {
        setWallpaperUrl(result.imageUrl);
        await setCachedWallpaper(roleId, result.imageUrl);
      }
    } catch {}
    finally {
      setWallpaperLoading(false);
    }
  }, [chat]);

  const accent = chat?.role?.accent_color || Colors.primary;
  const emoji = chat?.role?.avatar_emoji || '🤖';
  const roleName = chat?.role?.name || 'Nexus AI';
  const roleAvatarUrl = chat?.role?.avatar_url;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="chevron-back" size={26} color={Colors.textPrimary} />
        </Pressable>

        <Pressable
          onLongPress={handleRegenerateWallpaper}
          style={[styles.roleAvatar, { backgroundColor: accent + '22', overflow: 'hidden' }]}
        >
          {roleAvatarUrl ? (
            <Image
              source={{ uri: roleAvatarUrl }}
              style={StyleSheet.absoluteFillObject}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <Text style={styles.roleEmoji}>{emoji}</Text>
          )}
          <View style={[styles.onlineDot, { backgroundColor: Colors.success }]} />
        </Pressable>

        <View style={styles.headerInfo}>
          <Text style={styles.roleName} numberOfLines={1}>{roleName}</Text>
          <Text style={styles.roleStatus}>В сети · Без ограничений</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: Spacing.sm }}>
          {wallpaperLoading && (
            <ActivityIndicator size="small" color={accent} />
          )}
          {/* Model selector button */}
          <Pressable
            onPress={() => setShowModelPicker(true)}
            style={({ pressed }) => [styles.modelBtn, pressed && { opacity: 0.7 }]}
          >
            <Text style={styles.modelBtnIcon}>{currentModelInfo.icon}</Text>
            <Text style={styles.modelBtnLabel} numberOfLines={1}>
              {currentModelInfo.label.split(' ').slice(-1)[0]}
            </Text>
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {/* Messages area with wallpaper backdrop */}
        <View style={{ flex: 1 }}>
          {wallpaperUrl ? (
            <Image
              source={{ uri: wallpaperUrl }}
              style={StyleSheet.absoluteFillObject}
              contentFit="cover"
              transition={600}
              blurRadius={18}
            />
          ) : null}

          <LinearGradient
            colors={[
              Colors.background + 'D0',
              Colors.background + 'B0',
              Colors.background + 'D0',
            ]}
            style={StyleSheet.absoluteFillObject}
          />

          {wallpaperUrl && (
            <LinearGradient
              colors={[accent + '18', 'transparent']}
              style={[StyleSheet.absoluteFillObject, { height: 120 }]}
            />
          )}

          {loadingMessages ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={Colors.primary} size="large" />
            </View>
          ) : (
            <FlatList
              ref={flatRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messageList}
              showsVerticalScrollIndicator={false}
              ListEmptyComponent={
                <View style={styles.emptyChat}>
                  {wallpaperUrl ? (
                    <View style={styles.walpaperPreviewWrap}>
                      <Image
                        source={{ uri: wallpaperUrl }}
                        style={StyleSheet.absoluteFillObject as any}
                        contentFit="cover"
                        transition={400}
                      />
                      <LinearGradient
                        colors={['transparent', Colors.background + 'CC']}
                        style={StyleSheet.absoluteFillObject}
                      />
                      <Text style={styles.walpaperPreviewEmoji}>{emoji}</Text>
                    </View>
                  ) : (
                    <Text style={styles.emptyChatEmoji}>{emoji}</Text>
                  )}
                  <Text style={styles.emptyChatText}>Начните диалог с {roleName}</Text>
                  <Text style={styles.emptyChatHint}>
                    Напишите что угодно — или попросите{'\n'}«нарисуй...» для генерации изображений
                  </Text>
                  <Text style={styles.modelHint}>Модель: {currentModelInfo.icon} {currentModelInfo.label}</Text>
                </View>
              }
              renderItem={({ item }) => (
                <MessageBubble
                  message={item}
                  roleEmoji={emoji}
                  roleAvatarUrl={roleAvatarUrl || undefined}
                  accentColor={accent}
                  onRegenerate={handleRegenerate}
                  onSaveMemory={handleSaveMemory}
                />
              )}
            />
          )}
        </View>

        {/* Input */}
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
          <View style={styles.inputWrap}>
            <TextInput
              style={styles.input}
              value={input}
              onChangeText={setInput}
              placeholder="Написать сообщение..."
              placeholderTextColor={Colors.textMuted}
              multiline
              maxLength={4000}
              returnKeyType="default"
            />
          </View>
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || sending}
            style={({ pressed }) => [styles.sendBtn, pressed && { opacity: 0.8 }]}
          >
            <LinearGradient
              colors={input.trim() && !sending ? [Colors.primary, Colors.accent] : [Colors.surfaceHigh, Colors.surfaceHigh]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.sendBtnGradient}
            >
              {sending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Ionicons name="send" size={18} color={input.trim() ? '#fff' : Colors.textMuted} />
              )}
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Model picker modal */}
      <Modal
        visible={showModelPicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowModelPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowModelPicker(false)} />
          <View style={styles.modelSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Выбор модели</Text>
            <Text style={styles.modalSub}>Модель будет применена к этому чату</Text>
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 380 }}>
              {MODELS.map((m) => {
                const isSelected = m.id === currentModel;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => handleSelectModel(m.id)}
                    style={({ pressed }) => [
                      styles.modelItem,
                      isSelected && { borderColor: accent, backgroundColor: accent + '15' },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <Text style={styles.modelItemIcon}>{m.icon}</Text>
                    <View style={styles.modelItemInfo}>
                      <Text style={[styles.modelItemLabel, isSelected && { color: accent }]}>{m.label}</Text>
                      <Text style={styles.modelItemDesc}>{m.desc}</Text>
                    </View>
                    {isSelected && (
                      <Ionicons name="checkmark-circle" size={20} color={accent} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    backgroundColor: Colors.surface,
    gap: Spacing.sm,
  },
  backBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  roleAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  roleEmoji: { fontSize: 22 },
  onlineDot: {
    position: 'absolute',
    bottom: 1,
    right: 1,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  headerInfo: { flex: 1 },
  roleName: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  roleStatus: {
    fontSize: Typography.xs,
    color: Colors.success,
    marginTop: 1,
    includeFontPadding: false,
  },
  modelBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    maxWidth: 80,
  },
  modelBtnIcon: { fontSize: 13 },
  modelBtnLabel: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    fontWeight: Typography.medium,
    includeFontPadding: false,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageList: {
    paddingTop: Spacing.md,
    paddingBottom: Spacing.md,
    flexGrow: 1,
  },
  emptyChat: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.xxl,
  },
  emptyChatEmoji: { fontSize: 72, marginBottom: Spacing.md },
  emptyChatText: {
    fontSize: Typography.lg,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    textAlign: 'center',
    includeFontPadding: false,
    marginTop: Spacing.lg,
  },
  emptyChatHint: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: Typography.sm * 1.6,
    includeFontPadding: false,
  },
  modelHint: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: Spacing.md,
    includeFontPadding: false,
  },
  walpaperPreviewWrap: {
    width: 180,
    height: 240,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'flex-end',
    ...Shadows.lg,
  },
  walpaperPreviewEmoji: {
    fontSize: 64,
    marginBottom: Spacing.md,
    zIndex: 1,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
    gap: Spacing.sm,
  },
  inputWrap: {
    flex: 1,
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.xl,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    minHeight: 44,
    maxHeight: 120,
  },
  input: {
    fontSize: Typography.md,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  sendBtn: { marginBottom: 2 },
  sendBtnGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Model picker
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modelSheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  modalTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  modalSub: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: Spacing.lg,
    includeFontPadding: false,
  },
  modelItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceElevated,
    marginBottom: Spacing.sm,
  },
  modelItemIcon: { fontSize: 22 },
  modelItemInfo: { flex: 1 },
  modelItemLabel: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  modelItemDesc: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
});
