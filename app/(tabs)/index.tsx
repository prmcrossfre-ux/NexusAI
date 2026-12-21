// Powered by OnSpace.AI
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, StatusBar,
  ActivityIndicator, Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useChats } from '@/hooks/useChats';
import { useRoles } from '@/hooks/useRoles';
import { useAlert } from '@/template/ui';
import ChatListItem from '@/components/ui/ChatListItem';
import RoleCard from '@/components/ui/RoleCard';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { Chat } from '@/services/dbService';

export default function ChatsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    chats, loadingChats, chatsError, refreshChats,
    startNewChat, removeChat, openChat,
  } = useChats();
  const { roles } = useRoles();
  const { showAlert } = useAlert();

  const [showRolePicker, setShowRolePicker] = useState(false);

  useEffect(() => {
    refreshChats();
  }, [refreshChats]);

  const handleNewChat = () => {
    setShowRolePicker(true);
  };

  const handleSelectRole = async (roleId?: string) => {
    setShowRolePicker(false);
    try {
      const chat = await startNewChat(roleId);
      router.push(`/chat/${chat.id}` as const);
    } catch (e: any) {
      showAlert('Ошибка', e?.message || 'Не удалось создать чат');
    }
  };

  const handleOpenChat = async (chat: Chat) => {
    openChat(chat);
    router.push(`/chat/${chat.id}` as const);
  };

  const handleDeleteChat = (id: string) => {
    showAlert('Удалить чат?', 'Это действие нельзя отменить', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeChat(id);
          } catch (e: any) {
            showAlert('Ошибка', e?.message || 'Не удалось удалить чат');
          }
        },
      },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Nexus AI</Text>
          <Text style={styles.headerSub}>Персональные ролевые ИИ-чаты</Text>
        </View>
        <Pressable
          onPress={handleNewChat}
          accessibilityRole="button"
          accessibilityLabel="Создать новый чат"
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

      {chatsError && chats.length === 0 && !loadingChats ? (
        <View style={styles.emptyState}>
          <Ionicons name="cloud-offline-outline" size={56} color={Colors.error} style={{ marginBottom: Spacing.md }} />
          <Text style={styles.emptyTitle}>Не удалось загрузить чаты</Text>
          <Text style={styles.emptyDesc}>{chatsError}</Text>
          <Pressable
            onPress={refreshChats}
            accessibilityRole="button"
            accessibilityLabel="Повторить загрузку чатов"
            style={({ pressed }) => [styles.emptyBtn, pressed && { opacity: 0.8 }]}
          >
            <LinearGradient
              colors={[Colors.primary, Colors.accent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.emptyBtnGradient}
            >
              <Text style={styles.emptyBtnText}>Повторить</Text>
            </LinearGradient>
          </Pressable>
        </View>
      ) : loadingChats && chats.length === 0 ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.loadingText}>Загрузка чатов...</Text>
        </View>
      ) : (
        <FlatList
          data={chats}
          keyExtractor={(item) => item.id}
          refreshing={loadingChats}
          onRefresh={refreshChats}
          contentContainerStyle={[styles.listContent, chats.length === 0 && styles.emptyListContent]}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🌌</Text>
              <Text style={styles.emptyTitle}>Начните диалог</Text>
              <Text style={styles.emptyDesc}>
                Создайте нового собеседника с уникальной ролью{'\n'}и начните общение
              </Text>
              <Pressable
                onPress={handleNewChat}
                accessibilityRole="button"
                accessibilityLabel="Начать новый чат"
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
          }
          renderItem={({ item }) => (
            <ChatListItem
              chat={item}
              onPress={() => handleOpenChat(item)}
              onDelete={() => handleDeleteChat(item.id)}
            />
          )}
        />
      )}

      <Modal
        visible={showRolePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRolePicker(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setShowRolePicker(false)} />
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <Text style={styles.modalTitle}>Выберите роль</Text>
            <Text style={styles.modalSub}>Кто будет вашим собеседником?</Text>

            <Pressable
              onPress={() => handleSelectRole(undefined)}
              accessibilityRole="button"
              accessibilityLabel="Выбрать стандартного ИИ"
              style={({ pressed }) => [styles.defaultRoleBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.defaultRoleEmoji}>🤖</Text>
              <View style={{ flex: 1 }}>
                <Text style={styles.defaultRoleName}>Стандартный ИИ</Text>
                <Text style={styles.defaultRoleDesc}>Умный помощник и собеседник</Text>
              </View>
            </Pressable>

            {roles.length > 0 && (
              <>
                <Text style={styles.sectionLabel}>Ваши роли</Text>
                <FlatList
                  data={roles}
                  keyExtractor={(r) => r.id}
                  style={{ maxHeight: 320 }}
                  showsVerticalScrollIndicator={false}
                  renderItem={({ item }) => (
                    <RoleCard role={item} onPress={() => handleSelectRole(item.id)} />
                  )}
                />
              </>
            )}

            <Pressable
              onPress={() => {
                setShowRolePicker(false);
                router.push('/create-role');
              }}
              accessibilityRole="button"
              accessibilityLabel="Создать новую роль"
              style={styles.createRoleLink}
            >
              <Ionicons name="add-circle-outline" size={18} color={Colors.primary} />
              <Text style={styles.createRoleLinkText}>Создать новую роль</Text>
            </Pressable>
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
  newBtn: { borderRadius: 22 },
  newBtnGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    ...Shadows.md,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
  },
  loadingText: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
    includeFontPadding: false,
  },
  listContent: {
    padding: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  emptyListContent: {
    flexGrow: 1,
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
    textAlign: 'center',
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
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  modalSheet: {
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
  defaultRoleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.lg,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.md,
  },
  defaultRoleEmoji: { fontSize: 28 },
  defaultRoleName: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  defaultRoleDesc: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  sectionLabel: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
    letterSpacing: 1,
    textTransform: 'uppercase',
    includeFontPadding: false,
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
});
