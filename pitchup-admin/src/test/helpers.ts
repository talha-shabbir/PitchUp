import { vi } from 'vitest'

/** Builds a fake (unsigned) JWT whose `exp` is `secondsFromNow` seconds away. */
export function makeToken(secondsFromNow: number): string {
  const b64 = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  const exp = Math.floor(Date.now() / 1000) + secondsFromNow
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp })}.fake-signature`
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

export interface RecordedCall {
  method: string
  path: string
  headers: Record<string, string>
  body: unknown
}

type Handler = (call: RecordedCall) => Response | Promise<Response>

/**
 * Replaces the browser's fetch with a fake backend.
 * routes look like: { 'POST /auth/login': () => jsonResponse({...}) }
 * Any request without a matching route fails the test loudly.
 */
export function mockBackend(routes: Record<string, Handler>) {
  const calls: RecordedCall[] = []
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const url = new URL(String(input))
    const call: RecordedCall = {
      method: init.method ?? 'GET',
      path: url.pathname + url.search,
      headers: (init.headers ?? {}) as Record<string, string>,
      body: typeof init.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
    }
    calls.push(call)
    const handler = routes[`${call.method} ${url.pathname}`]
    if (!handler) throw new Error(`Unexpected request: ${call.method} ${url.pathname}`)
    return handler(call)
  })
  vi.stubGlobal('fetch', fetchMock)
  return { calls, fetchMock }
}

export const ADMIN_PROFILE = {
  id: 'a1',
  name: 'Alice Admin',
  email: 'alice@example.com',
  isAdmin: true,
  createdAt: '2026-01-01T00:00:00.000Z',
}
