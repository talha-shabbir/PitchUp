import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './useAuth'

/**
 * Wraps pages that need a logged-in administrator.
 * NOTE: this only improves the experience. Real protection is on the backend:
 * every admin API route rejects non-admins, whatever this website does.
 */
export function ProtectedRoute() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <p role="status" style={{ padding: '2rem' }}>Checking your session…</p>
  }
  if (status === 'unauthenticated') {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  return <Outlet />
}
