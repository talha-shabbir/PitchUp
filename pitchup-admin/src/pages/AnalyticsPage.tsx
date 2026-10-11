import React, { useEffect, useState } from 'react'
import { adminService } from '../services/adminService'
import type { AnalyticsData } from '../types/api'
import './AnalyticsPage.css'

export const AnalyticsPage: React.FC = () => {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()

    async function loadAnalytics() {
      setLoading(true)
      setError(null)
      try {
        const res = await adminService.getAnalytics(controller.signal)
        setData(res)
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setError(err instanceof Error ? err.message : 'Failed to load analytics.')
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    }

    loadAnalytics()
    return () => controller.abort()
  }, [])

  if (loading) {
    return <div className="loading-indicator">Loading platform analytics...</div>
  }

  if (error || !data) {
    return (
      <div className="empty-state">
        <h3>Unable to load analytics</h3>
        <p>{error || 'No data returned.'}</p>
      </div>
    )
  }

  const { overview, registrationTrend, formatBreakdown, topCities } = data

  const maxTrendVal = Math.max(
    1,
    ...registrationTrend.flatMap((t) => [t.users, t.teams]),
  )

  const totalFormatsCount = Math.max(
    1,
    formatBreakdown.reduce((acc, curr) => acc + curr.count, 0),
  )

  return (
    <div className="analytics-page">
      <div className="page-header">
        <h1 className="page-title">Platform Analytics</h1>
        <p className="page-subtitle">
          Comprehensive metrics on grassroots cricket adoption, format popularity, and city activity.
        </p>
      </div>

      {/* Overview Cards */}
      <div className="analytics-metrics-grid">
        <div className="metric-box">
          <span className="metric-title">TOTAL USERS</span>
          <span className="metric-val">{overview.totalUsers.toLocaleString()}</span>
        </div>
        <div className="metric-box">
          <span className="metric-title">TOTAL TEAMS</span>
          <span className="metric-val text-green">{overview.totalTeams.toLocaleString()}</span>
        </div>
        <div className="metric-box">
          <span className="metric-title">MATCH REQUESTS</span>
          <span className="metric-val text-orange">{overview.totalMatchRequests.toLocaleString()}</span>
        </div>
        <div className="metric-box">
          <span className="metric-title">COMPLETED MATCHES</span>
          <span className="metric-val text-purple">{overview.completedMatches.toLocaleString()}</span>
        </div>
        <div className="metric-box">
          <span className="metric-title">CONFIRMED FIXTURES</span>
          <span className="metric-val text-teal">{overview.confirmedMatches.toLocaleString()}</span>
        </div>
        <div className="metric-box">
          <span className="metric-title">CANCELLED MATCHES</span>
          <span className="metric-val text-red">{overview.cancelledMatches.toLocaleString()}</span>
        </div>
      </div>

      {/* Charts Section */}
      <div className="analytics-charts-grid">
        {/* 30-Day Growth Trend */}
        <section className="analytics-card">
          <div className="card-header">
            <h3>30-Day Registration Velocity</h3>
            <span className="badge badge-primary">Last 30 Days</span>
          </div>

          <div className="chart-legend" style={{ margin: '1rem 0' }}>
            <span><i className="legend-dot users-dot" /> New Users</span>
            <span><i className="legend-dot teams-dot" /> New Teams</span>
          </div>

          <div className="velocity-chart">
            {registrationTrend.map((t) => {
              const parts = t.date.split('-').map(Number)
              const safeDate = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(t.date)
              const dateLabel = safeDate.toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' })
              return (
                <div key={t.date} className="velocity-bar-col" title={`${t.date}: Users=${t.users}, Teams=${t.teams}`}>
                  <div className="velocity-bars-wrap">
                    <div className="velocity-bars">
                      <div
                        className="velocity-bar bar-user"
                        style={{
                          height: `${Math.max(t.users > 0 ? 4 : 0, (t.users / maxTrendVal) * 110)}px`,
                        }}
                      />
                      <div
                        className="velocity-bar bar-team"
                        style={{
                          height: `${Math.max(t.teams > 0 ? 4 : 0, (t.teams / maxTrendVal) * 110)}px`,
                        }}
                      />
                    </div>
                  </div>
                  <span className="velocity-date">{dateLabel}</span>
                </div>
              )
            })}
          </div>
        </section>

        {/* Format Popularity & Top Cities */}
        <div className="analytics-subgrid">
          {/* Format Breakdown */}
          <section className="analytics-card">
            <div className="card-header">
              <h3>Preferred Match Formats</h3>
            </div>
            <div className="format-list">
              {formatBreakdown.length === 0 ? (
                <p style={{ color: '#64748b' }}>No format requests recorded yet.</p>
              ) : (
                formatBreakdown.map((f) => {
                  const pct = Math.round((f.count / totalFormatsCount) * 100)
                  return (
                    <div key={f.format} className="format-item">
                      <div className="format-info">
                        <strong>{f.format.replace('_', ' ')}</strong>
                        <span>{f.count} requests ({pct}%)</span>
                      </div>
                      <div className="format-progress-track">
                        <div
                          className="format-progress-bar"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          </section>

          {/* Top Active Cities */}
          <section className="analytics-card">
            <div className="card-header">
              <h3>Top Participating Cities</h3>
            </div>
            <div className="cities-list">
              {topCities.length === 0 ? (
                <p style={{ color: '#64748b' }}>No city data recorded yet.</p>
              ) : (
                topCities.map((c, i) => (
                  <div key={c.city} className="city-item">
                    <span className="city-rank">#{i + 1}</span>
                    <span className="city-name">{c.city}</span>
                    <span className="city-count">{c.count} teams</span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
