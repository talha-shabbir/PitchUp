import { API_BASE_URL } from '../config/env'
import { getToken } from './tokenStorage'

/**
 * The single place that talks to the PitchUp backend.
 * Every page uses this instead of calling fetch() directly, so that
 * the base URL, the login token and error handling are all handled once.
 */

export type ApiErrorKind =
  | 'network' // server unreachable / CORS / offline
  | 'unauthorized' // 401: not logged in, token expired, or account suspended
  | 'forbidden' // 403: logged in but not allowed
  | 'not-found' // 404
  | 'validation' // 400: backend rejected the input
  | 'server' // 5xx
  | 'unknown'

export class ApiError extends Error {
  status: number // 0 when no HTTP response was received
  kind: ApiErrorKind

  constructor(message: string, status: number, kind: ApiErrorKind) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.kind = kind
  }
}

type QueryValue = string | number | boolean | undefined | null

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'
  body?: unknown
  query?: Record<string, QueryValue>
  /** Send the login token (default true). Login itself sets this to false. */
  auth?: boolean
  signal?: AbortSignal
}

// AuthContext registers a function here that logs the user out when the
// backend says the session is no longer valid.
let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const url = new URL(`${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      // Skip empty values so "no filter selected" is not sent to the backend.
      if (value === undefined || value === null || value === '') continue
      url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

function kindFromStatus(status: number): ApiErrorKind {
  if (status === 400) return 'validation'
  if (status === 401) return 'unauthorized'
  if (status === 403) return 'forbidden'
  if (status === 404) return 'not-found'
  if (status >= 500) return 'server'
  return 'unknown'
}

// NestJS errors look like { statusCode, message: string | string[], error }.
function messageFromBody(body: unknown, status: number): string {
  if (body && typeof body === 'object' && 'message' in body) {
    const message = (body as { message: unknown }).message
    if (typeof message === 'string' && message) return message
    if (Array.isArray(message) && message.length > 0) return message.join('. ')
  }
  if (status === 401) return 'Your session is not valid. Please log in again.'
  if (status === 403) return 'You do not have permission to do this.'
  if (status === 404) return 'The requested item was not found.'
  if (status >= 500) return 'The server had a problem. Please try again.'
  return 'Something went wrong.'
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null // not JSON (for example an HTML error page)
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, query, auth = true, signal } = options

  const headers: Record<string, string> = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const token = auth ? getToken() : null
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(buildUrl(path, query), {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal,
    })
  } catch (error) {
    // A cancelled request is not an error the user needs to see.
    if (error instanceof DOMException && error.name === 'AbortError') throw error
    throw new ApiError(
      'Cannot reach the server. Check that the backend is running and the API address is correct.',
      0,
      'network',
    )
  }

  const data = await readJson(response)

  if (!response.ok) {
    // 401 on a request that carried a token => the session is over.
    if (response.status === 401 && token && unauthorizedHandler) {
      unauthorizedHandler()
    }
    throw new ApiError(
      messageFromBody(data, response.status),
      response.status,
      kindFromStatus(response.status),
    )
  }

  return data as T
}

export const api = {
  get: <T>(path: string, query?: Record<string, QueryValue>, signal?: AbortSignal) =>
    apiRequest<T>(path, { method: 'GET', query, signal }),
  post: <T>(path: string, body?: unknown, options: Omit<RequestOptions, 'method' | 'body'> = {}) =>
    apiRequest<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown) => apiRequest<T>(path, { method: 'PATCH', body }),
}
