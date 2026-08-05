// Powered by OnSpace.AI
import React, { memo } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Colors, BorderRadius, Typography, Spacing } from '@/constants/theme';
import { Role } from '@/services/dbService';

const { width: SCREEN_W } = Dimensions.get('window');
export const CARD_W = (SCREEN_W - Spacing.md * 2 - Spacing.sm) / 2;
export const CARD_H = Math.round(CARD_W * 1.44);

interface Props {
  role: Role;
  onPress?: () => void;
  onLongPress?: () => void;
  showEditBadge?: boolean;
  isTemplate?: boolean;
}

function AgentCard({ role, onPress, onLongPress, showEditBadge, isTemplate }: Props) {
  const accent = role.accent_color || Colors.primary;

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [
        styles.card,
        { borderColor: accent + '55' },
        pressed && { opacity: 0.86, transform: [{ scale: 0.97 }] },
      ]}
    >
      {/* Background — avatar image or gradient */}
      {role.avatar_url ? (
        <Image
          source={{ uri: role.avatar_url }}
          style={styles.bg}
          contentFit="cover"
          transition={300}
        />
      ) : (
        <LinearGradient
          colors={[accent + '55', accent + '1A', Colors.background + 'EE']}
          style={styles.bg}
          start={{ x: 0.3, y: 0 }}
          end={{ x: 0.7, y: 1 }}
        />
      )}

      {/* Cinematic overlay — stronger at bottom */}
      <LinearGradient
        colors={['transparent', 'transparent', 'rgba(0,0,0,0.4)', 'rgba(0,0,0,0.88)']}
        style={styles.overlay}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
      />

      {/* Accent edge glow at bottom */}
      <View style={[styles.bottomGlow, { backgroundColor: accent + '20' }]} />

      {/* Top badges row */}
      <View style={styles.topRow}>
        {!role.avatar_url && (
          <View style={[styles.emojiPill, { backgroundColor: accent + '30', borderColor: accent + '55' }]}>
            <Text style={styles.emojiText}>{role.avatar_emoji || '🤖'}</Text>
          </View>
        )}
        {isTemplate && (
          <View style={styles.templateBadge}>
            <BlurView intensity={40} tint="dark" style={StyleSheet.absoluteFillObject as any} />
            <Text style={styles.templateLabel}>ШАБЛОН</Text>
          </View>
        )}
        {showEditBadge && (
          <View style={[styles.editBadge, { marginLeft: 'auto' as any }]}>
            <BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFillObject as any} />
            <Ionicons name="pencil-outline" size={13} color={accent} />
          </View>
        )}
      </View>

      {/* Bottom info area */}
      <View style={styles.bottom}>
        <BlurView intensity={45} tint="dark" style={StyleSheet.absoluteFillObject as any} />
        <View style={[styles.accentBar, { backgroundColor: accent }]} />
        <View style={styles.bottomContent}>
          <Text style={styles.name} numberOfLines={1}>{role.name}</Text>
          {role.description ? (
            <Text style={styles.desc} numberOfLines={2}>{role.description}</Text>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: BorderRadius.xl,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 10,
  },
  bg: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: BorderRadius.xl,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
  },
  bottomGlow: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  topRow: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    right: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  emojiPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    overflow: 'hidden',
  },
  emojiText: { fontSize: 22 },
  templateBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  templateLabel: {
    fontSize: 9,
    fontWeight: Typography.bold,
    color: 'rgba(255,255,255,0.7)',
    letterSpacing: 1,
    includeFontPadding: false,
  },
  editBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    marginLeft: 'auto' as any,
  },
  bottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    overflow: 'hidden',
    borderBottomLeftRadius: BorderRadius.xl,
    borderBottomRightRadius: BorderRadius.xl,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  accentBar: {
    width: 3,
    marginVertical: 8,
    borderRadius: 2,
    opacity: 0.9,
  },
  bottomContent: {
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  name: {
    fontSize: Typography.sm,
    fontWeight: Typography.bold,
    color: '#fff',
    includeFontPadding: false,
  },
  desc: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.55)',
    marginTop: 3,
    lineHeight: 15,
    includeFontPadding: false,
  },
});

export default memo(AgentCard);
