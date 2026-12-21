// Powered by OnSpace.AI
import { getSupabaseClient } from '@/template/core';

export const AVATAR_BUCKET = 'avatars';
export const MAX_AVATAR_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function getExtensionForMime(mimeType: string = 'image/jpeg'): string {
  const normalized = mimeType.toLowerCase().split(';')[0].trim();
  switch (normalized) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'image/heic':
      return 'heic';
    case 'image/heif':
      return 'heif';
    case 'image/jpeg':
    case 'image/jpg':
    default:
      return 'jpg';
  }
}

export function validateAvatarSize(byteLength: number): string | null {
  if (byteLength <= 0) {
    return 'Файл пуст или повреждён.';
  }
  if (byteLength > MAX_AVATAR_SIZE_BYTES) {
    return 'Файл слишком большой. Максимум 5 МБ';
  }
  return null;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryStr = atob(base64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

export function extractAvatarPathFromUrl(url: string): string | null {
  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const rawPath = url.slice(idx + marker.length).split('?')[0].trim();
  return rawPath ? decodeURIComponent(rawPath) : null;
}

export async function uploadAvatar(
  base64Data: string,
  mimeType: string = 'image/jpeg'
): Promise<{ url: string; error?: string }> {
  const supabase = getSupabaseClient();
  const bytes = base64ToUint8Array(base64Data);

  const sizeError = validateAvatarSize(bytes.byteLength);
  if (sizeError) {
    return { url: '', error: sizeError };
  }

  const ext = getExtensionForMime(mimeType);
  const fileName = `${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;

  const { error } = await supabase.storage
    .from(AVATAR_BUCKET)
    .upload(fileName, bytes, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    });

  if (error) {
    return { url: '', error: error.message };
  }

  const { data: { publicUrl } } = supabase.storage
    .from(AVATAR_BUCKET)
    .getPublicUrl(fileName);

  return { url: publicUrl };
}

/**
 * Best-effort cleanup of an avatar stored in the `avatars` bucket.
 * Never throws, and ignores URLs from other buckets (e.g. generated-images).
 */
export async function deleteAvatarByUrl(url?: string | null): Promise<void> {
  if (!url) return;
  const path = extractAvatarPathFromUrl(url);
  if (!path) return;
  try {
    await getSupabaseClient().storage.from(AVATAR_BUCKET).remove([path]);
  } catch (e) {
    console.warn('deleteAvatarByUrl failed:', e);
  }
}
