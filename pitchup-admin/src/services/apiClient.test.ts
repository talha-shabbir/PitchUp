import { beforeEach, describe, expect, it, vi } from 'vitest'
import { jsonResponse, mockBackend } from '../test/helpers'
import { ApiError, api, apiRequest, setUnauthorizedHandler } from './apiClient'
import { setToken } from './tokenStorage'

beforeEach(() => setUnauthorizedHandler(null))

describe('apiClient requests', () => {
  it('sends the Bearer token when logged in', async () => {
    setToken('tok123')
    const { calls } = mockBackend({ 'GET /admin/me': () => jsonResponse({ ok: true }) })
    await api.get('/admin/me')
    expect(calls[0].headers.Authorization).toBe('Bearer tok123')
  })

  it('does NOT send a token when auth is false (login)', async () => {
    setToken('tok123')
    const { calls } = mockBackend({ 'POST /auth/login': () => jsonResponse({ access_token: 'x' }) })
    await api.post('/auth/login', { email: 'a@b.com', password: 'p' }, { auth: false })
    expect(calls[0].headers.Authorization).toBeUndefined()
    expect(calls[0].headers['Content-Type']).toBe('application/json')
    expect(calls[0].body).toEqual({ email: 'a@b.com', password: 'p' })
  })

  it('builds the query string and skips empty values', async () => {
    const { calls } = mockBackend({ 'GET /admin/users': () => jsonResponse([]) })
    await api.get('/admin/users', { search: 'ali', status: '', page: 2, role: undefined })
    expect(calls[0].path).toBe('/admin/users?search=ali&page=2')
  })
})

describe('apiClient error handling', () => {
  it('turns NestJS validation arrays into one readable message (400 => validation)', async () => {
    mockBackend({
      'POST /x': () => jsonResponse({ statusCode: 400, message: ['email must be an email', 'password too short'] }, 400),
    })
    const error = await apiRequest('/x', { method: 'POST', body: {} }).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({
      status: 400,
      kind: 'validation',
      message: 'email must be an email. password too short',
    })
  })

  it.each([
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not-found'],
    [500, 'server'],
  ])('maps HTTP %i to kind "%s"', async (status, kind) => {
    mockBackend({ 'GET /x': () => jsonResponse({ message: 'nope' }, status) })
    await expect(api.get('/x')).rejects.toMatchObject({ status, kind, message: 'nope' })
  })

  it('survives a non-JSON error page (e.g. a proxy 502)', async () => {
    mockBackend({ 'GET /x': () => new Response('<html>Bad gateway</html>', { status: 502 }) })
    await expect(api.get('/x')).rejects.toMatchObject({ kind: 'server', message: expect.stringContaining('server') })
  })

  it('reports an unreachable server as kind "network"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    await expect(api.get('/x')).rejects.toMatchObject({ status: 0, kind: 'network' })
  })

  it('rethrows an aborted request unchanged', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new DOMException('aborted', 'AbortError')))
    await expect(api.get('/x')).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('calls the unauthorized handler on 401 ONLY when a token was sent', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    mockBackend({ 'GET /x': () => jsonResponse({ message: 'Unauthorized' }, 401) })

    await api.get('/x').catch(() => undefined) // no token stored
    expect(handler).not.toHaveBeenCalled()

    setToken('tok')
    await api.get('/x').catch(() => undefined) // token stored
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('does not call the unauthorized handler for 403', async () => {
    const handler = vi.fn()
    setUnauthorizedHandler(handler)
    setToken('tok')
    mockBackend({ 'GET /x': () => jsonResponse({ message: 'Forbidden' }, 403) })
    await api.get('/x').catch(() => undefined)
    expect(handler).not.toHaveBeenCalled()
  })
})
