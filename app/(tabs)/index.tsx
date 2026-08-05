// Powered by OnSpace.AI
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, StatusBar,
  Modal, ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Image } from 'expo-image';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useChats } from '@/hooks/useChats';
import { useRoles } from '@/hooks/useRoles';
import { useAlert } from '@/template/ui';
import ChatListItem from '@/components/ui/ChatListItem';
import AgentCard, { CARD_W } from '@/components/ui/AgentCard';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import {
  PROVIDERS, ALL_MODELS, getModelInfo, getProviderForModel,
  DEFAULT_MODEL_ID, ASYNC_STORAGE_MODEL_KEY,
} from '@/constants/models';
import { Chat } from '@/services/dbService';

export default function ChatsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { chats, loadingChats, refreshChats, startNewChat, removeChat, openChat } = useChats();
  const { roles } = useRoles();
  const { showAlert } = useAlert();

  const [showRolePicker, setShowRolePicker] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [defaultModel, setDefaultModel] = useState(DEFAULT_MODEL_ID);
  const [activeProvider, setActiveProvider] = useState('google');

  useEffect(() => {
    refreshChats();
    AsyncStorage.getItem(ASYNC_STORAGE_MODEL_KEY).then((val) => {
      if (val) setDefaultModel(val);
    });
  }, []);

  const handleSelectDefaultModel = useCallback(async (modelId: string) => {
    setDefaultModel(modelId);
    await AsyncStorage.setItem(ASYNC_STORAGE_MODEL_KEY, modelId);
  }, []);

  const handleNewChat = () => setShowRolePicker(true);

  const handleSelectRole = async (roleId?: string) => {
    setShowRolePicker(false);
    try {
      const chat = await startNewChat(roleId);
      router.push(`/chat/${chat.id}`);
    } catch (e: any) {
      showAlert('Ошибка', e.message || 'Не удалось создать чат');
    }
  };

  const handleOpenChat = async (chat: Chat) => {
    await openChat(chat);
    router.push(`/chat/${chat.id}`);
  };

  const handleDeleteChat = (id: string) => {
    showAlert('Удалить чат?', 'Это действие нельзя отменить', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: () => removeChat(id) },
    ]);
  };

  const currentModelInfo = getModelInfo(defaultModel);
  const currentProvider = getProviderForModel(defaultModel);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Nexus AI</Text>
          <Text style={styles.headerSub}>Без цензуры · Без ограничений</Text>
        </View>
        <View style={styles.headerActions}>
          {/* Settings button */}
          <Pressable
            onPress={() => setShowSettings(true)}
            style={({ pressed }) => [styles.iconBtn, pressed && { opacity: 0.7 }]}
            hitSlop={8}
          >
            <Ionicons name="settings-outline" size={22} color={Colors.textSecondary} />
          </Pressable>
          {/* New chat button */}
          <Pressable
            onPress={handleNewChat}
            style={({ pressed }) => [styles.newBtn, pressed && { opacity: 0.8 }]}
          >
            <LinearGradient
              colors={[Colors.primary, Colors.accent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.newBtnGradient}
            >
              <Ionicons name="add" size={24} color="#fff" />
            </LinearGradient>
          </Pressable>
        </View>
      </View>

      {/* Chat list */}
      {chats.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>🌌</Text>
          <Text style={styles.emptyTitle}>Начните диалог</Text>
          <Text style={styles.emptyDesc}>
            Создайте нового собеседника с уникальной ролью{'\n'}и начните общение без ограничений
          </Text>
          <Pressable
            onPress={handleNewChat}
            style={({ pressed }) => [styles.emptyBtn, pressed && { opacity: 0.8 }]}
          >
            <LinearGradient
              colors={[Colors.primary, Colors.accent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.emptyBtnGradient}
            >
              <Text style={styles.emptyBtnText}>Новый чат</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <ChatListItem
              chat={item}
              onPress={() => handleOpenChat(item)}
              onDelete={() => handleDeleteChat(item.id)}
            />
          )}
        />
      )}

      {/* ── ROLE PICKER MODAL ── */}
      <Modal
        visible={showRolePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRolePicker(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowRolePicker(false)} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + Spacing.lg }]}>
            <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFillObject as any} />
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Выберите агента</Text>
            <Text style={styles.sheetSub}>Кто будет вашим собеседником?</Text>

            {/* Default AI */}
            <Pressable
              onPress={() => handleSelectRole(undefined)}
              style={({ pressed }) => [styles.defaultRoleRow, pressed && { opacity: 0.8 }]}
            >
              <LinearGradient
                colors={[Colors.primary + '33', Colors.accent + '22']}
                style={styles.defaultRoleGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              />
              <View style={styles.defaultRoleEmojiBg}>
                <Text style={styles.defaultRoleEmoji}>🤖</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.defaultRoleName}>Стандартный ИИ</Text>
                <Text style={styles.defaultRoleDesc}>Умный помощник без ограничений</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={Colors.primary} />
            </Pressable>

            {/* Roles grid */}
            {roles.length > 0 && (
              <>
                <Text style={styles.pickerSectionLabel}>Ваши агенты</Text>
                <ScrollView
                  horizontal={false}
                  showsVerticalScrollIndicator={false}
                  style={{ maxHeight: 300 }}
                >
                  <View style={styles.pickerGrid}>
                    {roles.map((role) => (
                      <AgentCard
                        key={role.id}
                        role={role}
                        onPress={() => handleSelectRole(role.id)}
                      />
                    ))}
                  </View>
                </ScrollView>
              </>
            )}

            <Pressable
              onPress={() => { setShowRolePicker(false); router.push('/create-role'); }}
              style={styles.createRoleLink}
            >
              <Ionicons name="add-circle-outline" size={18} color={Colors.primary} />
              <Text style={styles.createRoleLinkText}>Создать нового агента</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* ── SETTINGS MODAL ── */}
      <Modal
        visible={showSettings}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSettings(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowSettings(false)} />
          <View style={[styles.sheet, styles.settingsSheet, { paddingBottom: insets.bottom + Spacing.lg }]}>
            <BlurView intensity={85} tint="dark" style={StyleSheet.absoluteFillObject as any} />
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Настройки AI</Text>
            <Text style={styles.sheetSub}>Провайдер и модель по умолчанию</Text>

            {/* Current selection info */}
            <View style={[styles.currentModelCard, { borderColor: currentProvider?.color + '55' }]}>
              <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFillObject as any} />
              <View style={[styles.providerDot, { backgroundColor: currentProvider?.color }]}>
                <Text style={{ fontSize: 14 }}>{currentProvider?.icon}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.currentModelLabel}>Активная модель</Text>
                <Text style={styles.currentModelName}>{currentModelInfo?.label ?? defaultModel}</Text>
                <Text style={styles.currentModelProvider}>{currentProvider?.name}</Text>
              </View>
              <View style={[styles.activeTag, { backgroundColor: Colors.success + '22', borderColor: Colors.success + '50' }]}>
                <View style={[styles.activeDot, { backgroundColor: Colors.success }]} />
                <Text style={[styles.activeTagText, { color: Colors.success }]}>Активна</Text>
              </View>
            </View>

            {/* Provider filter pills */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.providerScroll}
              contentContainerStyle={styles.providerScrollContent}
            >
              {PROVIDERS.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => setActiveProvider(p.id)}
                  style={[
                    styles.providerPill,
                    activeProvider === p.id && { backgroundColor: p.color + '30', borderColor: p.color + '80' },
                  ]}
                >
                  <Text style={styles.providerPillIcon}>{p.icon}</Text>
                  <Text style={[
                    styles.providerPillLabel,
                    activeProvider === p.id && { color: p.color },
                  ]}>
                    {p.shortName}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>

            {/* Model list for active provider */}
            <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 300 }}>
              {(PROVIDERS.find((p) => p.id === activeProvider)?.models ?? []).map((model) => {
                const selected = defaultModel === model.id;
                const provider = PROVIDERS.find((p) => p.id === activeProvider);
                return (
                  <Pressable
                    key={model.id}
                    onPress={() => handleSelectDefaultModel(model.id)}
                    style={({ pressed }) => [
                      styles.modelRow,
                      selected && { borderColor: provider?.color + '80', backgroundColor: provider?.color + '18' },
                      pressed && { opacity: 0.8 },
                    ]}
                  >
                    <View style={[styles.modelIcon, selected && { backgroundColor: provider?.color + '22' }]}>
                      <Text style={{ fontSize: 22 }}>{model.icon}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modelName, selected && { color: provider?.color }]}>
                        {model.label}
                      </Text>
                      <Text style={styles.modelDesc}>{model.desc}</Text>
                      {model.tags && (
                        <View style={styles.tagRow}>
                          {model.tags.map((tag) => (
                            <View key={tag} style={[styles.tag, { backgroundColor: (provider?.color ?? Colors.primary) + '20' }]}>
                              <Text style={[styles.tagText, { color: provider?.color ?? Colors.primary }]}>{tag}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </View>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={22} color={provider?.color ?? Colors.primary} />
                    ) : (
                      <Ionicons name="radio-button-off" size={22} color={Colors.textMuted} />
                    )}
                  </Pressable>
                );
              })}
            </ScrollView>

            <Text style={styles.settingsNote}>
              Модель применяется при создании новых чатов.{'\n'}В каждом чате модель можно сменить отдельно.
            </Text>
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
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  headerTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    includeFontPadding: false,
    letterSpacing: 0.5,
  },
  headerSub: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  iconBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  newBtn: { borderRadius: 22 },
  newBtnGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  emptyEmoji: { fontSize: 64, marginBottom: Spacing.lg },
  emptyTitle: {
    fontSize: Typography.xxl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    includeFontPadding: false,
  },
  emptyDesc: {
    fontSize: Typography.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: Typography.md * 1.6,
    marginBottom: Spacing.xl,
    includeFontPadding: false,
  },
  emptyBtn: { borderRadius: BorderRadius.full },
  emptyBtnGradient: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  emptyBtnText: {
    color: '#fff',
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    includeFontPadding: false,
  },

  // Bottom sheets shared
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  sheet: {
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    overflow: 'hidden',
    backgroundColor: 'rgba(13,13,26,0.5)',
  },
  settingsSheet: {},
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

  // Role picker
  defaultRoleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.primary + '40',
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  defaultRoleGradient: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BorderRadius.lg,
  },
  defaultRoleEmojiBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primary + '22',
  },
  defaultRoleEmoji: { fontSize: 24 },
  defaultRoleName: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: '#fff',
    includeFontPadding: false,
  },
  defaultRoleDesc: {
    fontSize: Typography.sm,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 2,
    includeFontPadding: false,
  },
  pickerSectionLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: 'rgba(255,255,255,0.4)',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
    marginTop: Spacing.xs,
    includeFontPadding: false,
  },
  pickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  createRoleLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    marginTop: Spacing.md,
    paddingVertical: Spacing.sm,
  },
  createRoleLinkText: {
    fontSize: Typography.sm,
    color: Colors.primary,
    fontWeight: Typography.medium,
    includeFontPadding: false,
  },

  // Settings modal
  currentModelCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1.5,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    overflow: 'hidden',
    backgroundColor: 'rgba(255,255,255,0.04)',
  },
  providerDot: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.9,
  },
  currentModelLabel: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.4)',
    includeFontPadding: false,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  currentModelName: {
    fontSize: Typography.md,
    fontWeight: Typography.bold,
    color: '#fff',
    includeFontPadding: false,
    marginTop: 2,
  },
  currentModelProvider: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.45)',
    includeFontPadding: false,
    marginTop: 1,
  },
  activeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  activeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  activeTagText: {
    fontSize: 10,
    fontWeight: Typography.bold,
    includeFontPadding: false,
  },
  providerScroll: { marginBottom: Spacing.md },
  providerScrollContent: {
    gap: Spacing.sm,
    paddingRight: Spacing.sm,
  },
  providerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  providerPillIcon: { fontSize: 15 },
  providerPillLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.medium,
    color: 'rgba(255,255,255,0.6)',
    includeFontPadding: false,
  },
  modelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
    backgroundColor: 'rgba(255,255,255,0.03)',
    marginBottom: 8,
  },
  modelIcon: {
    width: 46,
    height: 46,
    borderRadius: BorderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  modelName: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: '#fff',
    includeFontPadding: false,
  },
  modelDesc: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.4)',
    marginTop: 2,
    includeFontPadding: false,
  },
  tagRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 5,
  },
  tag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  tagText: {
    fontSize: 10,
    fontWeight: Typography.semiBold,
    includeFontPadding: false,
  },
  settingsNote: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.3)',
    textAlign: 'center',
    lineHeight: Typography.xs * 1.6,
    marginTop: Spacing.md,
    includeFontPadding: false,
  },
});
