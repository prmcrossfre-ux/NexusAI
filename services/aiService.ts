// Powered by OnSpace.AI
import { getSupabaseClient } from '@/template/core';
import { FunctionsHttpError } from '@supabase/supabase-js';

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AIResponse {
  content: string;
  error?: string;
}

export interface ImageResponse {
  imageUrl: string;
  textContent?: string;
  error?: string;
}

export function normalizeAIErrorMessage(rawError: unknown): string {
  let text = '';

  if (typeof rawError === 'string') {
    text = rawError;
  } else if (rawError instanceof Error) {
    text = rawError.message;
  } else if (rawError && typeof rawError === 'object') {
    const record = rawError as { message?: unknown; error?: unknown };
    if (typeof record.message === 'string') {
      text = record.message;
    } else if (typeof record.error === 'string') {
      text = record.error;
    }
  }

  if (!text) {
    return 'Сервис AI временно недоступен.';
  }

  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === 'string') {
      text = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const record = parsed as { error?: unknown; message?: unknown };
      if (typeof record.error === 'string') {
        text = record.error;
      } else if (
        record.error &&
        typeof record.error === 'object' &&
        typeof (record.error as { message?: unknown }).message === 'string'
      ) {
        text = (record.error as { message: string }).message;
      } else if (typeof record.message === 'string') {
        text = record.message;
      }
    }
  } catch {
    // ignore non-JSON text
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

  return normalized || 'Сервис AI временно недоступен.';
}

export async function sendChatMessage(
  messages: ChatMessage[],
  systemPrompt: string,
  model?: string,
  memories?: string[],
  avatarUrl?: string | null,
  roleName?: string,
  visualState?: string | null
): Promise<AIResponse> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.functions.invoke('ai-chat', {
    body: { messages, systemPrompt, stream: false, model, memories, avatarUrl, roleName, visualState },
  });

  if (error) {
    let errorMessage = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const textContent = await error.context?.text();
        errorMessage = textContent || error.message;
      } catch {
        // ignore
      }
    }
    return { content: '', error: normalizeAIErrorMessage(errorMessage) };
  }

  return { content: data?.content ?? '' };
}

export async function generateImage(
  prompt: string,
  options?: { aspect_ratio?: string; image_size?: string; model?: string; purpose?: string }
): Promise<ImageResponse> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.functions.invoke('ai-image-gen', {
    body: { prompt, ...options },
  });

  if (error) {
    let errorMessage = error.message;
    if (error instanceof FunctionsHttpError) {
      try {
        const textContent = await error.context?.text();
        errorMessage = textContent || error.message;
      } catch {
        // ignore
      }
    }
    return { imageUrl: '', error: normalizeAIErrorMessage(errorMessage) };
  }

  return {
    imageUrl: data?.imageUrl ?? '',
    textContent: data?.textContent,
  };
}

// Enhance image prompt with artistic details for better quality
export async function enhanceImagePrompt(rawPrompt: string): Promise<string> {
  const enhanceSystem = `You are a professional prompt engineer for AI image generation.
Take the user's raw idea and return ONE enhanced prompt (max 120 words) adding:
- Artistic style, lighting, composition details, quality boosters, atmosphere.
Return ONLY the enhanced prompt text, nothing else.`;

  try {
    const result = await sendChatMessage(
      [{ role: 'user', content: `Enhance: ${rawPrompt}` }],
      enhanceSystem,
      'google/gemini-2.5-flash-lite'
    );
    if (result.error || !result.content.trim()) return rawPrompt;
    return result.content.trim();
  } catch {
    return rawPrompt;
  }
}

// AI-powered prompt optimizer for agent system prompts
export async function optimizeAgentPrompt(rawPrompt: string, agentName: string): Promise<string> {
  const optimizerSystem = `You are an expert at crafting AI persona system prompts for roleplay and companion AI.
Your task: rewrite and optimize the given system prompt to be maximally effective, immersive, and detailed.
Improve: character depth, behavioral rules, tone/voice consistency, and sensory/emotional detail.
Keep the core personality intact. Make it more vivid, specific, and coherent.
Output ONLY the optimized system prompt text. No labels, no explanations.`;

  try {
    const result = await sendChatMessage(
      [{ role: 'user', content: `Agent name: "${agentName}"\n\nOptimize this system prompt:\n\n${rawPrompt}` }],
      optimizerSystem,
      'google/gemini-2.5-flash-lite'
    );
    if (result.error || !result.content.trim()) return rawPrompt;
    return result.content.trim();
  } catch {
    return rawPrompt;
  }
}

// Analyze agent avatar image to build a detailed visual state description
export async function analyzeAgentAvatar(imageUrl: string, agentName: string): Promise<string> {
  const supabase = getSupabaseClient();

  try {
    const { data, error } = await supabase.functions.invoke('ai-chat', {
      body: {
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image_url',
                image_url: { url: imageUrl },
              },
              {
                type: 'text',
                text: `Analyze this image which is the visual representation/avatar of an AI character named "${agentName}". 
Provide a detailed, immersive visual description covering:
- Physical appearance (face, hair, eyes, skin, build if visible)
- Clothing, accessories, style
- Color palette and dominant colors
- Mood, atmosphere, and aesthetic
- Any unique visual markers or distinctive features
Write in second person ("You appear as...", "Your look is..."). 
This description will be injected into the AI's self-awareness. Be vivid and specific. Max 200 words.`,
              },
            ],
          },
        ],
        systemPrompt: 'You are a precise visual analyst. Describe images with rich, specific detail for AI self-awareness purposes.',
        model: 'google/gemini-3-flash-preview',
      },
    });

    if (error || !data?.content) return '';
    return data.content.trim();
  } catch {
    return '';
  }
}

const IMAGE_COMMAND_RE = /^\s*\/(?:image|img)(?:\s+(.+))?$/i;
const IMAGE_INTENT_PATTERNS: RegExp[] = [
  /^\s*нарисуй(?:\s+мне)?(?:\s+|$)/i,
  /^\s*сгенерируй(?:\s+(?:мне\s+)?(?:картинку|изображение|арт|фото))?(?:\s+|$)/i,
  /^\s*создай\s+изображение(?:\s+|$)/i,
  /^\s*покажи\s+(?:мне\s+)?картинку(?:\s+|$)/i,
  /\b(?:draw\s+(?:me\s+)?a|draw\s+an|draw\s+the)\b/i,
  /^\s*draw(?:\s+|$)/i,
  /\b(?:generate|create)\s+(?:an?\s+)?(?:image|picture|illustration|art|artwork)\b/i,
  /\bshow\s+me\s+(?:a\s+)?picture\b/i,
];

/**
 * Detect explicit image-generation intent without matching unrelated words
 * like "drawback", "withdraw", "redraw", or "опиши это изображение".
 */
export function detectImageRequest(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const cmdMatch = IMAGE_COMMAND_RE.exec(trimmed);
  if (cmdMatch) {
    return cmdMatch[1]?.trim() || trimmed;
  }

  for (const pattern of IMAGE_INTENT_PATTERNS) {
    if (pattern.test(trimmed)) {
      return trimmed;
    }
  }
  return null;
}
