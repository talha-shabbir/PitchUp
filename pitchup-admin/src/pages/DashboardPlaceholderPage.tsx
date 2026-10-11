
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/useAuth'
import { api } from '../services/apiClient'
import './Dashboard.css'

interface DashboardStats {
  totalUsers: number
  totalTeams: number
  totalMatchRequests: number
  completedMatches: number
}

interface ChartDay {
  date: string
  users: number
  teams: number
  matchRequests: number
}

interface ActivityItem {
  id: string
  type: string
  title: string
  description: string
  createdAt: string
}

interface DashboardData {
  stats: DashboardStats
  chart: ChartDay[]
  recentActivity: ActivityItem[]
}

const statCards = [
  { key: 'totalUsers', label: 'Total Users', icon: 'U', color: 'blue' },
  { key: 'totalTeams', label: 'Total Teams', icon: 'T', color: 'green' },
  { key: 'totalMatchRequests', label: 'Match Requests', icon: 'M', color: 'orange' },
  { key: 'completedMatches', label: 'Completed Matches', icon: '✓', color: 'purple' },
] as const

function formatDate(date: string) {
  return new Date(date).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })
}

function formatDateTime(date: string) {
  return new Date(date).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function DashboardPlaceholderPage() {
  const { admin, logout } = useAuth()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadDashboard() {
      setLoading(true)
      setError('')

      try {
        const result = await api.get<DashboardData>(
          '/admin/dashboard',
          undefined,
          controller.signal,
        )
        setData(result)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return

        setError(
          err instanceof Error
            ? err.message
            : 'Dashboard data could not be loaded. Please try again.',
        )
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    void loadDashboard()
    return () => controller.abort()
  }, [])

  const maxChartValue = Math.max(
    1,
    ...(data?.chart.flatMap((day) => [
      day.users,
      day.teams,
      day.matchRequests,
    ]) ?? []),
  )

  return (
    <main className="dashboard">
      <header className="dashboard-header">
        <div>
          <p className="dashboard-eyebrow">PITCHUP ADMINISTRATION</p>
          <h1>Dashboard</h1>
          <p className="dashboard-subtitle">
            Welcome back, {admin?.name ?? 'Admin'}. Here is your platform overview.
          </p>
        </div>

        <button className="dashboard-logout" type="button" onClick={logout}>
          Log out
        </button>
      </header>

      {loading && (
        <div className="dashboard-message" role="status">
          Loading dashboard data...
        </div>
      )}

      {!loading && error && (
        <section className="dashboard-message dashboard-error" role="alert">
          <h2>Unable to load dashboard</h2>
          <p>{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true)
              setError('')
              api.get<DashboardData>('/admin/dashboard')
                .then(setData)
                .catch((err: unknown) => {
                  setError(
                    err instanceof Error
                      ? err.message
                      : 'Please try again.',
                  )
                })
                .finally(() => setLoading(false))
            }}
          >
            Try again
          </button>
        </section>
      )}

      {!loading && !error && data && (
        <>
          <section className="dashboard-stats" aria-label="Platform statistics">
            {statCards.map((card) => (
              <article className="stat-card" key={card.key}>
                <div className={`stat-icon ${card.color}`} aria-hidden="true">
                  {card.icon}
                </div>
                <div>
                  <p className="stat-label">{card.label}</p>
                  <p className="stat-value">
                    {data.stats[card.key].toLocaleString()}
                  </p>
                </div>
              </article>
            ))}
          </section>

          <section className="dashboard-panel">
            <div className="panel-heading">
              <div>
                <h2>Platform activity</h2>
                <p>New users, teams and match requests over the last 7 days</p>
              </div>
              <span className="panel-badge">Last 7 days</span>
            </div>

            {data.chart.length === 0 ? (
              <p className="dashboard-empty">No chart data available yet.</p>
            ) : (
              <>
                <div className="chart-legend">
                  <span><i className="legend-dot users-dot" /> Users</span>
                  <span><i className="legend-dot teams-dot" /> Teams</span>
                  <span><i className="legend-dot requests-dot" /> Match requests</span>
                </div>

                <div className="activity-chart">
                  {data.chart.map((day) => (
                    <div className="chart-day" key={day.date}>
                      <div className="chart-bars">
                        {([
                          ['users', day.users, 'users-bar'],
                          ['teams', day.teams, 'teams-bar'],
                          ['requests', day.matchRequests, 'requests-bar'],
                        ] as const).map(([key, value, className]) => (
                          <div
                            className={`chart-bar ${className}`}
                            key={key}
                            title={`${key}: ${value}`}
                            style={{
                              height: `${Math.max(
                                value > 0 ? 4 : 0,
                                (value / maxChartValue) * 120,
                              )}px`,
                            }}
                          />
                        ))}
                      </div>
                      <span className="chart-date">{formatDate(day.date)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <section className="dashboard-panel">
            <div className="panel-heading">
              <div>
                <h2>Recent activity</h2>
                <p>The latest activity recorded on PitchUp</p>
              </div>
              <span className="activity-count">
                {data.recentActivity.length} events
              </span>
            </div>

            {data.recentActivity.length === 0 ? (
              <p className="dashboard-empty">No recent activity to show yet.</p>
            ) : (
              <div className="recent-activity">
                {data.recentActivity.map((item) => (
                  <article className="activity-item" key={item.id}>
                    <div className="activity-marker" aria-hidden="true">
                      {item.type === 'USER'
                        ? 'U'
                        : item.type === 'TEAM'
                          ? 'T'
                          : 'M'}
                    </div>
                    <div className="activity-description">
                      <h3>{item.title}</h3>
                      <p>{item.description}</p>
                    </div>
                    <time dateTime={item.createdAt}>
                      {formatDateTime(item.createdAt)}
                    </time>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </main>
  )
}
