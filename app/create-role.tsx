// Powered by OnSpace.AI
import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, Pressable, ScrollView,
  KeyboardAvoidingView, Platform, StatusBar, ActivityIndicator,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRoles } from '@/hooks/useRoles';
import { useChats } from '@/hooks/useChats';
import { useAlert } from '@/template/ui';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { uploadAvatar, deleteAvatarByUrl, MAX_AVATAR_SIZE_BYTES } from '@/services/storageService';
import { optimizeAgentPrompt } from '@/services/aiService';

const EMOJI_PRESETS = ['🤖', '😈', '🧠', '🎨', '👻', '🦊', '🐉', '🌙', '⚡', '🔥', '💀', '🎭', '👁️', '🌌', '🧬'];
const COLOR_PRESETS = ['#8B5CF6', '#EC4899', '#EF4444', '#F59E0B', '#10B981', '#3B82F6', '#06B6D4', '#A78BFA'];

export default function CreateRoleScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ template?: string; editId?: string }>();
  const { roles, addRole, editRole } = useRoles();
  const { updateRoleInChats } = useChats();
  const { showAlert } = useAlert();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [emoji, setEmoji] = useState('🤖');
  const [color, setColor] = useState(Colors.primary);
  const [saving, setSaving] = useState(false);
  const [optimizing, setOptimizing] = useState(false);

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [localImageUri, setLocalImageUri] = useState<string | null>(null);
  const [localImageBase64, setLocalImageBase64] = useState<string | null>(null);
  const [localImageMime, setLocalImageMime] = useState<string>('image/jpeg');

  const initializedRef = useRef(false);
  const editingRole = params.editId ? roles.find((r) => r.id === params.editId) : null;
  const isEditing = !!editingRole;
  const displayImageUri = localImageUri || avatarUrl;

  // Populate form once data is available (handles async roles loading on deep-link/web refresh)
  useEffect(() => {
    if (initializedRef.current) return;

    if (params.editId) {
      if (editingRole) {
        setName(editingRole.name);
        setDescription(editingRole.description || '');
        setSystemPrompt(editingRole.system_prompt);
        setEmoji(editingRole.avatar_emoji);
        setColor(editingRole.accent_color);
        setAvatarUrl(editingRole.avatar_url || null);
        initializedRef.current = true;
      }
      return;
    }

    if (params.template) {
      try {
        const tpl = JSON.parse(params.template);
        setName(tpl.name || '');
        setDescription(tpl.description || '');
        setSystemPrompt(tpl.system_prompt || '');
        setEmoji(tpl.avatar_emoji || '🤖');
        setColor(tpl.accent_color || Colors.primary);
      } catch {
        // ignore malformed template JSON
      }
    }
    initializedRef.current = true;
  }, [params.editId, params.template, editingRole]);

  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        showAlert('Нет доступа к галерее', 'Разрешите доступ к фотографиям в настройках приложения');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        if (!asset.base64) {
          showAlert('Ошибка', 'Не удалось прочитать выбранное изображение. Попробуйте другой файл.');
          return;
        }
        const approxBytes = asset.base64.length * 0.75;
        if (approxBytes > MAX_AVATAR_SIZE_BYTES) {
          showAlert('Файл слишком большой', 'Максимальный размер аватара: 5 МБ');
          return;
        }
        setLocalImageUri(asset.uri);
        setLocalImageBase64(asset.base64);
        setLocalImageMime(asset.mimeType ?? 'image/jpeg');
      }
    } catch {
      showAlert('Ошибка', 'Не удалось открыть галерею');
    }
  };

  const handleRemoveAvatar = () => {
    setLocalImageUri(null);
    setLocalImageBase64(null);
    setAvatarUrl(null);
  };

  const handleOptimizePrompt = async () => {
    if (!systemPrompt.trim()) {
      showAlert('Введите промпт', 'Сначала напишите базовый системный промпт для оптимизации');
      return;
    }
    const agentName = name.trim() || 'AI Agent';
    setOptimizing(true);
    try {
      const optimized = await optimizeAgentPrompt(systemPrompt, agentName);
      setSystemPrompt(optimized);
    } catch {
      showAlert('Ошибка', 'Не удалось оптимизировать промпт');
    } finally {
      setOptimizing(false);
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      showAlert('Укажите имя роли');
      return;
    }
    if (!systemPrompt.trim()) {
      showAlert('Укажите системный промпт');
      return;
    }
    setSaving(true);
    try {
      const previousAvatarUrl = editingRole?.avatar_url ?? null;
      let finalAvatarUrl: string | null = avatarUrl;

      if (localImageBase64) {
        const uploadResult = await uploadAvatar(localImageBase64, localImageMime);
        if (uploadResult.error) {
          showAlert('Ошибка загрузки аватара', uploadResult.error);
          return;
        }
        finalAvatarUrl = uploadResult.url;
      }

      const roleData = {
        name: name.trim(),
        description: description.trim(),
        system_prompt: systemPrompt.trim(),
        avatar_emoji: emoji,
        accent_color: color,
        avatar_url: finalAvatarUrl,
        // Reset visual_state when avatar changes so it gets re-analyzed
        visual_state: localImageBase64 || finalAvatarUrl !== previousAvatarUrl
          ? null
          : (editingRole?.visual_state ?? null),
      };

      if (isEditing && editingRole) {
        const saved = await editRole(editingRole.id, roleData);
        updateRoleInChats(saved);
        if (finalAvatarUrl) {
          await AsyncStorage.setItem(`wallpaper_${editingRole.id}`, finalAvatarUrl);
        } else {
          await AsyncStorage.removeItem(`wallpaper_${editingRole.id}`);
        }
        // Clean up replaced/removed avatar from storage (best-effort)
        if (previousAvatarUrl && previousAvatarUrl !== finalAvatarUrl) {
          deleteAvatarByUrl(previousAvatarUrl).catch(() => {});
        }
      } else {
        const created = await addRole(roleData);
        if (finalAvatarUrl) {
          await AsyncStorage.setItem(`wallpaper_${created.id}`, finalAvatarUrl);
        }
      }
      router.back();
    } catch (e: any) {
      showAlert('Ошибка', e?.message || 'Не удалось сохранить роль');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Закрыть"
          style={styles.closeBtn}
        >
          <Ionicons name="close" size={24} color={Colors.textSecondary} />
        </Pressable>
        <Text style={styles.headerTitle}>{isEditing ? 'Редактировать роль' : 'Новая роль'}</Text>
        <Pressable
          onPress={handleSave}
          disabled={saving || optimizing}
          accessibilityRole="button"
          accessibilityLabel="Сохранить роль"
          style={({ pressed }) => [styles.saveBtn, pressed && { opacity: 0.8 }]}
        >
          <LinearGradient
            colors={[Colors.primary, Colors.accent]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.saveBtnGradient}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.saveBtnText}>Сохранить</Text>
            )}
          </LinearGradient>
        </Pressable>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.preview}>
            <Pressable
              onPress={handlePickImage}
              accessibilityRole="button"
              accessibilityLabel="Выбрать изображение аватара"
              style={({ pressed }) => [styles.avatarPickerWrap, pressed && { opacity: 0.85 }]}
            >
              {displayImageUri ? (
                <Image
                  source={{ uri: displayImageUri }}
                  style={styles.avatarImage}
                  contentFit="cover"
                  transition={200}
                />
              ) : (
                <View style={[styles.avatarPlaceholder, { backgroundColor: color + '22' }]}>
                  <Text style={styles.previewEmoji}>{emoji}</Text>
                </View>
              )}
              <View style={[styles.cameraBadge, { backgroundColor: color }]}>
                <Ionicons name="camera" size={13} color="#fff" />
              </View>
            </Pressable>

            <Text style={[styles.previewName, { color }]}>{name || 'Имя персонажа'}</Text>

            {displayImageUri ? (
              <Pressable
                onPress={handleRemoveAvatar}
                accessibilityRole="button"
                accessibilityLabel="Удалить фото аватара"
                style={styles.removeAvatarBtn}
              >
                <Ionicons name="trash-outline" size={13} color={Colors.error} />
                <Text style={styles.removeAvatarText}>Удалить фото</Text>
              </Pressable>
            ) : (
              <Text style={styles.uploadHint}>Нажмите на аватар для загрузки фото · Макс 5 МБ</Text>
            )}
          </View>

          <Text style={styles.label}>Эмодзи</Text>
          <View style={styles.emojiGrid}>
            {EMOJI_PRESETS.map((e) => (
              <Pressable
                key={e}
                onPress={() => setEmoji(e)}
                accessibilityRole="button"
                accessibilityLabel={`Выбрать эмодзи ${e}`}
                style={[styles.emojiBtn, emoji === e && { borderColor: color, backgroundColor: color + '22' }]}
              >
                <Text style={styles.emojiOption}>{e}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Цвет акцента</Text>
          <View style={styles.colorRow}>
            {COLOR_PRESETS.map((c) => (
              <Pressable
                key={c}
                onPress={() => setColor(c)}
                accessibilityRole="button"
                accessibilityLabel={`Выбрать цвет ${c}`}
                style={[styles.colorDot, { backgroundColor: c }, color === c && styles.colorDotSelected]}
              />
            ))}
          </View>

          <Text style={styles.label}>Имя роли *</Text>
          <TextInput
            style={styles.textInput}
            value={name}
            onChangeText={setName}
            placeholder="Например: Тёмный советник"
            placeholderTextColor={Colors.textMuted}
            maxLength={50}
          />

          <Text style={styles.label}>Краткое описание</Text>
          <TextInput
            style={styles.textInput}
            value={description}
            onChangeText={setDescription}
            placeholder="Кто это и что умеет"
            placeholderTextColor={Colors.textMuted}
            maxLength={200}
          />

          <View style={styles.promptHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Системный промпт *</Text>
              <Text style={styles.hint}>
                Опишите характер, поведение и стиль общения персонажа.
              </Text>
            </View>
            <Pressable
              onPress={handleOptimizePrompt}
              disabled={optimizing || !systemPrompt.trim()}
              accessibilityRole="button"
              accessibilityLabel="Оптимизировать системный промпт с помощью ИИ"
              style={({ pressed }) => [
                styles.optimizeBtn,
                { borderColor: color + '80', backgroundColor: color + '18' },
                (pressed || optimizing) && { opacity: 0.7 },
                !systemPrompt.trim() && { opacity: 0.35 },
              ]}
            >
              {optimizing ? (
                <ActivityIndicator size="small" color={color} />
              ) : (
                <>
                  <Ionicons name="sparkles-outline" size={14} color={color} />
                  <Text style={[styles.optimizeBtnText, { color }]}>ИИ оптимизация</Text>
                </>
              )}
            </Pressable>
          </View>
          <TextInput
            style={[styles.textInput, styles.promptInput]}
            value={systemPrompt}
            onChangeText={setSystemPrompt}
            placeholder="You are a... Describe the AI persona in detail. Respond in the user's language."
            placeholderTextColor={Colors.textMuted}
            multiline
            textAlignVertical="top"
          />
          <Text style={styles.charCount}>{systemPrompt.length} символов</Text>
        </ScrollView>
      </KeyboardAvoidingView>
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  closeBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  saveBtn: { borderRadius: BorderRadius.full },
  saveBtnGradient: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
    height: 36,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    includeFontPadding: false,
  },
  content: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  preview: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  avatarPickerWrap: {
    width: 88,
    height: 88,
    borderRadius: 44,
    position: 'relative',
    ...Shadows.md,
  },
  avatarImage: {
    width: 88,
    height: 88,
    borderRadius: 44,
  },
  avatarPlaceholder: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.border,
    borderStyle: 'dashed',
  },
  cameraBadge: {
    position: 'absolute',
    bottom: 2,
    right: 2,
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: Colors.background,
  },
  previewEmoji: { fontSize: 38 },
  previewName: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    includeFontPadding: false,
    marginTop: Spacing.xs,
  },
  uploadHint: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textAlign: 'center',
    includeFontPadding: false,
  },
  removeAvatarBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: Spacing.sm,
  },
  removeAvatarText: {
    fontSize: Typography.xs,
    color: Colors.error,
    includeFontPadding: false,
  },
  label: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
    marginTop: Spacing.md,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    includeFontPadding: false,
  },
  emojiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  emojiBtn: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  emojiOption: { fontSize: 24 },
  colorRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  colorDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 3,
    borderColor: 'transparent',
  },
  colorDotSelected: {
    borderColor: '#fff',
    transform: [{ scale: 1.2 }],
  },
  textInput: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    fontSize: Typography.md,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  promptHeader: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  optimizeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 7,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    flexShrink: 0,
    marginBottom: Spacing.sm,
    minHeight: 34,
  },
  optimizeBtnText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    includeFontPadding: false,
  },
  promptInput: {
    minHeight: 160,
    paddingTop: Spacing.md,
  },
  hint: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
    lineHeight: Typography.xs * 1.5,
    includeFontPadding: false,
  },
  charCount: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    textAlign: 'right',
    marginTop: 4,
    includeFontPadding: false,
  },
});
