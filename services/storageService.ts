// Powered by OnSpace.AI
import { getSupabaseClient } from '@/template/core';

const AVATAR_BUCKET = 'avatars';
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function base64ToUint8Array(base64: string): Uint8Array {
  const binaryStr = atob(base64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

export async function uploadAvatar(
  base64Data: string,
  mimeType: string = 'image/jpeg'
): Promise<{ url: string; error?: string }> {
  const supabase = getSupabaseClient();
  const bytes = base64ToUint8Array(base64Data);

  if (bytes.byteLength > MAX_SIZE_BYTES) {
    return { url: '', error: 'Файл слишком большой. Максимум 5 МБ' };
  }

  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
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
