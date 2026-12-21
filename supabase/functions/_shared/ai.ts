// Shared AI provider helpers for Supabase Edge Functions.
// Pure utility functions are exported without hard Deno dependencies so they can be unit-tested in Node/Vitest.

export const DEFAULT_CHAT_MODEL = 'google/gemini-3-flash-preview';
export const DEFAULT_IMAGE_MODEL = 'google/gemini-3.1-flash-image-preview';
export const DEFAULT_PREMIUM_IMAGE_MODEL = 'google/gemini-3-pro-image-preview';

export const MAX_MESSAGES_COUNT = 50;
export const MAX_MEMORIES_COUNT = 30;
export const MAX_MEMORY_LENGTH = 500;
export const MAX_SYSTEM_PROMPT_LENGTH = 16000;
export const MAX_IMAGE_PROMPT_LENGTH = 2000;
export const DEFAULT_REQUEST_TIMEOUT_MS = 60000;

export const ALLOWED_ASPECT_RATIOS = new Set(['1:1', '16:9', '9:16', '4:3', '3:4']);
export const ALLOWED_IMAGE_SIZES = new Set(['1K', '2K']);

export const DEFAULT_ALLOWED_MODELS = new Set([
  'google/gemini-3-flash-preview',
  'google/gemini-3-pro-preview',
  'google/gemini-2.5-flash-lite',
  'openai/gpt-5-mini',
  'openai/gpt-5.1',
  'openai/gpt-5-nano',
  'google/gemini-3-pro-image-preview',
  'google/gemini-3.1-flash-image-preview',
]);

export interface ProviderConfig {
  provider: 'openrouter' | 'onspace';
  keys: string[];
  baseUrl: string;
  headers: Record<string, string>;
}

export interface ParsedImageData {
  mimeType: string;
  extension: string;
  base64: string;
}

export interface EnvReader {
  get(key: string): string | undefined;
}

export function getErrorMessage(error: unknown, fallback = 'Internal server error'): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error.trim()) return error.trim();
  if (error && typeof error === 'object') {
    const record = error as { message?: unknown; error?: unknown };
    if (typeof record.message === 'string' && record.message.trim()) return record.message.trim();
    if (typeof record.error === 'string' && record.error.trim()) return record.error.trim();
  }
  return fallback;
}

export function normalizeAiErrorMessage(raw: string): string {
  let text = raw.trim();

  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === 'string') {
      text = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const record = parsed as { error?: unknown; message?: unknown };
      if (typeof record.error === 'string') {
        text = record.error;
      } else if (record.error && typeof record.error === 'object' && typeof (record.error as { message?: unknown }).message === 'string') {
        text = (record.error as { message: string }).message;
      } else if (typeof record.message === 'string') {
        text = record.message;
      }
    }
  } catch {
    // ignore non-JSON input
  }

  const normalized = text.replace(/^AI API error:\s*/i, '').trim().replace(/^['"]|['"]$/g, '');
  const lower = normalized.toLowerCase();

  if (
    lower.includes('insufficient balance') ||
    lower.includes('no balance') ||
    lower.includes('credit') ||
    lower.includes('quota exceeded')
  ) {
    return 'У провайдера AI закончились кредитные средства или баланс. Повторите попытку позже или пополните баланс.';
  }

  if (lower.includes('rate limit') || lower.includes('429')) {
    return 'Сервис AI временно перегружен. Повторите попытку позже.';
  }

  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('abort')) {
    return 'Сервис AI не ответил вовремя. Повторите попытку.';
  }

  return normalized || 'AI service error';
}

export function sanitizeMemories(memories: unknown): string[] {
  if (!Array.isArray(memories)) return [];
  return memories
    .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
    .slice(0, MAX_MEMORIES_COUNT)
    .map((item) => item.trim().slice(0, MAX_MEMORY_LENGTH));
}

export function isAllowedModel(model: string, allowedModelsEnv?: string): boolean {
  const configured = (allowedModelsEnv ?? '')
    .split(',')
    .map((m) => m.trim())
    .filter(Boolean);

  if (configured.length > 0) {
    return configured.includes(model);
  }
  return DEFAULT_ALLOWED_MODELS.has(model);
}

export function validateChatPayload(
  payload: unknown,
  allowedModelsEnv?: string
): {
  ok: true;
  data: {
    messages: Array<{ role: 'user' | 'assistant' | 'system'; content: unknown }>;
    systemPrompt: string;
    model: string;
    memories: string[];
    avatarUrl: string | null;
    visualState: string | null;
  };
} | { ok: false; error: string } {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid JSON body' };
  }

  const body = payload as Record<string, unknown>;
  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return { ok: false, error: 'messages must be a non-empty array' };
  }

  if (body.messages.length > MAX_MESSAGES_COUNT) {
    return { ok: false, error: `Too many messages (max ${MAX_MESSAGES_COUNT})` };
  }

  const validMessages: Array<{ role: 'user' | 'assistant' | 'system'; content: unknown }> = [];
  for (const msg of body.messages) {
    if (!msg || typeof msg !== 'object') {
      return { ok: false, error: 'Each message must be an object' };
    }
    const role = (msg as { role?: unknown }).role;
    const content = (msg as { content?: unknown }).content;
    if (role !== 'user' && role !== 'assistant' && role !== 'system') {
      return { ok: false, error: 'Invalid message role' };
    }
    if (typeof content !== 'string' && !Array.isArray(content)) {
      return { ok: false, error: 'Message content must be a string or content parts array' };
    }
    validMessages.push({ role, content });
  }

  const rawModel = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : DEFAULT_CHAT_MODEL;
  if (!isAllowedModel(rawModel, allowedModelsEnv)) {
    return { ok: false, error: `Model not allowed: ${rawModel}` };
  }

  const rawSystemPrompt = typeof body.systemPrompt === 'string' && body.systemPrompt.trim()
    ? body.systemPrompt.trim().slice(0, MAX_SYSTEM_PROMPT_LENGTH)
    : 'You are a helpful AI assistant.';

  const avatarUrl = typeof body.avatarUrl === 'string' && body.avatarUrl.startsWith('https://')
    ? body.avatarUrl
    : null;
  const visualState = typeof body.visualState === 'string' && body.visualState.trim()
    ? body.visualState.trim().slice(0, 2000)
    : null;

  return {
    ok: true,
    data: {
      messages: validMessages,
      systemPrompt: rawSystemPrompt,
      model: rawModel,
      memories: sanitizeMemories(body.memories),
      avatarUrl,
      visualState,
    },
  };
}

export function validateImagePayload(
  payload: unknown,
  allowedModelsEnv?: string
): {
  ok: true;
  data: {
    prompt: string;
    aspect_ratio: string;
    image_size: string;
    model: string;
  };
} | { ok: false; error: string } {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Invalid JSON body' };
  }

  const body = payload as Record<string, unknown>;
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt) {
    return { ok: false, error: 'Prompt is required' };
  }
  if (prompt.length > MAX_IMAGE_PROMPT_LENGTH) {
    return { ok: false, error: `Prompt too long (max ${MAX_IMAGE_PROMPT_LENGTH} characters)` };
  }

  const purpose = typeof body.purpose === 'string' ? body.purpose : 'chat';
  const defaultModel = purpose === 'wallpaper' || purpose === 'avatar'
    ? DEFAULT_PREMIUM_IMAGE_MODEL
    : DEFAULT_IMAGE_MODEL;
  const model = typeof body.model === 'string' && body.model.trim() ? body.model.trim() : defaultModel;

  if (!isAllowedModel(model, allowedModelsEnv)) {
    return { ok: false, error: `Model not allowed: ${model}` };
  }

  const aspectRatio = typeof body.aspect_ratio === 'string' && ALLOWED_ASPECT_RATIOS.has(body.aspect_ratio)
    ? body.aspect_ratio
    : '1:1';
  const imageSize = typeof body.image_size === 'string' && ALLOWED_IMAGE_SIZES.has(body.image_size)
    ? body.image_size
    : '1K';

  return {
    ok: true,
    data: {
      prompt,
      aspect_ratio: aspectRatio,
      image_size: imageSize,
      model,
    },
  };
}

export function mimeToExtension(mimeType: string): string {
  const normalized = mimeType.toLowerCase().split(';')[0].trim();
  switch (normalized) {
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'image/svg+xml':
      return 'svg';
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

export function parseImageDataUri(uri: string): ParsedImageData | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s.exec(uri.trim());
  if (!match) return null;
  const mimeType = match[1].toLowerCase();
  const base64 = match[2].trim();
  return {
    mimeType,
    extension: mimeToExtension(mimeType),
    base64,
  };
}

export function getProviderConfig(env: EnvReader): ProviderConfig {
  const openRouterKeys = (env.get('OPENROUTER_API_KEYS') ?? env.get('OPENROUTER_API_KEY') ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (openRouterKeys.length > 0) {
    return {
      provider: 'openrouter',
      keys: openRouterKeys,
      baseUrl: env.get('OPENROUTER_BASE_URL')?.trim() || 'https://openrouter.ai/api/v1',
      headers: {
        'HTTP-Referer': env.get('APP_URL')?.trim() || 'https://localhost',
        'X-Title': env.get('APP_NAME')?.trim() || 'NexusAI',
      },
    };
  }

  const legacyApiKey = env.get('ONSPACE_AI_API_KEY')?.trim();
  const legacyBaseUrl = env.get('ONSPACE_AI_BASE_URL')?.trim();

  if (!legacyApiKey || !legacyBaseUrl) {
    throw new Error('No AI provider configured');
  }

  return {
    provider: 'onspace',
    keys: [legacyApiKey],
    baseUrl: legacyBaseUrl,
    headers: {},
  };
}

export function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number = DEFAULT_REQUEST_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

let apiKeyRotationIndex = 0;

export async function callProvider(
  config: ProviderConfig,
  endpoint: string,
  requestBody: Record<string, unknown>,
  timeoutMs: number = DEFAULT_REQUEST_TIMEOUT_MS
): Promise<Response> {
  const keys = config.keys;
  let lastErrorText = '';

  const payload = config.provider === 'openrouter'
    ? { ...requestBody, provider: { allow_fallbacks: true } }
    : requestBody;

  for (let attempt = 0; attempt < keys.length; attempt += 1) {
    const keyIndex = (apiKeyRotationIndex + attempt) % keys.length;
    const apiKey = keys[keyIndex];

    const response = await fetchWithTimeout(
      `${config.baseUrl}${endpoint}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...config.headers,
        },
        body: JSON.stringify(payload),
      },
      timeoutMs
    );

    if (response.ok) {
      apiKeyRotationIndex = (keyIndex + 1) % keys.length;
      return response;
    }

    const errText = await response.text();
    lastErrorText = errText;

    const shouldRetry =
      response.status === 402 ||
      response.status === 429 ||
      response.status >= 500 ||
      /insufficient balance|no balance|credit|quota exceeded|rate limit/i.test(errText);

    if (!shouldRetry || attempt === keys.length - 1) {
      throw new Error(`AI API error: ${normalizeAiErrorMessage(errText)}`);
    }
  }

  throw new Error(`AI API error: ${normalizeAiErrorMessage(lastErrorText || 'Unknown AI error')}`);
}
