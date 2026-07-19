// Powered by OnSpace.AI
import React, { memo, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Clipboard, Animated } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Spacing, BorderRadius, Typography } from '@/constants/theme';
import { Message } from '@/services/dbService';

interface Props {
  message: Message;
  roleEmoji?: string;
  roleAvatarUrl?: string;
  accentColor?: string;
  onRegenerate?: (messageId: string) => void;
  onCopy?: (content: string) => void;
  onSaveMemory?: (content: string) => void;
}

function MessageBubble({
  message,
  roleEmoji = '🤖',
  roleAvatarUrl,
  accentColor = Colors.primary,
  onRegenerate,
  onCopy,
  onSaveMemory,
}: Props) {
  const isUser = message.role === 'user';
  const isThinking = message.id === 'thinking';
  const isImage = message.message_type === 'image';
  const [showActions, setShowActions] = useState(false);
  const [copiedFlash, setCopiedFlash] = useState(false);

  const handleCopy = useCallback(() => {
    Clipboard.setString(message.content);
    setCopiedFlash(true);
    setTimeout(() => setCopiedFlash(false), 1500);
    onCopy?.(message.content);
    setShowActions(false);
  }, [message.content, onCopy]);

  const handleRegenerate = useCallback(() => {
    setShowActions(false);
    onRegenerate?.(message.id);
  }, [message.id, onRegenerate]);

  const handleSaveMemory = useCallback(() => {
    setShowActions(false);
    onSaveMemory?.(message.content);
  }, [message.content, onSaveMemory]);

  const toggleActions = useCallback(() => {
    if (isThinking) return;
    setShowActions((v) => !v);
  }, [isThinking]);

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAI]}>
      {!isUser && (
        <View style={[styles.avatar, { backgroundColor: accentColor + '33', overflow: 'hidden' }]}>
          {roleAvatarUrl ? (
            <Image
              source={{ uri: roleAvatarUrl }}
              style={StyleSheet.absoluteFillObject as any}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <Text style={styles.avatarEmoji}>{roleEmoji}</Text>
          )}
        </View>
      )}

      <View style={[styles.bubbleWrapper, isUser ? styles.bubbleWrapperUser : styles.bubbleWrapperAI]}>
        {isImage ? (
          <Pressable onLongPress={toggleActions} style={styles.imageBubble}>
            <Image
              source={{ uri: message.content }}
              style={styles.generatedImage}
              contentFit="cover"
              transition={300}
            />
          </Pressable>
        ) : (
          <Pressable
            onLongPress={toggleActions}
            style={({ pressed }) => [pressed && { opacity: 0.85 }]}
          >
            <View style={[
              styles.bubble,
              isUser ? [styles.userBubble, { backgroundColor: accentColor }] : styles.aiBubble,
              isThinking && styles.thinkingBubble,
            ]}>
              <Text style={[styles.messageText, isUser ? styles.userText : styles.aiText]}>
                {isThinking ? '● ● ●' : message.content}
              </Text>
            </View>
          </Pressable>
        )}

        {/* Action bar */}
        {showActions && !isThinking && (
          <View style={[styles.actionBar, isUser ? styles.actionBarUser : styles.actionBarAI]}>
            <Pressable onPress={handleCopy} style={styles.actionBtn}>
              <Ionicons
                name={copiedFlash ? 'checkmark' : 'copy-outline'}
                size={14}
                color={copiedFlash ? Colors.success : Colors.textSecondary}
              />
              <Text style={[styles.actionText, copiedFlash && { color: Colors.success }]}>
                {copiedFlash ? 'Скопировано' : 'Копировать'}
              </Text>
            </Pressable>

            {!isUser && (
              <>
                <View style={styles.actionDivider} />
                <Pressable onPress={handleRegenerate} style={styles.actionBtn}>
                  <Ionicons name="refresh-outline" size={14} color={Colors.textSecondary} />
                  <Text style={styles.actionText}>Regenerate</Text>
                </Pressable>
                {!isImage && (
                  <>
                    <View style={styles.actionDivider} />
                    <Pressable onPress={handleSaveMemory} style={styles.actionBtn}>
                      <Ionicons name="bookmark-outline" size={14} color={Colors.primary} />
                      <Text style={[styles.actionText, { color: Colors.primary }]}>В память</Text>
                    </Pressable>
                  </>
                )}
              </>
            )}

            <Pressable onPress={() => setShowActions(false)} style={styles.actionCloseBtn}>
              <Ionicons name="close" size={12} color={Colors.textMuted} />
            </Pressable>
          </View>
        )}

        <Text style={[styles.timestamp, isUser ? styles.timestampUser : styles.timestampAI]}>
          {formatTime(message.created_at)}
        </Text>
      </View>

      {isUser && (
        <View style={styles.avatarUser}>
          <Text style={styles.avatarEmoji}>👤</Text>
        </View>
      )}
    </View>
  );
}

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 4,
    paddingHorizontal: Spacing.md,
    gap: Spacing.sm,
  },
  rowUser: { justifyContent: 'flex-end' },
  rowAI: { justifyContent: 'flex-start' },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarUser: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceHigh,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarEmoji: { fontSize: 16 },
  bubbleWrapper: { maxWidth: '75%' },
  bubbleWrapperUser: { alignItems: 'flex-end' },
  bubbleWrapperAI: { alignItems: 'flex-start' },
  bubble: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.xl,
  },
  userBubble: {
    borderBottomRightRadius: 4,
  },
  aiBubble: {
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    borderBottomLeftRadius: 4,
  },
  thinkingBubble: { opacity: 0.6 },
  messageText: {
    fontSize: Typography.md,
    lineHeight: Typography.md * 1.6,
    includeFontPadding: false,
  },
  userText: { color: '#FFFFFF', fontWeight: Typography.medium },
  aiText: { color: Colors.textPrimary },
  imageBubble: {
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  generatedImage: {
    width: 260,
    height: 260,
    borderRadius: BorderRadius.lg,
  },
  // Action bar
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
    marginTop: 4,
    gap: 2,
    flexWrap: 'wrap',
  },
  actionBarUser: { alignSelf: 'flex-end' },
  actionBarAI: { alignSelf: 'flex-start' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.xs,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
  },
  actionText: {
    fontSize: Typography.xs,
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  actionDivider: {
    width: 1,
    height: 16,
    backgroundColor: Colors.border,
    marginHorizontal: 2,
  },
  actionCloseBtn: {
    marginLeft: 4,
    padding: 4,
  },
  timestamp: {
    fontSize: Typography.xs,
    marginTop: 4,
    color: Colors.textMuted,
  },
  timestampUser: { textAlign: 'right' },
  timestampAI: { textAlign: 'left' },
});

export default memo(MessageBubble);
