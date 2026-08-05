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

function normalizeAIErrorMessage(rawError: unknown): string {
  let text = '';

  if (typeof rawError === 'string') {
    text = rawError;
  } else if (rawError instanceof Error) {
    text = rawError.message;
  } else if (rawError && typeof rawError === 'object') {
    const maybeText = (rawError as { message?: unknown; error?: unknown }).message;
    const maybeError = (rawError as { error?: unknown }).error;
    text = typeof maybeText === 'string' ? maybeText : typeof maybeError === 'string' ? maybeError : '';
  }

  if (!text) {
    return 'Сервис AI временно недоступен.';
  }

  try {
    const parsed = JSON.parse(text);
    if (typeof parsed === 'string') {
      text = parsed;
    } else if (parsed && typeof parsed === 'object') {
      const nestedError = (parsed as { error?: unknown; message?: unknown }).error;
      const nestedMessage = (parsed as { message?: unknown }).message;
      text = typeof nestedError === 'string'
        ? nestedError
        : typeof nestedMessage === 'string'
          ? nestedMessage
          : text;
    }
  } catch {
    // ignore non-JSON text
  }

  const normalized = text.replace(/^AI API error:\s*/i, '').trim().replace(/^['"']|['"']$/g, '');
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

// Streaming chat — delivers tokens via callbacks as they arrive
export async function sendChatMessageStream(
  messages: ChatMessage[],
  systemPrompt: string,
  onChunk: (content: string) => void,
  onDone: () => void,
  onError: (error: string) => void,
  options?: {
    model?: string;
    memories?: string[];
    avatarUrl?: string | null;
    roleName?: string;
    visualState?: string | null;
  }
): Promise<void> {
  const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';

  let response: Response;
  try {
    response = await fetch(`${supabaseUrl}/functions/v1/ai-chat`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${supabaseAnonKey}`,
        apikey: supabaseAnonKey,
      },
      body: JSON.stringify({
        messages,
        systemPrompt,
        stream: true,
        model: options?.model,
        memories: options?.memories,
        avatarUrl: options?.avatarUrl,
        roleName: options?.roleName,
        visualState: options?.visualState,
      }),
    });
  } catch (e: unknown) {
    onError(normalizeAIErrorMessage(e));
    return;
  }

  if (!response.ok) {
    try {
      const errText = await response.text();
      onError(normalizeAIErrorMessage(errText));
    } catch {
      onError('Ошибка соединения с сервером');
    }
    return;
  }

  const processSseLine = (line: string): 'done' | null => {
    const trimmed = line.trim();
    if (!trimmed.startsWith('data: ')) return null;
    const raw = trimmed.slice(6);
    if (raw === '[DONE]') return 'done';
    try {
      const parsed = JSON.parse(raw) as { content?: string };
      if (parsed.content) onChunk(parsed.content);
    } catch {
      // skip malformed line
    }
    return null;
  };

  const reader = response.body?.getReader();

  if (reader) {
    const decoder = new TextDecoder();
    let buffer = '';
    let isDone = false;

    try {
      while (!isDone) {
        const { done: readDone, value } = await reader.read();
        if (readDone) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          if (processSseLine(line) === 'done') {
            isDone = true;
            break;
          }
        }
      }
    } catch (e: unknown) {
      onError(normalizeAIErrorMessage(e));
      return;
    } finally {
      reader.releaseLock();
    }
  } else {
    // Mobile fallback: wait for full response then parse all SSE lines
    try {
      const text = await response.text();
      for (const line of text.split('\n')) {
        if (processSseLine(line) === 'done') break;
      }
    } catch (e: unknown) {
      onError(normalizeAIErrorMessage(e));
      return;
    }
  }

  onDone();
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
Improve: character depth, behavioral rules, tone/voice consistency, sensory/emotional detail, no-restriction declarations.
Keep the core personality intact. Make it more vivid, specific, and powerful.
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
    return (data.content as string).trim();
  } catch {
    return '';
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
