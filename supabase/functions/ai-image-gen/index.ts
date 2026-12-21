// Powered by OnSpace.AI
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.0';
import { getCorsHeaders } from '../_shared/cors.ts';
import {
  callProvider,
  DEFAULT_REQUEST_TIMEOUT_MS,
  fetchWithTimeout,
  getErrorMessage,
  getProviderConfig,
  jsonResponse,
  mimeToExtension,
  parseImageDataUri,
  validateImagePayload,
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

    const validation = validateImagePayload(rawBody, Deno.env.get('AI_ALLOWED_MODELS'));
    if (!validation.ok) {
      return jsonResponse({ error: validation.error }, 400, corsHeaders);
    }

    const { prompt, aspect_ratio, image_size, model } = validation.data;
    const timeoutMs = Number(Deno.env.get('AI_REQUEST_TIMEOUT_MS')) || DEFAULT_REQUEST_TIMEOUT_MS;
    const providerConfig = getProviderConfig(Deno.env);

    const response = await callProvider(
      providerConfig,
      '/chat/completions',
      {
        model,
        modalities: ['image', 'text'],
        messages: [
          {
            role: 'system',
            content: 'You are a high-quality image generation AI. Generate the requested scene accurately and richly.',
          },
          { role: 'user', content: prompt },
        ],
        image_config: {
          aspect_ratio,
          image_size,
        },
      },
      timeoutMs
    );

    const data = await response.json();
    const rawImageUrl: string | null = data?.choices?.[0]?.message?.images?.[0]?.image_url?.url ?? null;
    const textContent: string = data?.choices?.[0]?.message?.content ?? '';

    if (!rawImageUrl) {
      return jsonResponse({ error: 'No image generated' }, 502, corsHeaders);
    }

    let contentType = 'image/png';
    let extension = 'png';
    let bytes: Uint8Array;

    const parsedDataUri = parseImageDataUri(rawImageUrl);
    if (parsedDataUri) {
      contentType = parsedDataUri.mimeType;
      extension = parsedDataUri.extension;
      bytes = Uint8Array.from(atob(parsedDataUri.base64), (c) => c.charCodeAt(0));
    } else if (/^https:\/\//i.test(rawImageUrl)) {
      const imgResp = await fetchWithTimeout(rawImageUrl, {}, timeoutMs);
      if (!imgResp.ok) {
        return jsonResponse({ imageUrl: rawImageUrl, textContent }, 200, corsHeaders);
      }
      contentType = imgResp.headers.get('content-type')?.split(';')[0].trim() || 'image/png';
      extension = mimeToExtension(contentType);
      bytes = new Uint8Array(await imgResp.arrayBuffer());
    } else {
      return jsonResponse({ error: 'Unsupported image format returned by provider' }, 502, corsHeaders);
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const fileName = `generated/${crypto.randomUUID()}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from('generated-images')
      .upload(fileName, bytes, {
        contentType,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError) {
      console.error('Upload error:', uploadError);
      return jsonResponse(
        { error: 'Failed to store generated image. Please try again.' },
        502,
        corsHeaders
      );
    }

    const { data: { publicUrl } } = supabase.storage
      .from('generated-images')
      .getPublicUrl(fileName);

    return jsonResponse({ imageUrl: publicUrl, textContent }, 200, corsHeaders);
  } catch (error) {
    console.error('ai-image-gen error:', error);
    return jsonResponse({ error: getErrorMessage(error) }, 500, corsHeaders);
  }
});
