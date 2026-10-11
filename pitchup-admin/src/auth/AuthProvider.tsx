import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { setUnauthorizedHandler, ApiError } from '../services/apiClient'
import { fetchAdminProfile, loginAsAdmin, logoutAdmin } from '../services/authService'
import { clearToken, getToken, isTokenExpired } from '../services/tokenStorage'
import type { AdminProfile } from '../types/api'
import { AuthContext, type AuthContextValue, type AuthStatus } from './AuthContext'

const SESSION_ENDED_MESSAGE =
  'Your session has ended or the account is no longer active. Please log in again.'

export function AuthProvider({ children }: { children: ReactNode }) {
  // On first load: is there a token that could still be valid?
  const [status, setStatus] = useState<AuthStatus>(() => {
    const token = getToken()
    if (!token) return 'unauthenticated'
    if (isTokenExpired(token)) {
      clearToken()
      return 'unauthenticated'
    }
    return 'loading' // verify it with the backend below
  })
  const [admin, setAdmin] = useState<AdminProfile | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  // Verify a stored token with the backend (so a page refresh keeps you logged in).
  useEffect(() => {
    if (status !== 'loading') return
    const controller = new AbortController()

    fetchAdminProfile(controller.signal)
      .then((profile) => {
        setAdmin(profile)
        setStatus('authenticated')
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        clearToken()
        setAdmin(null)
        setNotice(error instanceof ApiError && error.kind === 'network' ? error.message : SESSION_ENDED_MESSAGE)
        setStatus('unauthenticated')
      })

    return () => controller.abort()
  }, [status])

  const logout = useCallback(() => {
    logoutAdmin()
    setAdmin(null)
    setNotice(null)
    setStatus('unauthenticated')
  }, [])

  // If ANY later request gets a 401, end the session and go to the login page.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearToken()
      setAdmin(null)
      setNotice(SESSION_ENDED_MESSAGE)
      setStatus('unauthenticated')
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const profile = await loginAsAdmin(email, password)
    setAdmin(profile)
    setNotice(null)
    setStatus('authenticated')
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ status, admin, notice, login, logout }),
    [status, admin, notice, login, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
