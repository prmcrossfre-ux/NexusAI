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
import { useChats } from '@/hooks/useChats';
import { useAlert } from '@/template/ui';
import { Colors, Spacing, BorderRadius, Typography, Shadows } from '@/constants/theme';
import { Role } from '@/services/dbService';

const { width } = Dimensions.get('window');
const COLUMN_COUNT = 2;
const PAGE_SIZE = 40;
const ITEM_SIZE = (width - Spacing.md * 3) / COLUMN_COUNT;

interface GalleryImage {
  id: string;
  name: string;
  created_at: string;
  url: string;
}

async function clearWallpaperCache(roleId: string) {
  try {
    await AsyncStorage.removeItem(`wallpaper_${roleId}`);
  } catch {
    // ignore cache error
  }
}

export default function GalleryScreen() {
  const insets = useSafeAreaInsets();
  const { roles, editRole } = useRoles();
  const { updateRoleInChats } = useChats();
  const { showAlert } = useAlert();

  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<GalleryImage | null>(null);
  const [showRolePicker, setShowRolePicker] = useState(false);
  const [assigningRoleId, setAssigningRoleId] = useState<string | null>(null); // null = idle

  const loadImages = useCallback(async (offset = 0, append = false) => {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoading(true);
      setError(null);
    }
    try {
      const supabase = getSupabaseClient();
      const { data, error: listError } = await supabase.storage
        .from('generated-images')
        .list('generated', {
          limit: PAGE_SIZE,
          offset,
          sortBy: { column: 'created_at', order: 'desc' },
        });

      if (listError) throw listError;

      const raw = (data ?? []).filter((f) => f.name !== '.emptyFolderPlaceholder');
      const items: GalleryImage[] = raw.map((f) => {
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

      setHasMore((data ?? []).length === PAGE_SIZE);
      setImages((prev) => (append ? [...prev, ...items] : items));
    } catch (e: any) {
      console.error('loadImages error:', e);
      if (!append) {
        setError(e?.message || 'Не удалось загрузить галерею');
      }
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    loadImages(0, false);
  }, [loadImages]);

  const handleLoadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    loadImages(images.length, true);
  }, [loading, loadingMore, hasMore, images.length, loadImages]);

  const handleAssignToRole = useCallback(async (role: Role) => {
    if (!selectedImage) return;
    setAssigningRoleId(role.id);
    try {
      // Reset visual_state so RoleContext re-analyzes the new avatar image
      const updated = await editRole(role.id, {
        avatar_url: selectedImage.url,
        visual_state: null,
      });
      updateRoleInChats(updated);
      await clearWallpaperCache(role.id);
      await AsyncStorage.setItem(`wallpaper_${role.id}`, selectedImage.url);

      setShowRolePicker(false);
      setSelectedImage(null);
      showAlert(
        'Назначено!',
        `Изображение стало аватаром и обоями агента "${role.name}"`
      );
    } catch (e: any) {
      showAlert('Ошибка', e?.message || 'Не удалось назначить изображение');
    } finally {
      setAssigningRoleId(null);
    }
  }, [selectedImage, editRole, updateRoleInChats, showAlert]);

  const renderItem = ({ item }: { item: GalleryImage }) => (
    <Pressable
      onPress={() => setSelectedImage(item)}
      accessibilityRole="button"
      accessibilityLabel={`Открыть изображение от ${formatDate(item.created_at)}`}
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
          onPress={() => loadImages(0, false)}
          accessibilityRole="button"
          accessibilityLabel="Обновить галерею"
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
      ) : error ? (
        <View style={styles.emptyState}>
          <Ionicons name="cloud-offline-outline" size={56} color={Colors.error} style={{ marginBottom: Spacing.md }} />
          <Text style={styles.emptyTitle}>Ошибка загрузки</Text>
          <Text style={styles.emptyDesc}>{error}</Text>
          <Pressable
            onPress={() => loadImages(0, false)}
            accessibilityRole="button"
            accessibilityLabel="Повторить загрузку галереи"
            style={styles.retryBtn}
          >
            <Text style={styles.retryBtnText}>Повторить</Text>
          </Pressable>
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
          refreshing={loading}
          onRefresh={() => loadImages(0, false)}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
          renderItem={renderItem}
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator color={Colors.primary} size="small" />
              </View>
            ) : null
          }
        />
      )}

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
                  <Pressable
                    onPress={() => setShowRolePicker(true)}
                    accessibilityRole="button"
                    accessibilityLabel="Назначить изображение агенту"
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
                  <Pressable
                    onPress={() => setSelectedImage(null)}
                    accessibilityRole="button"
                    accessibilityLabel="Закрыть просмотр"
                    style={styles.lightboxClose}
                  >
                    <Ionicons name="close-circle" size={32} color={Colors.textSecondary} />
                  </Pressable>
                </View>
              </View>
            </View>
          ) : null}
        </View>
      </Modal>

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
                      disabled={isAssigning || assigningRoleId !== null}
                      accessibilityRole="button"
                      accessibilityLabel={`Назначить для ${role.name}`}
                      style={({ pressed }) => [
                        styles.roleItem,
                        pressed && { opacity: 0.8 },
                        isAssigning && { opacity: 0.6 },
                      ]}
                    >
                      <View
                        style={[
                          styles.roleItemAvatar,
                          { backgroundColor: role.accent_color + '33', overflow: 'hidden' },
                        ]}
                      >
                        {role.avatar_url ? (
                          <Image
                            source={{ uri: role.avatar_url }}
                            style={StyleSheet.absoluteFillObject}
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
              accessibilityRole="button"
              accessibilityLabel="Отменить выбор агента"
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
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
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
  retryBtn: {
    marginTop: Spacing.lg,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primary,
  },
  retryBtnText: {
    color: '#fff',
    fontSize: Typography.sm,
    fontWeight: Typography.semiBold,
  },
  grid: {
    padding: Spacing.md,
    gap: Spacing.sm,
  },
  row: {
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  footerLoader: {
    paddingVertical: Spacing.md,
    alignItems: 'center',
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
  lightbox: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightboxContent: {
    width: width - Spacing.lg * 2,
    maxWidth: 640,
    alignItems: 'center',
  },
  lightboxImage: {
    width: width - Spacing.lg * 2,
    maxWidth: 640,
    height: Math.min(width - Spacing.lg * 2, 540),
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
