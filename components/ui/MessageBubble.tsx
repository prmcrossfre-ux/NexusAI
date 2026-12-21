// Powered by OnSpace.AI
import React, { memo, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, Dimensions } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Colors, Spacing, Typography } from '@/constants/theme';
import { Message } from '@/services/dbService';

const { width: SCREEN_W } = Dimensions.get('window');

interface Props {
  message: Message;
  roleEmoji?: string;
  roleAvatarUrl?: string;
  accentColor?: string;
  onRegenerate?: (messageId: string) => void;
  onCopy?: (content: string) => void;
  onSaveMemory?: (content: string) => void;
  onPress?: () => void;
}

function MessageBubble({
  message,
  roleEmoji = '🤖',
  roleAvatarUrl,
  accentColor = Colors.primary,
  onRegenerate,
  onCopy,
  onSaveMemory,
  onPress,
}: Props) {
  const isUser = message.role === 'user';
  const isThinking = message.id === 'thinking';
  const isError = message.id.startsWith('error_');
  const isImage = message.message_type === 'image';
  const [showActions, setShowActions] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(async () => {
    try {
      await Clipboard.setStringAsync(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
      onCopy?.(message.content);
    } finally {
      setShowActions(false);
    }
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
    onPress?.();
    setShowActions((v) => !v);
  }, [isThinking, onPress]);

  if (isThinking) {
    return (
      <View style={[styles.row, styles.rowAI]}>
        <AvatarBubble roleAvatarUrl={roleAvatarUrl} roleEmoji={roleEmoji} accentColor={accentColor} />
        <View style={[styles.glassBubble, styles.thinkingBubble, { borderColor: accentColor + '40' }]}>
          <BlurView intensity={30} tint="dark" style={StyleSheet.absoluteFillObject} />
          {message.content && message.content !== '...' ? (
            <Text style={styles.thinkingLabel}>{message.content}</Text>
          ) : (
            <View style={styles.thinkingDots}>
              <View style={[styles.dot, { backgroundColor: accentColor }]} />
              <View style={[styles.dot, { backgroundColor: accentColor, opacity: 0.6 }]} />
              <View style={[styles.dot, { backgroundColor: accentColor, opacity: 0.3 }]} />
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.row, isUser ? styles.rowUser : styles.rowAI]}>
      {!isUser && (
        <AvatarBubble roleAvatarUrl={roleAvatarUrl} roleEmoji={roleEmoji} accentColor={accentColor} />
      )}

      <View style={[styles.bubbleWrapper, isUser ? styles.wrapUser : styles.wrapAI]}>
        {isImage ? (
          <Pressable
            onLongPress={toggleActions}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel="Сгенерированное изображение"
            style={styles.imageBubble}
          >
            <Image
              source={{ uri: message.content }}
              style={styles.generatedImage}
              contentFit="cover"
              transition={400}
            />
          </Pressable>
        ) : (
          <Pressable
            onLongPress={toggleActions}
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={isUser ? 'Сообщение пользователя' : 'Сообщение ИИ'}
          >
            {isUser ? (
              <View style={[styles.userBubble, { backgroundColor: accentColor }]}>
                <Text style={styles.userText}>{message.content}</Text>
              </View>
            ) : (
              <View style={[styles.glassBubble, isError && styles.errorBubble]}>
                <BlurView intensity={35} tint="dark" style={StyleSheet.absoluteFillObject} />
                <View style={[styles.glassAccentLine, { backgroundColor: isError ? Colors.error : accentColor }]} />
                <Text style={[styles.aiText, isError && styles.errorText]}>{message.content}</Text>
              </View>
            )}
          </Pressable>
        )}

        {showActions && (
          <View style={[styles.actionBar, isUser ? styles.actionBarUser : styles.actionBarAI]}>
            <BlurView intensity={50} tint="dark" style={StyleSheet.absoluteFillObject} />
            <Pressable
              onPress={handleCopy}
              accessibilityRole="button"
              accessibilityLabel="Копировать сообщение"
              style={styles.actionBtn}
            >
              <Ionicons
                name={copied ? 'checkmark' : 'copy-outline'}
                size={13}
                color={copied ? Colors.success : 'rgba(255,255,255,0.7)'}
              />
              <Text style={[styles.actionLabel, copied && { color: Colors.success }]}>
                {copied ? 'Скопировано' : 'Копировать'}
              </Text>
            </Pressable>
            {!isUser && (
              <>
                <View style={styles.actionDivider} />
                <Pressable
                  onPress={handleRegenerate}
                  accessibilityRole="button"
                  accessibilityLabel="Пересоздать ответ"
                  style={styles.actionBtn}
                >
                  <Ionicons name="refresh-outline" size={13} color="rgba(255,255,255,0.7)" />
                  <Text style={styles.actionLabel}>Пересоздать</Text>
                </Pressable>
                {!isImage && !isError && (
                  <>
                    <View style={styles.actionDivider} />
                    <Pressable
                      onPress={handleSaveMemory}
                      accessibilityRole="button"
                      accessibilityLabel="Сохранить в память"
                      style={styles.actionBtn}
                    >
                      <Ionicons name="bookmark-outline" size={13} color={accentColor} />
                      <Text style={[styles.actionLabel, { color: accentColor }]}>В память</Text>
                    </Pressable>
                  </>
                )}
              </>
            )}
            <Pressable
              onPress={() => setShowActions(false)}
              accessibilityRole="button"
              accessibilityLabel="Закрыть меню"
              style={styles.actionClose}
            >
              <Ionicons name="close" size={11} color="rgba(255,255,255,0.4)" />
            </Pressable>
          </View>
        )}

        <Text style={[styles.timestamp, isUser ? styles.tsUser : styles.tsAI]}>
          {formatTime(message.created_at)}
        </Text>
      </View>

      {isUser && (
        <View style={[styles.userAvatar, { backgroundColor: accentColor + '22' }]}>
          <Ionicons name="person" size={14} color="rgba(255,255,255,0.6)" />
        </View>
      )}
    </View>
  );
}

function AvatarBubble({
  roleAvatarUrl,
  roleEmoji,
  accentColor,
}: {
  roleAvatarUrl?: string;
  roleEmoji: string;
  accentColor: string;
}) {
  return (
    <View style={[styles.aiAvatar, { borderColor: accentColor + '50', overflow: 'hidden' }]}>
      {roleAvatarUrl ? (
        <Image
          source={{ uri: roleAvatarUrl }}
          style={StyleSheet.absoluteFillObject}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View
          style={[
            StyleSheet.absoluteFillObject,
            { backgroundColor: accentColor + '22', alignItems: 'center', justifyContent: 'center' },
          ]}
        >
          <Text style={{ fontSize: 16 }}>{roleEmoji}</Text>
        </View>
      )}
    </View>
  );
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginVertical: 3,
    paddingHorizontal: Spacing.md,
    gap: 8,
  },
  rowUser: { justifyContent: 'flex-end' },
  rowAI: { justifyContent: 'flex-start' },
  aiAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.5,
    flexShrink: 0,
  },
  userAvatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  bubbleWrapper: { maxWidth: SCREEN_W * 0.78 },
  wrapUser: { alignItems: 'flex-end' },
  wrapAI: { alignItems: 'flex-start' },
  userBubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderBottomRightRadius: 4,
  },
  userText: {
    fontSize: Typography.md,
    color: '#fff',
    lineHeight: Typography.md * 1.55,
    fontWeight: Typography.medium,
    includeFontPadding: false,
  },
  glassBubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    paddingLeft: 18,
    borderRadius: 20,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  errorBubble: {
    borderColor: Colors.error + '80',
    backgroundColor: 'rgba(239,68,68,0.14)',
  },
  glassAccentLine: {
    position: 'absolute',
    left: 0,
    top: 8,
    bottom: 8,
    width: 3,
    borderRadius: 2,
    opacity: 0.85,
  },
  aiText: {
    fontSize: Typography.md,
    color: 'rgba(255,255,255,0.92)',
    lineHeight: Typography.md * 1.65,
    includeFontPadding: false,
  },
  errorText: {
    color: '#FCA5A5',
  },
  thinkingBubble: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 20,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  thinkingLabel: {
    fontSize: Typography.sm,
    color: 'rgba(255,255,255,0.75)',
    includeFontPadding: false,
  },
  thinkingDots: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  imageBubble: {
    borderRadius: 18,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  generatedImage: {
    width: Math.min(SCREEN_W * 0.68, 360),
    height: Math.min(SCREEN_W * 0.68, 360),
    borderRadius: 18,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: 4,
    gap: 2,
    overflow: 'hidden',
    backgroundColor: 'rgba(0,0,0,0.3)',
  },
  actionBarUser: { alignSelf: 'flex-end' },
  actionBarAI: { alignSelf: 'flex-start' },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
  },
  actionLabel: {
    fontSize: Typography.xs,
    color: 'rgba(255,255,255,0.7)',
    includeFontPadding: false,
  },
  actionDivider: {
    width: 1,
    height: 14,
    backgroundColor: 'rgba(255,255,255,0.15)',
    marginHorizontal: 2,
  },
  actionClose: {
    marginLeft: 4,
    padding: 4,
  },
  timestamp: {
    fontSize: 10,
    marginTop: 3,
    color: 'rgba(255,255,255,0.28)',
    includeFontPadding: false,
  },
  tsUser: { textAlign: 'right' },
  tsAI: { textAlign: 'left' },
});

export default memo(MessageBubble);
