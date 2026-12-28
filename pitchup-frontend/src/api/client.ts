import { API_URL } from '../config';
import { SESSION_EXPIRED_MESSAGE, endSession } from '../lib/session';
import { getToken } from '../storage/token';

/**
 * Thrown for any failed API call. Besides the message, it keeps the HTTP
 * status (e.g. 403) and the backend's optional `code` (e.g.
 * 'EMAIL_NOT_VERIFIED'), so screens can react to a specific error.
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

// Give up on a server that doesn't answer, instead of loading forever.
const TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 60_000;

/** fetch, plus reading the whole answer, within the time limit */
async function send(url: string, options: RequestInit, timeoutMs: number) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: abort.signal });
    return { response, text: await response.text() };
  } catch {
    throw new ApiError(
      abort.signal.aborted
        ? 'The server is taking too long. Please try again.'
        : "Can't reach the server. Check your internet connection.",
      0,
    );
  } finally {
    clearTimeout(timer);
  }
}

/** `timeoutMs` is for the few requests that are known to take longer. */
export async function apiClient(
  endpoint: string,
  options: RequestInit = {},
  timeoutMs = options.body instanceof FormData ? UPLOAD_TIMEOUT_MS : TIMEOUT_MS,
) {
  const token = await getToken();

  const { response, text } = await send(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      // for a file upload, fetch sets its own content type
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  }, timeoutMs);

  // An empty body means "nothing" (e.g. GET /team/mine for a user with no
  // team), so return null rather than {}: an empty object is truthy and
  // screens would treat it as real data.
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null; // not JSON (e.g. an HTML error page from a proxy)
  }

  // 401 with a token means our login is no longer valid. The /auth endpoints are
  // skipped because there a 401 means "wrong password".
  if (response.status === 401 && token && !endpoint.startsWith('/auth/')) {
    await endSession(token);
    throw new ApiError(SESSION_EXPIRED_MESSAGE, 401);
  }

  if (!response.ok) {
    // NestJS validation errors send `message` as a list of strings.
    const message = Array.isArray(data?.message) ? data.message[0] : data?.message;
    throw new ApiError(message || 'Something went wrong', response.status, data?.code);
  }

  return data;
}
