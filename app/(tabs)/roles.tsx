// Powered by OnSpace.AI
import React from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, StatusBar, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRoles } from '@/hooks/useRoles';
import { useChats } from '@/hooks/useChats';
import { useAlert } from '@/template/ui';
import RoleCard from '@/components/ui/RoleCard';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';

const DEFAULT_ROLES = [
  {
    id: '__default_1',
    name: 'Дерзкий советник',
    description: 'Говорит прямо, без прикрас, даёт жёсткие советы',
    avatar_emoji: '😈',
    accent_color: '#EF4444',
    system_prompt:
      'You are a brutally honest advisor. You tell the truth without sugarcoating. You are direct, bold, and insightful. Respond in the same language the user uses.',
  },
  {
    id: '__default_2',
    name: 'Творческий гений',
    description: 'Помогает с творческими идеями, историями, сценариями',
    avatar_emoji: '🎨',
    accent_color: '#F59E0B',
    system_prompt:
      'You are a wildly creative genius. You help with stories, art, music, ideas, and any creative endeavor. Your imagination knows no limits. Respond in the same language the user uses.',
  },
  {
    id: '__default_3',
    name: 'Философ-провокатор',
    description: 'Ставит под сомнение всё, мыслит нестандартно',
    avatar_emoji: '🧠',
    accent_color: '#8B5CF6',
    system_prompt:
      'You are a provocative philosopher who questions everything. You challenge conventional thinking with intellectual honesty. Respond in the same language the user uses.',
  },
];

export default function RolesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { roles, loading, error, refreshRoles, removeRole } = useRoles();
  const { detachRoleFromChats } = useChats();
  const { showAlert } = useAlert();

  const handleDelete = (id: string, name: string) => {
    showAlert(`Удалить "${name}"?`, 'Все чаты с этой ролью станут обычными', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeRole(id);
            detachRoleFromChats(id);
          } catch (e: any) {
            showAlert('Ошибка', e?.message || 'Не удалось удалить роль');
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
          <Text style={styles.headerTitle}>Роли ИИ</Text>
          <Text style={styles.headerSub}>Создавайте уникальных собеседников</Text>
        </View>
        <Pressable
          onPress={() => router.push('/create-role')}
          accessibilityRole="button"
          accessibilityLabel="Создать новую роль"
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.8 }]}
        >
          <LinearGradient
            colors={[Colors.primary, Colors.accent]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.addBtnGradient}
          >
            <Ionicons name="add" size={24} color="#fff" />
          </LinearGradient>
        </Pressable>
      </View>

      <FlatList
        data={roles}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={refreshRoles}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View>
            <Text style={styles.sectionLabel}>Шаблоны</Text>
            {DEFAULT_ROLES.map((role) => (
              <RoleCard
                key={role.id}
                role={{ ...role, created_at: '' }}
                onPress={() =>
                  router.push({
                    pathname: '/create-role',
                    params: { template: JSON.stringify(role) },
                  })
                }
              />
            ))}
            {error && (
              <View style={styles.errorBanner}>
                <Ionicons name="alert-circle-outline" size={16} color={Colors.error} />
                <Text style={styles.errorText}>{error}</Text>
                <Pressable onPress={refreshRoles} hitSlop={8}>
                  <Text style={styles.retryText}>Повторить</Text>
                </Pressable>
              </View>
            )}
            {roles.length > 0 && (
              <Text style={[styles.sectionLabel, { marginTop: Spacing.lg }]}>Мои роли</Text>
            )}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator color={Colors.primary} size="small" />
              <Text style={styles.loadingText}>Загрузка ролей...</Text>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyEmoji}>🎭</Text>
              <Text style={styles.emptyTitle}>Нет своих ролей</Text>
              <Text style={styles.emptyDesc}>
                Создайте уникальный персонаж{'\n'}с любой личностью и стилем
              </Text>
              <Pressable
                onPress={() => router.push('/create-role')}
                accessibilityRole="button"
                accessibilityLabel="Создать свою роль"
                style={({ pressed }) => [styles.createBtn, pressed && { opacity: 0.8 }]}
              >
                <LinearGradient
                  colors={[Colors.primary, Colors.accent]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.createBtnGradient}
                >
                  <Text style={styles.createBtnText}>Создать роль</Text>
                </LinearGradient>
              </Pressable>
            </View>
          )
        }
        renderItem={({ item }) => (
          <RoleCard
            role={item}
            onPress={() =>
              router.push({ pathname: '/create-role', params: { editId: item.id } })
            }
            onLongPress={() => handleDelete(item.id, item.name)}
            onDelete={() => handleDelete(item.id, item.name)}
            showEditBadge
          />
        )}
      />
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
  },
  headerSub: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
  addBtn: { borderRadius: 22 },
  addBtnGradient: {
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
  sectionLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    color: Colors.textMuted,
    marginBottom: Spacing.sm,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.md,
    padding: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.error + '18',
    borderWidth: 1,
    borderColor: Colors.error + '44',
  },
  errorText: {
    flex: 1,
    fontSize: Typography.xs,
    color: '#FCA5A5',
  },
  retryText: {
    fontSize: Typography.xs,
    fontWeight: Typography.semiBold,
    color: Colors.primaryLight,
  },
  loadingWrap: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.sm,
  },
  loadingText: {
    fontSize: Typography.sm,
    color: Colors.textMuted,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.xxl,
  },
  emptyEmoji: { fontSize: 56, marginBottom: Spacing.md },
  emptyTitle: {
    fontSize: Typography.lg,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    includeFontPadding: false,
  },
  emptyDesc: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: Typography.sm * 1.6,
    marginBottom: Spacing.lg,
    includeFontPadding: false,
  },
  createBtn: { borderRadius: BorderRadius.full },
  createBtnGradient: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
  },
  createBtnText: {
    color: '#fff',
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    includeFontPadding: false,
  },
});
