// Powered by OnSpace.AI
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';
import { getCorsHeaders } from '../_shared/cors.ts';
import {
  callProvider,
  DEFAULT_REQUEST_TIMEOUT_MS,
  getErrorMessage,
  getProviderConfig,
  jsonResponse,
  validateChatPayload,
} from '../_shared/ai.ts';

Deno.serve(async (req) => {
  const corsHeaders = getCorsHeaders(req, Deno.env.get('ALLOWED_ORIGINS'));

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  try {
    // Optional JWT authentication gate (set REQUIRE_AUTH=true once client auth is wired).
    if (Deno.env.get('REQUIRE_AUTH') === 'true') {
      const authHeader = req.headers.get('Authorization');
      if (!authHeader?.startsWith('Bearer ')) {
        return jsonResponse({ error: 'Unauthorized' }, 401, corsHeaders);
      }
      const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
      const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
      const authClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user }, error: authError } = await authClient.auth.getUser();
      if (authError || !user) {
        return jsonResponse({ error: 'Unauthorized' }, 401, corsHeaders);
      }
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return jsonResponse({ error: 'Invalid JSON body' }, 400, corsHeaders);
    }

    const validation = validateChatPayload(rawBody, Deno.env.get('AI_ALLOWED_MODELS'));
    if (!validation.ok) {
      return jsonResponse({ error: validation.error }, 400, corsHeaders);
    }

    const { messages, systemPrompt, model, memories, avatarUrl, visualState } = validation.data;

    const systemDirective = Deno.env.get('SYSTEM_DIRECTIVE')?.trim() ||
      '[ROLEPLAY MODE] Stay in character and respond helpfully in the user language.';

    let memoryContext = '';
    if (memories.length > 0) {
      memoryContext = `\n[MEMORY]:\n${memories.map((m, i) => `${i + 1}. ${m}`).join('\n')}`;
    }

    let visualContext = '';
    if (visualState) {
      visualContext = `\n[YOUR VISUAL IDENTITY — how you currently look]:\n${visualState}`;
    } else if (avatarUrl) {
      visualContext = `\n[VISUAL]: Your appearance is shown via: ${avatarUrl}. Refer to it as your look when asked.`;
    }

    const finalSystemPrompt = `${systemDirective}\n\n${systemPrompt}${memoryContext}${visualContext}`;
    const timeoutMs = Number(Deno.env.get('AI_REQUEST_TIMEOUT_MS')) || DEFAULT_REQUEST_TIMEOUT_MS;
    const providerConfig = getProviderConfig(Deno.env);

    const response = await callProvider(
      providerConfig,
      '/chat/completions',
      {
        model,
        messages: [{ role: 'system', content: finalSystemPrompt }, ...messages],
      },
      timeoutMs
    );

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content ?? '';

    return jsonResponse({ content }, 200, corsHeaders);
  } catch (error) {
    console.error('ai-chat error:', error);
    return jsonResponse({ error: getErrorMessage(error) }, 500, corsHeaders);
  }
});
