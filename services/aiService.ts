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

export async function sendChatMessage(
  messages: ChatMessage[],
  systemPrompt: string,
  model?: string,
  memories?: string[],
  avatarUrl?: string | null,
  roleName?: string
): Promise<AIResponse> {
  const supabase = getSupabaseClient();

  const { data, error } = await supabase.functions.invoke('ai-chat', {
    body: { messages, systemPrompt, stream: false, model, memories, avatarUrl, roleName },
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
    return { content: '', error: errorMessage };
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
    return { imageUrl: '', error: errorMessage };
  }

  return {
    imageUrl: data?.imageUrl ?? '',
    textContent: data?.textContent,
  };
}

// Enhance image prompt with artistic details for better quality
export async function enhanceImagePrompt(rawPrompt: string): Promise<string> {
  const enhanceSystem = `You are a professional prompt engineer for AI image generation.
Your job: take the user's raw idea and return ONE enhanced prompt (max 120 words) that adds:
- Artistic style (e.g. digital art, photorealism, oil painting, cinematic)
- Lighting (e.g. dramatic rim lighting, golden hour, neon glow, soft diffused light)
- Composition details (e.g. close-up portrait, wide shot, rule of thirds)
- Quality boosters (e.g. ultra-detailed, 8K, masterpiece, sharp focus)
- Atmosphere / mood
Return ONLY the enhanced prompt text, nothing else. No explanations. No labels.`;

  try {
    const result = await sendChatMessage(
      [{ role: 'user', content: `Enhance this image prompt: ${rawPrompt}` }],
      enhanceSystem
    );
    if (result.error || !result.content.trim()) return rawPrompt;
    return result.content.trim();
  } catch {
    return rawPrompt;
  }
}

// Detect if user wants to generate an image from text
export function detectImageRequest(text: string): string | null {
  const lowerText = text.toLowerCase();
  const triggers = [
    'нарисуй', 'сгенерируй', 'создай изображение', 'покажи картинку',
    'draw', 'generate image', 'create image', 'show me a picture',
    'нарисуй мне', 'покажи мне', 'изображение', '/image', '/img',
  ];

  for (const trigger of triggers) {
    if (lowerText.includes(trigger)) {
      return text;
    }
  }
  return null;
}
