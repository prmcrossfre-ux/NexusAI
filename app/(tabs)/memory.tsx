// Powered by OnSpace.AI
import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, StatusBar,
  TextInput, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useChats } from '@/hooks/useChats';
import { useAlert } from '@/template/ui';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { Memory } from '@/services/dbService';

export default function MemoryScreen() {
  const insets = useSafeAreaInsets();
  const { memories, memoriesError, loadMemories, saveMemory, removeMemory } = useChats();
  const { showAlert } = useAlert();
  const [input, setInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadMemories();
  }, [loadMemories]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await loadMemories();
    } finally {
      setRefreshing(false);
    }
  };

  const handleAdd = async () => {
    const text = input.trim();
    if (!text) return;
    setSaving(true);
    try {
      await saveMemory(text);
      setInput('');
    } catch (e: any) {
      showAlert('Ошибка', e?.message || 'Не удалось сохранить факт');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (mem: Memory) => {
    showAlert('Удалить факт?', `"${mem.content.slice(0, 60)}${mem.content.length > 60 ? '...' : ''}"`, [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: async () => {
          try {
            await removeMemory(mem.id);
          } catch (e: any) {
            showAlert('Ошибка', e?.message || 'Не удалось удалить факт');
          }
        },
      },
    ]);
  };

  const renderItem = ({ item }: { item: Memory }) => (
    <View style={styles.memCard}>
      <View style={styles.memIcon}>
        <Ionicons name="bookmark" size={16} color={Colors.primary} />
      </View>
      <Text style={styles.memText} numberOfLines={4}>{item.content}</Text>
      <Pressable
        onPress={() => handleDelete(item)}
        accessibilityRole="button"
        accessibilityLabel="Удалить факт из памяти"
        style={styles.memDelete}
        hitSlop={8}
      >
        <Ionicons name="close-circle" size={18} color={Colors.textMuted} />
      </Pressable>
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingTop: insets.top }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Память ИИ</Text>
          <Text style={styles.headerSub}>ИИ помнит это в каждом чате</Text>
        </View>
        <View style={[styles.countBadge, { backgroundColor: Colors.primary + '22' }]}>
          <Text style={[styles.countText, { color: Colors.primary }]}>{memories.length}</Text>
        </View>
      </View>

      <View style={styles.banner}>
        <Ionicons name="information-circle-outline" size={18} color={Colors.info} />
        <Text style={styles.bannerText}>
          Факты автоматически добавляются в системный промпт каждого чата. Можно добавить вручную или сохранить из сообщения ИИ (долгое нажатие).
        </Text>
      </View>

      {memoriesError && (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle-outline" size={16} color={Colors.error} />
          <Text style={styles.errorText}>{memoriesError}</Text>
          <Pressable onPress={handleRefresh} hitSlop={8}>
            <Text style={styles.retryText}>Повторить</Text>
          </Pressable>
        </View>
      )}

      <FlatList
        data={memories}
        keyExtractor={(item) => item.id}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <Text style={styles.emptyEmoji}>🧠</Text>
            <Text style={styles.emptyTitle}>Память пуста</Text>
            <Text style={styles.emptyDesc}>
              Добавьте факты о себе — ИИ будет учитывать{'\n'}их в каждом разговоре
            </Text>
          </View>
        }
        renderItem={renderItem}
      />

      <View style={[styles.inputBar, { paddingBottom: insets.bottom + 8 }]}>
        <View style={styles.inputWrap}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Добавить факт... (напр: «Меня зовут Иван»)"
            placeholderTextColor={Colors.textMuted}
            multiline
            maxLength={500}
            accessibilityLabel="Текст нового факта для памяти"
          />
        </View>
        <Pressable
          onPress={handleAdd}
          disabled={!input.trim() || saving}
          accessibilityRole="button"
          accessibilityLabel="Добавить факт в память"
          style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.8 }]}
        >
          <LinearGradient
            colors={input.trim() && !saving ? [Colors.primary, Colors.accent] : [Colors.surfaceHigh, Colors.surfaceHigh]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.addBtnGradient}
          >
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Ionicons name="add" size={22} color={input.trim() ? '#fff' : Colors.textMuted} />
            )}
          </LinearGradient>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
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
  countBadge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: BorderRadius.full,
    minWidth: 32,
    alignItems: 'center',
  },
  countText: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    includeFontPadding: false,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    margin: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.info + '15',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.info + '30',
  },
  bannerText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    lineHeight: Typography.sm * 1.5,
    includeFontPadding: false,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginHorizontal: Spacing.md,
    marginBottom: Spacing.sm,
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
  list: {
    padding: Spacing.md,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
  },
  memCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
    gap: Spacing.sm,
    ...Shadows.sm,
  },
  memIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.primary + '22',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    marginTop: 1,
  },
  memText: {
    flex: 1,
    fontSize: Typography.sm,
    color: Colors.textPrimary,
    lineHeight: Typography.sm * 1.5,
    includeFontPadding: false,
  },
  memDelete: {
    padding: 2,
    flexShrink: 0,
  },
  emptyState: {
    alignItems: 'center',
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
    includeFontPadding: false,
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
    maxHeight: 100,
    justifyContent: 'center',
  },
  input: {
    fontSize: Typography.md,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  addBtn: { marginBottom: 2 },
  addBtnGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
