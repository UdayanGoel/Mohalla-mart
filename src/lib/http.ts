export interface SafeJsonResult<T> {
  ok: boolean;
  status: number;
  isJson: boolean;
  data: T | null;
  rawText: string;
  errorMessage: string | null;
}

/**
 * Safely reads a Fetch Response and parses JSON only when the response actually
 * contains JSON (preventing crashes on HTML fallback pages or plain-text 404s
 * such as "The page could not be found").
 */
export async function safeParseJsonResponse<T = Record<string, unknown>>(
  res: Response
): Promise<SafeJsonResult<T>> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  let rawText = '';

  try {
    rawText = await res.text();
  } catch {
    return {
      ok: res.ok,
      status: res.status,
      isJson: false,
      data: null,
      rawText: '',
      errorMessage: `Unable to read server response (HTTP ${res.status}).`,
    };
  }

  const trimmed = rawText.trim();
  const looksLikeJson =
    contentType.includes('application/json') ||
    trimmed.startsWith('{') ||
    trimmed.startsWith('[');

  if (trimmed && looksLikeJson) {
    try {
      const parsed = JSON.parse(trimmed) as T;
      const apiError =
        parsed &&
        typeof parsed === 'object' &&
        'error' in parsed &&
        typeof (parsed as { error?: unknown }).error === 'string'
          ? (parsed as { error: string }).error
          : null;

      return {
        ok: res.ok,
        status: res.status,
        isJson: true,
        data: parsed,
        rawText,
        errorMessage: res.ok
          ? null
          : apiError || `Request failed (HTTP ${res.status}).`,
      };
    } catch {
      // Response claimed or started like JSON but was malformed; fall through.
    }
  }

  return {
    ok: res.ok,
    status: res.status,
    isJson: false,
    data: null,
    rawText,
    errorMessage:
      res.status === 404
        ? 'API endpoint is not available on this host (404).'
        : `Unexpected non-JSON response from server (HTTP ${res.status}).`,
  };
}
