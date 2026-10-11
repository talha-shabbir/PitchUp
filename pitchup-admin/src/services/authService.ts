import type { AdminProfile, LoginResponse } from '../types/api'
import { ApiError, api } from './apiClient'
import { clearToken, setToken } from './tokenStorage'

/** Asks the backend who the current token belongs to (admins only). */
export function fetchAdminProfile(signal?: AbortSignal): Promise<AdminProfile> {
  return api.get<AdminProfile>('/admin/me', undefined, signal)
}

/**
 * Admin login in two steps (there is no public admin registration):
 *  1. POST /auth/login with email + password -> token (the same endpoint the mobile app uses).
 *  2. GET /admin/me with that token -> succeeds only for administrators.
 * If step 2 fails (not an admin, suspended, ...) the token is thrown away.
 */
export async function loginAsAdmin(email: string, password: string): Promise<AdminProfile> {
  const { access_token } = await api.post<LoginResponse>(
    '/auth/login',
    { email, password },
    { auth: false },
  )

  setToken(access_token)
  try {
    const profile = await fetchAdminProfile()
    if (!profile.isAdmin) {
      throw new ApiError('This account is not an administrator.', 403, 'forbidden')
    }
    return profile
  } catch (error) {
    clearToken()
    if (error instanceof ApiError && error.kind === 'forbidden') {
      throw new ApiError(
        'This account is not an administrator. Administrator access is granted by the PitchUp team.',
        403,
        'forbidden',
      )
    }
    throw error
  }
}

export function logoutAdmin(): void {
  clearToken()
}
