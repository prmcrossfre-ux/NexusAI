import { describe, expect, it, vi } from 'vitest';

vi.mock('@/template/core', () => ({
  getSupabaseClient: () => {
    throw new Error('Supabase should not be called in pure unit tests');
  },
}));

vi.mock('@supabase/supabase-js', () => ({
  FunctionsHttpError: class FunctionsHttpError extends Error {},
}));

import { detectImageRequest, normalizeAIErrorMessage } from '@/services/aiService';

describe('detectImageRequest', () => {
  it('detects explicit Russian and English image requests', () => {
    expect(detectImageRequest('нарисуй киберпанк город')).toBe('нарисуй киберпанк город');
    expect(detectImageRequest('Нарисуй мне кота в космосе')).toBe('Нарисуй мне кота в космосе');
    expect(detectImageRequest('Сгенерируй картинку замка')).toBe('Сгенерируй картинку замка');
    expect(detectImageRequest('draw me a dragon')).toBe('draw me a dragon');
    expect(detectImageRequest('Can you generate an image of a sunset?')).toBe('Can you generate an image of a sunset?');
    expect(detectImageRequest('show me a picture of Mars')).toBe('show me a picture of Mars');
    expect(detectImageRequest('/image neon samurai')).toBe('neon samurai');
    expect(detectImageRequest('/img forest spirit')).toBe('forest spirit');
  });

  it('avoids false positives on ordinary conversation', () => {
    expect(detectImageRequest('')).toBeNull();
    expect(detectImageRequest('What is the main drawback of TypeScript?')).toBeNull();
    expect(detectImageRequest('How do I withdraw funds?')).toBeNull();
    expect(detectImageRequest('Please redraw the diagram mentally')).toBeNull();
    expect(detectImageRequest('Опиши это изображение подробнее')).toBeNull();
    expect(detectImageRequest('Изображение не загрузилось')).toBeNull();
  });
});

describe('normalizeAIErrorMessage', () => {
  it('normalizes balance, rate-limit, and timeout errors', () => {
    expect(normalizeAIErrorMessage('AI API error: {"error":"Insufficient balance"}')).toContain('баланс');
    expect(normalizeAIErrorMessage(JSON.stringify({ error: { message: 'Rate limit exceeded (429)' } }))).toContain('перегружен');
    expect(normalizeAIErrorMessage(new Error('Request timed out'))).toContain('не ответил вовремя');
  });

  it('handles empty and plain string inputs', () => {
    expect(normalizeAIErrorMessage('')).toBe('Сервис AI временно недоступен.');
    expect(normalizeAIErrorMessage(null)).toBe('Сервис AI временно недоступен.');
    expect(normalizeAIErrorMessage('Model overloaded temporarily')).toBe('Model overloaded temporarily');
  });
});
