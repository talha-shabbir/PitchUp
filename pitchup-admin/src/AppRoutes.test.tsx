import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from './AppRoutes'
import { getToken, setToken } from './services/tokenStorage'
import { ADMIN_PROFILE, jsonResponse, makeToken, mockBackend } from './test/helpers'

const DASHBOARD_DATA = {
  stats: {
    totalUsers: 3,
    totalTeams: 2,
    totalMatchRequests: 5,
    completedMatches: 1,
  },
  chart: [],
  recentActivity: [],
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('Email'), email)
  await user.type(screen.getByLabelText('Password'), password)
  await user.click(screen.getByRole('button', { name: /sign in/i }))
}

describe('admin login flow (fake backend)', () => {
  it('sends a logged-out visitor from a protected page to the login page', async () => {
    mockBackend({})
    renderAt('/')
    expect(await screen.findByRole('heading', { name: 'Admin login' })).toBeInTheDocument()
  })

  it('has no registration or sign-up link', async () => {
    mockBackend({})
    renderAt('/login')
    await screen.findByRole('heading', { name: 'Admin login' })
    expect(screen.queryAllByRole('link')).toHaveLength(0)
  })

  it('logs an administrator in and shows the protected page', async () => {
    mockBackend({
      'POST /auth/login': () => jsonResponse({ access_token: makeToken(3600) }),
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/dashboard': () => jsonResponse(DASHBOARD_DATA),
    })

    renderAt('/login')
    await fillAndSubmit('alice@example.com', 'secret')

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(getToken()).not.toBeNull()
  })

  it('shows "Invalid credentials" and stays on the login page', async () => {
    mockBackend({
      'POST /auth/login': () => jsonResponse({ message: 'Invalid credentials' }, 401),
    })

    renderAt('/login')
    await fillAndSubmit('alice@example.com', 'wrong')

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials')
    expect(screen.getByRole('heading', { name: 'Admin login' })).toBeInTheDocument()
  })

  it('blocks a normal player account and keeps no token', async () => {
    mockBackend({
      'POST /auth/login': () => jsonResponse({ access_token: makeToken(3600) }),
      'GET /admin/me': () => jsonResponse({ message: 'Administrator access required' }, 403),
    })

    renderAt('/login')
    await fillAndSubmit('pat@example.com', 'secret')

    expect(await screen.findByRole('alert')).toHaveTextContent(/not an administrator/i)
    expect(getToken()).toBeNull()
  })

  it('asks for both fields before calling the backend', async () => {
    const { fetchMock } = mockBackend({})
    renderAt('/login')

    await userEvent.setup().click(screen.getByRole('button', { name: /sign in/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/enter your email and password/i)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows a clear message when the backend is unreachable', async () => {
    const { fetchMock } = mockBackend({})
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    renderAt('/login')
    await fillAndSubmit('alice@example.com', 'secret')

    expect(await screen.findByRole('alert')).toHaveTextContent(/cannot reach the server/i)
  })
})

describe('session handling (fake backend)', () => {
  it('keeps you logged in after a refresh when the stored token is still valid', async () => {
    setToken(makeToken(3600))

    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/dashboard': () => jsonResponse(DASHBOARD_DATA),
    })

    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
  })

  it('goes to login without any request when the stored token is expired', async () => {
    setToken(makeToken(-60))
    const { fetchMock } = mockBackend({})

    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Admin login' })).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    expect(getToken()).toBeNull()
  })

  it('ends the session when the backend rejects the stored token (e.g. suspended)', async () => {
    setToken(makeToken(3600))

    mockBackend({
      'GET /admin/me': () => jsonResponse({ message: 'Unauthorized' }, 401),
    })

    renderAt('/')

    expect(await screen.findByText(/session has ended/i)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Admin login' })).toBeInTheDocument()
    expect(getToken()).toBeNull()
  })

  it('logs out: clears the token and returns to the login page', async () => {
    setToken(makeToken(3600))

    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/dashboard': () => jsonResponse(DASHBOARD_DATA),
    })

    renderAt('/')

    await screen.findByRole('heading', { name: 'Dashboard' })

    await userEvent.setup().click(screen.getByRole('button', { name: /log out/i }))

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Admin login' })).toBeInTheDocument()
    })

    expect(getToken()).toBeNull()
  })
})