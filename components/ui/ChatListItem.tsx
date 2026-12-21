// Powered by OnSpace.AI
import React, { memo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/theme';
import { Chat } from '@/services/dbService';

interface Props {
  chat: Chat;
  onPress: () => void;
  onDelete: () => void;
  isActive?: boolean;
}

function ChatListItem({ chat, onPress, onDelete, isActive }: Props) {
  const accent = chat.role?.accent_color || Colors.primary;
  const emoji = chat.role?.avatar_emoji || '💬';
  const avatarUrl = chat.role?.avatar_url;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Открыть чат ${chat.title}`}
      style={({ pressed }) => [
        styles.item,
        isActive && [styles.itemActive, { borderColor: accent + '60' }],
        pressed && styles.pressed,
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: accent + '22', overflow: 'hidden' }]}>
        {avatarUrl ? (
          <Image
            source={{ uri: avatarUrl }}
            style={StyleSheet.absoluteFillObject}
            contentFit="cover"
            transition={200}
          />
        ) : (
          <Text style={styles.emoji}>{emoji}</Text>
        )}
      </View>
      <View style={styles.info}>
        <Text style={styles.title} numberOfLines={1}>{chat.title}</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {chat.role ? chat.role.name : 'Стандартный ИИ'}
        </Text>
      </View>
      <Pressable
        onPress={onDelete}
        accessibilityRole="button"
        accessibilityLabel={`Удалить чат ${chat.title}`}
        style={styles.deleteBtn}
        hitSlop={8}
      >
        <Ionicons name="trash-outline" size={16} color={Colors.textMuted} />
      </Pressable>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: 'transparent',
    marginBottom: 4,
    gap: Spacing.sm,
  },
  itemActive: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
  },
  pressed: { opacity: 0.75 },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  emoji: { fontSize: 20 },
  info: { flex: 1 },
  title: {
    fontSize: Typography.sm,
    fontWeight: Typography.medium,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  sub: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
  deleteBtn: {
    padding: Spacing.xs,
    borderRadius: BorderRadius.sm,
  },
});

export default memo(ChatListItem);
