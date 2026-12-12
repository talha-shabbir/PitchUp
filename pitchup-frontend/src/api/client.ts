import { API_URL } from '../config';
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

export async function apiClient(endpoint: string, options: RequestInit = {}) {
  const token = await getToken();

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    // NestJS validation errors send `message` as a list of strings.
    const message = Array.isArray(data.message) ? data.message[0] : data.message;
    throw new ApiError(message || 'Something went wrong', response.status, data.code);
  }

  return data;
}
