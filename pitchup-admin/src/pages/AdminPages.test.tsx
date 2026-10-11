import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../AppRoutes'
import { setToken } from '../services/tokenStorage'
import { ADMIN_PROFILE, jsonResponse, makeToken, mockBackend } from '../test/helpers'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  )
}

describe('Admin Panel Management Screens (authenticated)', () => {
  it('renders sidebar navigation links correctly', async () => {
    setToken(makeToken(3600))
    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/dashboard': () =>
        jsonResponse({
          stats: { totalUsers: 5, totalTeams: 3, totalMatchRequests: 2, completedMatches: 1 },
          chart: [],
          recentActivity: [],
        }),
    })

    renderAt('/')

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /users/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /teams/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /match requests/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /matches/i })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /analytics/i })).toBeInTheDocument()
  })

  it('renders the Users page with table data and status badge', async () => {
    setToken(makeToken(3600))
    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/users': () =>
        jsonResponse({
          items: [
            {
              id: 'u-1',
              name: 'Babar Azam',
              email: 'babar@example.com',
              isAdmin: false,
              status: 'ACTIVE',
              role: 'BATSMAN',
              city: 'Lahore',
              createdAt: '2026-02-01T00:00:00Z',
              _count: { teamsAsCaptain: 1 },
            },
          ],
          total: 1,
          page: 1,
          limit: 15,
          totalPages: 1,
        }),
    })

    renderAt('/users')

    expect(await screen.findByRole('heading', { name: 'User Management' })).toBeInTheDocument()
    expect(await screen.findByText('Babar Azam')).toBeInTheDocument()
    expect(screen.getByText('babar@example.com')).toBeInTheDocument()
    expect(screen.getByText('ACTIVE')).toBeInTheDocument()
  })

  it('renders the Teams page with captain and format data', async () => {
    setToken(makeToken(3600))
    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/teams': () =>
        jsonResponse({
          items: [
            {
              id: 't-1',
              name: 'Lahore Qalandars',
              captainId: 'u-1',
              captain: { id: 'u-1', name: 'Shaheen Afridi', email: 'shaheen@example.com' },
              city: 'Lahore',
              homeGround: 'Gaddafi Stadium',
              preferredFormat: 'T20',
              status: 'ACTIVE',
              createdAt: '2026-02-01T00:00:00Z',
              _count: { matchRequests: 2, challengeSent: 1 },
            },
          ],
          total: 1,
          page: 1,
          limit: 15,
          totalPages: 1,
        }),
    })

    renderAt('/teams')

    expect(await screen.findByRole('heading', { name: 'Team Management' })).toBeInTheDocument()
    expect(await screen.findByText('Lahore Qalandars')).toBeInTheDocument()
    expect(screen.getByText('Shaheen Afridi')).toBeInTheDocument()
  })

  it('renders the Match Requests page with ground and status', async () => {
    setToken(makeToken(3600))
    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/match-requests': () =>
        jsonResponse({
          items: [
            {
              id: 'req-1',
              teamId: 't-1',
              ground: 'F-9 Park Ground',
              city: 'Islamabad',
              preferredFormat: 'T20',
              status: 'OPEN',
              matchDateTime: '2026-03-01T15:00:00Z',
              createdAt: '2026-02-15T00:00:00Z',
              team: {
                id: 't-1',
                name: 'Islamabad Wolves',
                captain: { id: 'u-2', name: 'Shadab Khan', email: 'shadab@example.com' },
              },
              _count: { challenges: 3 },
            },
          ],
          total: 1,
          page: 1,
          limit: 15,
          totalPages: 1,
        }),
    })

    renderAt('/match-requests')

    expect(await screen.findByRole('heading', { name: 'Match Request Moderation' })).toBeInTheDocument()
    expect(await screen.findByText('F-9 Park Ground')).toBeInTheDocument()
    expect(screen.getByText('Islamabad Wolves')).toBeInTheDocument()
    expect(screen.getByText('OPEN')).toBeInTheDocument()
  })

  it('renders the Matches page with fixture information', async () => {
    setToken(makeToken(3600))
    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/matches': () =>
        jsonResponse({
          items: [
            {
              id: 'match-1',
              matchRequestId: 'req-1',
              ground: 'Rawalpindi Cricket Stadium',
              matchDateTime: '2026-03-05T18:00:00Z',
              format: 'T20',
              status: 'CONFIRMED',
              createdAt: '2026-02-20T00:00:00Z',
              matchRequest: {
                id: 'req-1',
                ground: 'Rawalpindi Cricket Stadium',
                team: {
                  id: 't-1',
                  name: 'Pindi Express',
                  captain: { id: 'u-1', name: 'Shoaib', email: 'shoaib@example.com' },
                },
              },
              challenge: {
                id: 'ch-1',
                challengingTeam: {
                  id: 't-2',
                  name: 'Karachi Kings',
                  captain: { id: 'u-3', name: 'Imad', email: 'imad@example.com' },
                },
              },
            },
          ],
          total: 1,
          page: 1,
          limit: 15,
          totalPages: 1,
        }),
    })

    renderAt('/matches')

    expect(await screen.findByRole('heading', { name: 'Match Management' })).toBeInTheDocument()
    expect(await screen.findByText(/Pindi Express/i)).toBeInTheDocument()
    expect(screen.getByText(/Karachi Kings/i)).toBeInTheDocument()
    expect(screen.getByText('CONFIRMED')).toBeInTheDocument()
  })

  it('renders the Analytics page with overview metrics and distribution', async () => {
    setToken(makeToken(3600))
    mockBackend({
      'GET /admin/me': () => jsonResponse(ADMIN_PROFILE),
      'GET /admin/analytics': () =>
        jsonResponse({
          overview: {
            totalUsers: 150,
            totalTeams: 32,
            totalMatchRequests: 80,
            totalMatches: 45,
            completedMatches: 40,
            cancelledMatches: 5,
            inProgressMatches: 2,
            confirmedMatches: 10,
          },
          registrationTrend: [
            { date: '2026-03-01', users: 5, teams: 1 },
            { date: '2026-03-02', users: 8, teams: 2 },
          ],
          formatBreakdown: [
            { format: 'T20', count: 50 },
            { format: 'TAPE_BALL', count: 30 },
          ],
          topCities: [
            { city: 'Islamabad', count: 18 },
            { city: 'Rawalpindi', count: 14 },
          ],
        }),
    })

    renderAt('/analytics')

    expect(await screen.findByRole('heading', { name: 'Platform Analytics' })).toBeInTheDocument()
    expect(await screen.findByText('150')).toBeInTheDocument()
    expect(screen.getByText('32')).toBeInTheDocument()
    expect(screen.getByText(/Islamabad/i)).toBeInTheDocument()
  })
})
