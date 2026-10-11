import { Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AdminLayout } from './components/layout/AdminLayout'
import { DashboardPlaceholderPage } from './pages/DashboardPlaceholderPage'
import { LoginPage } from './pages/LoginPage'
import { UsersPage } from './pages/UsersPage'
import { TeamsPage } from './pages/TeamsPage'
import { MatchRequestsPage } from './pages/MatchRequestsPage'
import { MatchesPage } from './pages/MatchesPage'
import { AnalyticsPage } from './pages/AnalyticsPage'

/** All routes. Kept separate from <BrowserRouter> so tests can use <MemoryRouter>. */
export function AppRoutes() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<ProtectedRoute />}>
          <Route element={<AdminLayout />}>
            <Route path="/" element={<DashboardPlaceholderPage />} />
            <Route path="/users" element={<UsersPage />} />
            <Route path="/teams" element={<TeamsPage />} />
            <Route path="/match-requests" element={<MatchRequestsPage />} />
            <Route path="/matches" element={<MatchesPage />} />
            <Route path="/analytics" element={<AnalyticsPage />} />
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  )
}
