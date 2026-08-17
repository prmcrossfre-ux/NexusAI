// Powered by OnSpace.AI — TTS Edge Function
// Supports: Qwen TTS (voice presets + voice cloning), Gemini TTS (multi-voice)
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { corsHeaders } from '../_shared/cors.ts';

// ─── Qwen TTS voice roster ───────────────────────────────────────────────────
const QWEN_VOICES: Record<string, { id: string; label: string; lang: string }> = {
  'cherry':     { id: 'Cherry',     label: 'Cherry (EN Female)',   lang: 'en' },
  'ethan':      { id: 'Ethan',      label: 'Ethan (EN Male)',      lang: 'en' },
  'serena':     { id: 'Serena',     label: 'Serena (EN Female)',   lang: 'en' },
  'chelsie':    { id: 'Chelsie',    label: 'Chelsie (EN Female)',  lang: 'en' },
  'dylan':      { id: 'Dylan',      label: 'Dylan (EN Male)',      lang: 'en' },
  'zhiyu':      { id: 'Zhiyu',      label: 'Zhiyu (ZH Female)',    lang: 'zh' },
  'longhua':    { id: 'Longhua',    label: 'Longhua (ZH Male)',    lang: 'zh' },
  'loongstella':{ id: 'Loongstella',label: 'Loongstella (ZH F)',  lang: 'zh' },
  'longxiang':  { id: 'Longxiang',  label: 'Longxiang (ZH Male)', lang: 'zh' },
  'longcheng':  { id: 'Longcheng',  label: 'Longcheng (ZH Male)', lang: 'zh' },
};

// ─── Gemini TTS voice roster ─────────────────────────────────────────────────
// All 30 named voices from Gemini 2.5 TTS
const GEMINI_VOICES: Record<string, { label: string; gender: string }> = {
  'Zephyr':    { label: 'Zephyr (Bright)',    gender: 'F' },
  'Puck':      { label: 'Puck (Upbeat)',      gender: 'M' },
  'Charon':    { label: 'Charon (Informative)',gender: 'M' },
  'Kore':      { label: 'Kore (Firm)',        gender: 'F' },
  'Fenrir':    { label: 'Fenrir (Excitable)', gender: 'M' },
  'Leda':      { label: 'Leda (Youthful)',    gender: 'F' },
  'Orus':      { label: 'Orus (Firm)',        gender: 'M' },
  'Aoede':     { label: 'Aoede (Breezy)',     gender: 'F' },
  'Callirrhoe':{ label: 'Callirrhoe (Easy-going)', gender: 'F' },
  'Autonoe':   { label: 'Autonoe (Bright)',   gender: 'F' },
  'Enceladus': { label: 'Enceladus (Breathy)',gender: 'M' },
  'Iapetus':   { label: 'Iapetus (Clear)',    gender: 'M' },
  'Umbriel':   { label: 'Umbriel (Easy-going)',gender: 'M' },
  'Algieba':   { label: 'Algieba (Smooth)',   gender: 'M' },
  'Despina':   { label: 'Despina (Smooth)',   gender: 'F' },
  'Erinome':   { label: 'Erinome (Clear)',    gender: 'F' },
  'Algenib':   { label: 'Algenib (Gravelly)', gender: 'M' },
  'Rasalgethi':{ label: 'Rasalgethi (Informative)', gender: 'M' },
  'Laomedeia': { label: 'Laomedeia (Upbeat)', gender: 'F' },
  'Achernar':  { label: 'Achernar (Soft)',    gender: 'F' },
  'Alnilam':   { label: 'Alnilam (Firm)',     gender: 'M' },
  'Schedar':   { label: 'Schedar (Even)',     gender: 'F' },
  'Gacrux':    { label: 'Gacrux (Mature)',    gender: 'M' },
  'Pulcherrima':{ label: 'Pulcherrima (Forward)', gender: 'F' },
  'Achird':    { label: 'Achird (Friendly)',  gender: 'F' },
  'Zubenelgenubi':{ label: 'Zubenelgenubi (Casual)', gender: 'M' },
  'Vindemiatrix':{ label: 'Vindemiatrix (Gentle)', gender: 'F' },
  'Sadatoni':  { label: 'Sadatoni (Soothing)',gender: 'M' },
  'Sulafat':   { label: 'Sulafat (Warm)',     gender: 'M' },
  'Zaniah':    { label: 'Zaniah (Warm)',      gender: 'F' },
};

function getQwenConfig() {
  const apiKey = Deno.env.get('ONSPACE_AI_API_KEY')?.trim();
  const baseUrl = Deno.env.get('ONSPACE_AI_BASE_URL')?.trim();
  if (!apiKey || !baseUrl) throw new Error('OnSpace AI not configured');
  return { apiKey, baseUrl };
}

function getGeminiConfig() {
  const apiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!apiKey) throw new Error('GEMINI_API_KEY not set');
  return { apiKey };
}

// ─── Qwen TTS via OpenRouter-compatible endpoint ──────────────────────────────
async function qwenTTS(opts: {
  text: string;
  voice: string;
  speed?: number;
  voiceCloneUrl?: string;
  voicePrompt?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const { apiKey, baseUrl } = getQwenConfig();

  const voiceId = QWEN_VOICES[opts.voice.toLowerCase()]?.id ?? opts.voice ?? 'Cherry';

  const requestBody: Record<string, unknown> = {
    model: 'qwen/qwen-tts-latest',
    input: opts.text,
    voice: voiceId,
    response_format: 'mp3',
    speed: opts.speed ?? 1.0,
  };

  // Voice cloning: attach reference audio url
  if (opts.voiceCloneUrl) {
    requestBody['reference_audio'] = opts.voiceCloneUrl;
  }

  // Voice sound prompt (stylistic instruction)
  if (opts.voicePrompt) {
    requestBody['voice_prompt'] = opts.voicePrompt;
  }

  const response = await fetch(`${baseUrl}/audio/speech`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Qwen TTS error: ${errText}`);
  }

  const arrayBuffer = await response.arrayBuffer();
  const uint8 = new Uint8Array(arrayBuffer);
  let binary = '';
  for (let i = 0; i < uint8.length; i++) binary += String.fromCharCode(uint8[i]);
  const audioBase64 = btoa(binary);

  return { audioBase64, mimeType: 'audio/mp3' };
}

// ─── Gemini TTS via Google Generative Language API ────────────────────────────
async function geminiTTS(opts: {
  text: string;
  voice: string;
  stylePrompt?: string;
  speed?: number;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const { apiKey } = getGeminiConfig();

  const voiceName = opts.voice && GEMINI_VOICES[opts.voice] ? opts.voice : 'Zephyr';

  // Build the request for Gemini TTS
  // Gemini TTS uses the text_to_speech capability via generateContent
  const requestBody: Record<string, unknown> = {
    contents: [
      {
        parts: [
          {
            text: opts.stylePrompt
              ? `[Speaking style: ${opts.stylePrompt}]\n\n${opts.text}`
              : opts.text,
          },
        ],
      },
    ],
    generationConfig: {
      responseModalities: ['AUDIO'],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: {
            voiceName,
          },
        },
      },
    },
  };

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody),
    }
  );

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Gemini TTS error: ${errText}`);
  }

  const data = await response.json();
  const inlineData = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;

  if (!inlineData?.data) {
    throw new Error('Gemini TTS: no audio data in response');
  }

  return {
    audioBase64: inlineData.data,
    mimeType: inlineData.mimeType || 'audio/wav',
  };
}

// ─── Upload audio to Supabase storage ─────────────────────────────────────────
async function uploadAudioToStorage(
  audioBase64: string,
  mimeType: string,
  filename: string
): Promise<string> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

  // Convert base64 to binary
  const binaryStr = atob(audioBase64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

  const ext = mimeType.includes('mp3') ? 'mp3' : mimeType.includes('wav') ? 'wav' : 'mp3';
  const path = `tts/${filename}.${ext}`;

  const uploadResponse = await fetch(`${supabaseUrl}/storage/v1/object/generated-images/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': mimeType,
      'x-upsert': 'true',
    },
    body: bytes,
  });

  if (!uploadResponse.ok) {
    const err = await uploadResponse.text();
    throw new Error(`Storage upload error: ${err}`);
  }

  return `${supabaseUrl}/storage/v1/object/public/generated-images/${path}`;
}

// ─── Main handler ─────────────────────────────────────────────────────────────
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const body = await req.json();
    const {
      action,              // 'synthesize' | 'list_voices'
      text,
      provider,            // 'qwen' | 'gemini'
      voice,               // voice ID
      speed,               // 0.5–2.0
      stylePrompt,         // Gemini style prompt
      voiceCloneUrl,       // Qwen voice clone reference URL
      voicePrompt,         // Qwen voice style instruction
      cacheKey,            // optional: for deduplication (messageId)
    } = body;

    // ── list_voices action ──
    if (action === 'list_voices') {
      return new Response(
        JSON.stringify({
          qwen: Object.entries(QWEN_VOICES).map(([id, v]) => ({ id, label: v.label, lang: v.lang })),
          gemini: Object.entries(GEMINI_VOICES).map(([id, v]) => ({ id, label: v.label, gender: v.gender })),
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // ── synthesize action ──
    if (!text?.trim()) {
      return new Response(JSON.stringify({ error: 'text is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Truncate to 800 chars max (TTS quality degrades on long texts)
    const inputText = text.trim().slice(0, 800);
    const selectedProvider = provider === 'gemini' ? 'gemini' : 'qwen';

    let audioBase64: string;
    let mimeType: string;

    if (selectedProvider === 'gemini') {
      ({ audioBase64, mimeType } = await geminiTTS({
        text: inputText,
        voice: voice ?? 'Zephyr',
        stylePrompt,
        speed,
      }));
    } else {
      ({ audioBase64, mimeType } = await qwenTTS({
        text: inputText,
        voice: voice ?? 'Cherry',
        speed,
        voiceCloneUrl,
        voicePrompt,
      }));
    }

    // Upload to storage if cacheKey provided (for persistent message audio)
    let audioUrl: string | null = null;
    if (cacheKey) {
      try {
        audioUrl = await uploadAudioToStorage(audioBase64, mimeType, cacheKey);
      } catch (e) {
        console.error('Upload failed, returning base64:', e);
      }
    }

    return new Response(
      JSON.stringify({ audioBase64, mimeType, audioUrl }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error: any) {
    console.error('TTS error:', error);
    return new Response(
      JSON.stringify({ error: error.message || 'TTS failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
