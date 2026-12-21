export const DEFAULT_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
};

export function getCorsHeaders(
  req?: Request,
  allowedOriginsEnv?: string
): Record<string, string> {
  const configured = (allowedOriginsEnv ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (configured.length === 0) {
    return { ...DEFAULT_CORS_HEADERS };
  }

  const requestOrigin = req?.headers.get('origin')?.trim() ?? '';
  const matchedOrigin = configured.includes(requestOrigin) ? requestOrigin : configured[0];

  return {
    ...DEFAULT_CORS_HEADERS,
    'Access-Control-Allow-Origin': matchedOrigin,
    Vary: 'Origin',
  };
}
