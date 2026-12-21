import { describe, expect, it } from 'vitest';
import {
  isAllowedModel,
  normalizeAiErrorMessage,
  parseImageDataUri,
  sanitizeMemories,
  validateChatPayload,
  validateImagePayload,
} from '../supabase/functions/_shared/ai';

describe('edge function validation helpers', () => {
  it('parses base64 data URIs including svg+xml and webp', () => {
    expect(parseImageDataUri('data:image/webp;base64,AAAA')).toEqual({
      mimeType: 'image/webp',
      extension: 'webp',
      base64: 'AAAA',
    });
    expect(parseImageDataUri('data:image/svg+xml;base64,PHN2Zz4=')).toEqual({
      mimeType: 'image/svg+xml',
      extension: 'svg',
      base64: 'PHN2Zz4=',
    });
    expect(parseImageDataUri('https://example.com/image.png')).toBeNull();
  });

  it('validates chat payload shape and model allowlist', () => {
    expect(validateChatPayload(null).ok).toBe(false);
    expect(validateChatPayload({ messages: [] }).ok).toBe(false);
    expect(validateChatPayload({ messages: [{ role: 'user', content: 'hi' }], model: 'bad/model' }).ok).toBe(false);

    const valid = validateChatPayload({
      messages: [{ role: 'user', content: 'hello' }],
      memories: ['fact 1', '   ', 42],
      avatarUrl: 'http://insecure.example.com/a.png',
    });
    expect(valid.ok).toBe(true);
    if (valid.ok) {
      expect(valid.data.memories).toEqual(['fact 1']);
      expect(valid.data.avatarUrl).toBeNull();
    }
  });

  it('validates image payloads and falls back invalid size/ratio', () => {
    expect(validateImagePayload({}).ok).toBe(false);
    expect(validateImagePayload({ prompt: '   ' }).ok).toBe(false);

    const res = validateImagePayload({
      prompt: 'neon city',
      aspect_ratio: '99:1',
      image_size: '8K',
      purpose: 'wallpaper',
    });
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.aspect_ratio).toBe('1:1');
      expect(res.data.image_size).toBe('1K');
      expect(res.data.model).toBe('google/gemini-3-pro-image-preview');
    }
  });

  it('respects custom model allowlists and sanitizes memories', () => {
    expect(isAllowedModel('custom/model', 'custom/model,other/model')).toBe(true);
    expect(isAllowedModel('google/gemini-3-flash-preview', 'custom/model')).toBe(false);
    expect(sanitizeMemories(Array.from({ length: 50 }, (_, i) => `m${i}`))).toHaveLength(30);
    expect(normalizeAiErrorMessage('AI API error: "credit exhausted"')).toContain('кредитные средства');
  });
});
