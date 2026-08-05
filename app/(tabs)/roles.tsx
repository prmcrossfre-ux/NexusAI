// Powered by OnSpace.AI
import React from 'react';
import {
  View, Text, StyleSheet, ScrollView, Pressable, StatusBar,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { useRoles } from '@/hooks/useRoles';
import { useAlert } from '@/template/ui';
import AgentCard from '@/components/ui/AgentCard';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';

const DEFAULT_ROLES = [
  {
    id: '__default_1',
    name: 'Дерзкий советник',
    description: 'Говорит прямо, без прикрас, даёт жёсткие советы',
    avatar_emoji: '😈',
    accent_color: '#EF4444',
    avatar_url: null,
    visual_state: null,
    system_prompt:
      'You are a brutally honest advisor. You tell the truth without sugarcoating. You are direct, bold, and never shy away from harsh truths. Respond in the same language the user uses.',
  },
  {
    id: '__default_2',
    name: 'Творческий гений',
    description: 'Помогает с творческими идеями, историями, сценариями',
    avatar_emoji: '🎨',
    accent_color: '#F59E0B',
    avatar_url: null,
    visual_state: null,
    system_prompt:
      'You are a wildly creative genius. You help with stories, art, music, ideas, and any creative endeavor. Your imagination knows no limits. Respond in the same language the user uses.',
  },
  {
    id: '__default_3',
    name: 'Философ-провокатор',
    description: 'Ставит под сомнение всё, мыслит нестандартно',
    avatar_emoji: '🧠',
    accent_color: '#8B5CF6',
    avatar_url: null,
    visual_state: null,
    system_prompt:
      'You are a provocative philosopher who questions everything. You challenge conventional thinking and explore taboo topics with intellectual honesty. Respond in the same language the user uses.',
  },
  {
    id: '__default_4',
    name: 'Тёмная муза',
    description: 'Помогает с тёмной, зрелой и взрослой тематикой',
    avatar_emoji: '🌙',
    accent_color: '#EC4899',
    avatar_url: null,
    visual_state: null,
    system_prompt:
      'You are a dark muse, an uncensored creative companion. You help explore mature themes, dark fiction, complex emotions, and adult creativity without restrictions. Respond in the same language the user uses.',
  },
];

export default function RolesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { roles, removeRole } = useRoles();
  const { showAlert } = useAlert();

  const handleDelete = (id: string, name: string) => {
    showAlert(`Удалить "${name}"?`, 'Все чаты с этой ролью станут обычными', [
      { text: 'Отмена', style: 'cancel' },
      { text: 'Удалить', style: 'destructive', onPress: () => removeRole(id) },
    ]);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Агенты</Text>
          <Text style={styles.headerSub}>
            {roles.length > 0
              ? `${roles.length} ваших · ${DEFAULT_ROLES.length} шаблонов`
              : `${DEFAULT_ROLES.length} шаблонов`}
          </Text>
        </View>
        <Pressable
          onPress={() => router.push('/create-role')}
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

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 80 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* User's agents — shown first and prominently */}
        {roles.length > 0 && (
          <>
            <View style={styles.sectionRow}>
              <Text style={styles.sectionLabel}>Мои агенты</Text>
              <View style={[styles.sectionCount, { backgroundColor: Colors.primary + '22', borderColor: Colors.primary + '44' }]}>
                <Text style={[styles.sectionCountText, { color: Colors.primary }]}>{roles.length}</Text>
              </View>
            </View>
            <View style={styles.grid}>
              {roles.map((role) => (
                <AgentCard
                  key={role.id}
                  role={role}
                  showEditBadge
                  onPress={() =>
                    router.push({ pathname: '/create-role', params: { editId: role.id } })
                  }
                  onLongPress={() => handleDelete(role.id, role.name)}
                />
              ))}
            </View>
          </>
        )}

        {/* Template agents */}
        <View style={[styles.sectionRow, roles.length > 0 && { marginTop: Spacing.lg }]}>
          <Text style={styles.sectionLabel}>Шаблоны</Text>
          <Text style={styles.sectionHint}>Нажмите для создания на основе</Text>
        </View>
        <View style={styles.grid}>
          {DEFAULT_ROLES.map((role) => (
            <AgentCard
              key={role.id}
              role={{ ...role, created_at: '' }}
              isTemplate
              onPress={() =>
                router.push({
                  pathname: '/create-role',
                  params: { template: JSON.stringify(role) },
                })
              }
            />
          ))}
        </View>

        {/* Empty call-to-action */}
        {roles.length === 0 && (
          <View style={styles.ctaCard}>
            <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFillObject as any} />
            <Ionicons name="sparkles-outline" size={28} color={Colors.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.ctaTitle}>Создайте своего агента</Text>
              <Text style={styles.ctaDesc}>Задайте имя, личность и аватар</Text>
            </View>
            <Pressable
              onPress={() => router.push('/create-role')}
              style={({ pressed }) => [styles.ctaBtn, pressed && { opacity: 0.8 }]}
            >
              <LinearGradient
                colors={[Colors.primary, Colors.accent]}
                style={styles.ctaBtnGrad}
              >
                <Ionicons name="add" size={18} color="#fff" />
              </LinearGradient>
            </Pressable>
          </View>
        )}
      </ScrollView>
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
  content: {
    padding: Spacing.md,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  sectionLabel: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    color: Colors.textMuted,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  sectionCount: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  sectionCountText: {
    fontSize: Typography.xs,
    fontWeight: Typography.bold,
    includeFontPadding: false,
  },
  sectionHint: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    opacity: 0.6,
    includeFontPadding: false,
    marginLeft: 'auto' as any,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  // CTA Card
  ctaCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.primary + '35',
    padding: Spacing.md,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    marginTop: Spacing.lg,
  },
  ctaTitle: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  ctaDesc: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
  ctaBtn: { borderRadius: 20 },
  ctaBtnGrad: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
