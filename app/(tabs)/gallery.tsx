// Powered by OnSpace.AI
import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, FlatList, Pressable, StatusBar,
  Dimensions, ActivityIndicator, Modal, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { getSupabaseClient } from '@/template/core';
import { useRoles } from '@/hooks/useRoles';
import { useAlert } from '@/template/ui';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { Role } from '@/services/dbService';

const { width } = Dimensions.get('window');
const COLUMN_COUNT = 2;
const ITEM_SIZE = (width - Spacing.md * 3) / COLUMN_COUNT;

interface GalleryImage {
  id: string;
  name: string;
  created_at: string;
  url: string;
}

// Clear cached wallpaper for a role so chat regenerates it with the new avatar
async function clearWallpaperCache(roleId: string) {
  try {
    await AsyncStorage.removeItem(`wallpaper_${roleId}`);
  } catch {}
}

export default function GalleryScreen() {
  const insets = useSafeAreaInsets();
  const { roles, editRole } = useRoles();
  const { showAlert } = useAlert();

  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [assigningRoleId, setAssigningRoleId] = useState<string | null>(null); // null = loading

  const loadImages = useCallback(async () => {
    setLoading(true);
    try {
      const supabase = getSupabaseClient();
      const { data, error } = await supabase.storage
        .from('generated-images')
        .list('generated', {
          limit: 100,
          offset: 0,
          sortBy: { column: 'created_at', order: 'desc' },
        });

      if (error) throw error;

      const items: GalleryImage[] = (data ?? [])
        .filter((f) => f.name !== '.emptyFolderPlaceholder')
        .map((f) => {
          const { data: urlData } = supabase.storage
            .from('generated-images')
            .getPublicUrl(`generated/${f.name}`);
          return {
            id: f.id ?? f.name,
            name: f.name,
            created_at: f.created_at ?? '',
            url: urlData.publicUrl,
          };
        });

      setImages(items);
    } catch (e) {
      console.error('loadImages error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadImages();
  }, [loadImages]);

  // Assign selected image to a role as avatar + wallpaper
  const handleAssignToRole = useCallback(async (role: Role) => {
    if (!selectedImage) return;
    setAssigningRoleId(role.id);
    try {
      await editRole(role.id, { avatar_url: selectedImage.url });
      // Invalidate wallpaper cache so the chat will use the new avatar image
      await clearWallpaperCache(role.id);
      // Also set the new avatar URL as the wallpaper cache directly
      await AsyncStorage.setItem(`wallpaper_${role.id}`, selectedImage.url);

      setShowRolePicker(false);
      setSelectedImage(null);
      showAlert(
        'Назначено!',
        `Изображение стало аватаром и обоями агента "${role.name}"`
      );
    } catch (e: any) {
      showAlert('Ошибка', e.message || 'Не удалось назначить изображение');
    } finally {
      setAssigningRoleId(null);
    }
  }, [selectedImage, editRole, showAlert]);

  const renderItem = ({ item }: { item: GalleryImage }) => (
    <Pressable
      onPress={() => setSelectedImage(item)}
      style={({ pressed }) => [styles.gridItem, pressed && { opacity: 0.85 }]}
    >
      <Image
        source={{ uri: item.url }}
        style={styles.gridImage}
        contentFit="cover"
        transition={300}
      />
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.6)']}
        style={styles.gridGradient}
      />
      <Text style={styles.gridDate}>{formatDate(item.created_at)}</Text>
    </Pressable>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <StatusBar barStyle="light-content" />

      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Галерея</Text>
          <Text style={styles.headerSub}>{images.length} изображений</Text>
        </View>
        <Pressable
          onPress={loadImages}
          style={({ pressed }) => [styles.refreshBtn, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="refresh-outline" size={22} color={Colors.primary} />
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.loadingText}>Загрузка галереи...</Text>
        </View>
      ) : images.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>🖼️</Text>
          <Text style={styles.emptyTitle}>Галерея пуста</Text>
          <Text style={styles.emptyDesc}>
            Попросите ИИ нарисовать что-нибудь{'\n'}в чате — изображения появятся здесь
          </Text>
        </View>
      ) : (
        <FlatList
          data={images}
          keyExtractor={(item) => item.id}
          numColumns={COLUMN_COUNT}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
          renderItem={renderItem}
        />
      )}

      {/* ── Lightbox modal ── */}
      <Modal
        visible={!!selectedImage}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedImage(null)}
      >
        <View style={styles.lightbox}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setSelectedImage(null)} />
          {selectedImage ? (
            <View style={styles.lightboxContent}>
              <Image
                source={{ uri: selectedImage.url }}
                style={styles.lightboxImage}
                contentFit="contain"
                transition={200}
              />

              <View style={styles.lightboxActions}>
                <Text style={styles.lightboxDate}>{formatDate(selectedImage.created_at)}</Text>
                <View style={styles.lightboxBtns}>
                  {/* Assign to Agent button */}
                  <Pressable
                    onPress={() => setShowRolePicker(true)}
                    style={({ pressed }) => [styles.assignBtn, pressed && { opacity: 0.8 }]}
                  >
                    <LinearGradient
                      colors={[Colors.primary, Colors.accent]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={styles.assignBtnGradient}
                    >
                      <Ionicons name="person-add-outline" size={16} color="#fff" />
                      <Text style={styles.assignBtnText}>Назначить агенту</Text>
                    </LinearGradient>
                  </Pressable>
                  <Pressable onPress={() => setSelectedImage(null)} style={styles.lightboxClose}>
                    <Ionicons name="close-circle" size={32} color={Colors.textSecondary} />
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

      {/* ── Role picker bottom sheet ── */}
      <Modal
        visible={showRolePicker}
        transparent
        animationType="slide"
        onRequestClose={() => setShowRolePicker(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFillObject} onPress={() => setShowRolePicker(false)} />
          <View style={styles.sheet}>
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Выбрать агента</Text>
            <Text style={styles.sheetSub}>
              Изображение станет аватаром и обоями чата
            </Text>

            {roles.length === 0 ? (
              <View style={styles.noRoles}>
                <Text style={styles.noRolesEmoji}>🎭</Text>
                <Text style={styles.noRolesText}>
                  Нет созданных агентов.{'\n'}Сначала создайте роль во вкладке «Роли».
                </Text>
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 400 }}>
                {roles.map((role) => {
                  const isAssigning = assigningRoleId === role.id;
                  return (
                    <Pressable
                      key={role.id}
                      onPress={() => handleAssignToRole(role)}
                      disabled={isAssigning}
                      style={({ pressed }) => [
                        styles.roleItem,
                        pressed && { opacity: 0.8 },
                        isAssigning && { opacity: 0.6 },
                      ]}
                    >
                      {/* Role avatar */}
                      <View
                        style={[
                          styles.roleItemAvatar,
                          { backgroundColor: role.accent_color + '33', overflow: 'hidden' },
                        ]}
                      >
                        {role.avatar_url ? (
                          <Image
                            source={{ uri: role.avatar_url }}
                            style={StyleSheet.absoluteFillObject as any}
                            contentFit="cover"
                          />
                        ) : (
                          <Text style={styles.roleItemEmoji}>{role.avatar_emoji}</Text>
                        )}
                      </View>

                      <View style={styles.roleItemInfo}>
                        <Text style={styles.roleItemName}>{role.name}</Text>
                        {role.description ? (
                          <Text style={styles.roleItemDesc} numberOfLines={1}>
                            {role.description}
                          </Text>
                        ) : null}
                      </View>

                      {isAssigning ? (
                        <ActivityIndicator size="small" color={role.accent_color} />
                      ) : (
                        <View style={[styles.assignDot, { backgroundColor: role.accent_color }]} />
                      )}
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}

            <Pressable
              onPress={() => setShowRolePicker(false)}
              style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.cancelBtnText}>Отмена</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function formatDate(iso: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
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
  refreshBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 20,
    backgroundColor: Colors.surfaceElevated,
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
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  emptyEmoji: { fontSize: 64, marginBottom: Spacing.lg },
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
  grid: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  row: {
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  gridItem: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
    backgroundColor: Colors.surfaceElevated,
    ...Shadows.sm,
  },
  gridImage: {
    width: '100%',
    height: '100%',
  },
  gridGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 40,
  },
  gridDate: {
    position: 'absolute',
    bottom: 6,
    left: 8,
    fontSize: Typography.xs - 1,
    color: 'rgba(255,255,255,0.7)',
    includeFontPadding: false,
  },

  // ── Lightbox ──
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxContent: {
    width: width - Spacing.lg * 2,
    alignItems: 'center',
  },
  lightboxImage: {
    width: width - Spacing.lg * 2,
    height: width - Spacing.lg * 2,
    borderRadius: BorderRadius.xl,
  },
  lightboxActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginTop: Spacing.md,
    paddingHorizontal: Spacing.xs,
  },
  lightboxDate: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    includeFontPadding: false,
  },
  lightboxBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  assignBtn: {
    borderRadius: BorderRadius.full,
    overflow: 'hidden',
  },
  assignBtnGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.full,
  },
  assignBtnText: {
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
    color: '#fff',
    includeFontPadding: false,
  },
  lightboxClose: {
    padding: Spacing.xs,
  },

  // ── Role picker sheet ──
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: Colors.surface,
    borderTopLeftRadius: BorderRadius.xxl,
    borderTopRightRadius: BorderRadius.xxl,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    borderTopWidth: 1,
    borderColor: Colors.border,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: Spacing.lg,
  },
  sheetTitle: {
    fontSize: Typography.xl,
    fontWeight: Typography.bold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  sheetSub: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    marginTop: 4,
    marginBottom: Spacing.lg,
    includeFontPadding: false,
  },
  noRoles: {
    alignItems: 'center',
    paddingVertical: Spacing.xl,
    gap: Spacing.md,
  },
  noRolesEmoji: { fontSize: 40 },
  noRolesText: {
    fontSize: Typography.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: Typography.sm * 1.5,
    includeFontPadding: false,
  },
  roleItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surfaceElevated,
    marginBottom: Spacing.sm,
  },
  roleItemAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  roleItemEmoji: { fontSize: 24 },
  roleItemInfo: { flex: 1 },
  roleItemName: {
    fontSize: Typography.md,
    fontWeight: Typography.semiBold,
    color: Colors.textPrimary,
    includeFontPadding: false,
  },
  roleItemDesc: {
    fontSize: Typography.xs,
    color: Colors.textMuted,
    marginTop: 2,
    includeFontPadding: false,
  },
  assignDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },
  cancelBtn: {
    marginTop: Spacing.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cancelBtnText: {
    fontSize: Typography.md,
    color: Colors.textSecondary,
    fontWeight: Typography.medium,
    includeFontPadding: false,
  },
});
