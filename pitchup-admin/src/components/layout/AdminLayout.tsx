import React, { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../../auth/useAuth'
import './AdminLayout.css'

export const AdminLayout: React.FC = () => {
  const { admin, logout } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const navItems = [
    { to: '/', label: 'Dashboard', icon: '📊', end: true },
    { to: '/users', label: 'Users', icon: '👥' },
    { to: '/teams', label: 'Teams', icon: '🛡️' },
    { to: '/match-requests', label: 'Match Requests', icon: '📋' },
    { to: '/matches', label: 'Matches', icon: '🏏' },
    { to: '/analytics', label: 'Analytics', icon: '📈' },
  ]

  const closeMobileMenu = () => setMobileMenuOpen(false)

  return (
    <div className="admin-shell">
      {/* Mobile Backdrop */}
      {mobileMenuOpen && (
        <div
          className="admin-mobile-backdrop"
          onClick={closeMobileMenu}
          aria-hidden="true"
        />
      )}

      {/* Sidebar Navigation */}
      <aside className={`admin-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
        <div className="admin-brand">
          <span className="brand-logo" aria-hidden="true">🏏</span>
          <div className="brand-text">
            <h2>PitchUp</h2>
            <span className="brand-badge">ADMIN</span>
          </div>
        </div>

        <nav className="admin-nav" aria-label="Main Navigation">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `admin-nav-item ${isActive ? 'active' : ''}`
              }
              onClick={closeMobileMenu}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="admin-user-section">
          <div className="user-profile-badge">
            <div className="user-avatar" aria-hidden="true">
              {admin?.name?.charAt(0).toUpperCase() ?? 'A'}
            </div>
            <div className="user-info">
              <span className="user-name">{admin?.name ?? 'Administrator'}</span>
              <span className="user-email">{admin?.email ?? 'admin@pitchup.pk'}</span>
            </div>
          </div>
          <button
            type="button"
            className="admin-logout-btn"
            onClick={logout}
            title="Log out of admin session"
          >
            <span>Log out</span>
            <span aria-hidden="true">🚪</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="admin-main-wrap">
        <header className="admin-topbar">
          <button
            type="button"
            className="mobile-hamburger"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle navigation menu"
          >
            ☰
          </button>
          <div className="topbar-status">
            <span className="status-indicator online" />
            <span className="status-text">Production API Connected</span>
          </div>
        </header>

        <main className="admin-main-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
