import { describe, expect, it, vi } from 'vitest';

vi.mock('@/template/core', () => ({
  getSupabaseClient: () => {
    throw new Error('Supabase should not be called in pure unit tests');
  },
}));

import {
  extractAvatarPathFromUrl,
  getExtensionForMime,
  MAX_AVATAR_SIZE_BYTES,
  validateAvatarSize,
} from '@/services/storageService';

describe('getExtensionForMime', () => {
  it('maps supported MIME types accurately', () => {
    expect(getExtensionForMime('image/png')).toBe('png');
    expect(getExtensionForMime('image/webp')).toBe('webp');
    expect(getExtensionForMime('image/gif')).toBe('gif');
    expect(getExtensionForMime('image/heic')).toBe('heic');
    expect(getExtensionForMime('image/heif')).toBe('heif');
    expect(getExtensionForMime('image/jpeg')).toBe('jpg');
    expect(getExtensionForMime('image/PNG; charset=utf-8')).toBe('png');
    expect(getExtensionForMime('application/octet-stream')).toBe('jpg');
  });
});

describe('validateAvatarSize', () => {
  it('rejects empty and oversized files', () => {
    expect(validateAvatarSize(0)).not.toBeNull();
    expect(validateAvatarSize(MAX_AVATAR_SIZE_BYTES + 1)).not.toBeNull();
    expect(validateAvatarSize(1024)).toBeNull();
    expect(validateAvatarSize(MAX_AVATAR_SIZE_BYTES)).toBeNull();
  });
});

describe('extractAvatarPathFromUrl', () => {
  it('extracts storage path only from avatars bucket URLs', () => {
    expect(
      extractAvatarPathFromUrl('https://demo.supabase.co/storage/v1/object/public/avatars/123_abc.png?t=1')
    ).toBe('123_abc.png');
    expect(
      extractAvatarPathFromUrl('https://demo.supabase.co/storage/v1/object/public/generated-images/generated/x.png')
    ).toBeNull();
  });
});
