import { createContext } from 'react'
import type { AdminProfile } from '../types/api'

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated'

export interface AuthContextValue {
  status: AuthStatus
  admin: AdminProfile | null
  /** Message to show on the login page, e.g. "Your session has expired". */
  notice: string | null
  login: (email: string, password: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
