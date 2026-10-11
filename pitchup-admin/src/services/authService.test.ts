import { describe, expect, it } from 'vitest'
import { ADMIN_PROFILE, jsonResponse, mockBackend } from '../test/helpers'
import { loginAsAdmin } from './authService'
import { getToken } from './tokenStorage'

describe('loginAsAdmin', () => {
  it('logs in an administrator: stores the token and returns the profile', async () => {
    const { calls } = mockBackend({
      'POST /auth/login': () => jsonResponse({ access_token: 'tok-admin' }),
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
    })
    const profile = await loginAsAdmin('alice@example.com', 'pw')
    expect(profile.name).toBe('Alice Admin')
    expect(getToken()).toBe('tok-admin')
    expect(calls[0].headers.Authorization).toBeUndefined() // login sends no token
    expect(calls[1].headers.Authorization).toBe('Bearer tok-admin')
  })

  it('rejects wrong credentials without storing anything or asking /admin/me', async () => {
    const { calls } = mockBackend({
      'POST /auth/login': () => jsonResponse({ message: 'Invalid credentials' }, 401),
    })
    await expect(loginAsAdmin('a@b.com', 'bad')).rejects.toMatchObject({
      kind: 'unauthorized',
      message: 'Invalid credentials',
    })
    expect(getToken()).toBeNull()
    expect(calls).toHaveLength(1)
  })

  it('discards the token of a NORMAL user (403 from /admin/me)', async () => {
    mockBackend({
      'POST /auth/login': () => jsonResponse({ access_token: 'tok-player' }),
      'GET /admin/me': () => jsonResponse({ message: 'Administrator access required' }, 403),
    })
    await expect(loginAsAdmin('pat@example.com', 'pw')).rejects.toMatchObject({
      kind: 'forbidden',
      message: expect.stringContaining('not an administrator'),
    })
    expect(getToken()).toBeNull()
  })

  it('shows the backend message for a suspended account (403 at login)', async () => {
    mockBackend({
      'POST /auth/login': () =>
        jsonResponse({ message: 'This account has been suspended. Please contact support.' }, 403),
    })
    await expect(loginAsAdmin('sam@example.com', 'pw')).rejects.toMatchObject({
      message: expect.stringContaining('suspended'),
    })
    expect(getToken()).toBeNull()
  })
})
