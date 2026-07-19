// Powered by OnSpace.AI
import React, { memo } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { Role } from '@/services/dbService';

interface Props {
  role: Role;
  onPress?: () => void;
  onLongPress?: () => void;
  showEditBadge?: boolean;
}

function RoleCard({ role, onPress, onLongPress, showEditBadge }: Props) {
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.82 }]}
    >
      {/* Accent glow strip */}
      <View style={[styles.accentStrip, { backgroundColor: role.accent_color + '40' }]} />

      <View style={styles.row}>
        {/* Avatar */}
        <View
          style={[
            styles.avatar,
            { backgroundColor: role.accent_color + '33', overflow: 'hidden' },
          ]}
        >
          {role.avatar_url ? (
            <Image
              source={{ uri: role.avatar_url }}
              style={StyleSheet.absoluteFillObject as any}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <Text style={styles.avatarEmoji}>{role.avatar_emoji || '🤖'}</Text>
          )}
        </View>

        {/* Info */}
        <View style={styles.info}>
          <Text style={[styles.name, { color: role.accent_color }]} numberOfLines={1}>
            {role.name}
          </Text>
          {role.description ? (
            <Text style={styles.desc} numberOfLines={2}>
              {role.description}
            </Text>
          ) : null}
          <Text style={styles.promptPreview} numberOfLines={1}>
            {role.system_prompt}
          </Text>
        </View>

        {/* Edit / chevron badge */}
        <View style={styles.actions}>
          {showEditBadge ? (
            <View style={[styles.editBadge, { backgroundColor: role.accent_color + '22' }]}>
              <Ionicons name="pencil-outline" size={14} color={role.accent_color} />
            </View>
          ) : (
            <Ionicons name="chevron-forward" size={18} color={Colors.textMuted} />
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
    ...Shadows.sm,
  },
  accentStrip: {
    height: 3,
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.md,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarEmoji: { fontSize: 26 },
  info: { flex: 1 },
  name: {
    fontSize: Typography.md,
    fontWeight: Typography.bold,
    includeFontPadding: false,
  },
  desc: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: 2,
    lineHeight: Typography.sm * 1.4,
    includeFontPadding: false,
  },
  promptPreview: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: 4,
    includeFontPadding: false,
  },
  actions: {
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  editBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default memo(RoleCard);
