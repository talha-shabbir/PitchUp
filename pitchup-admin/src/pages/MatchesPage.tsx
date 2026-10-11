import React, { useCallback, useEffect, useState } from 'react'
import { adminService } from '../services/adminService'
import type { MatchAdmin } from '../types/api'
import { StatusBadge } from '../components/common/StatusBadge'
import { Pagination } from '../components/common/Pagination'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { DetailDrawer } from '../components/common/DetailDrawer'
import '../styles/admin-table.css'

export const MatchesPage: React.FC = () => {
  const [matches, setMatches] = useState<MatchAdmin[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [formatFilter, setFormatFilter] = useState<string>('')

  // Details Drawer
  const [selectedMatch, setSelectedMatch] = useState<MatchAdmin | null>(null)

  // Cancel Match Modal
  const [targetMatch, setTargetMatch] = useState<MatchAdmin | null>(null)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const loadMatches = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminService.getMatches({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        format: formatFilter || undefined,
        page,
        limit: 15,
      })
      setMatches(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matches.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, formatFilter, page])

  useEffect(() => {
    loadMatches()
  }, [loadMatches])

  const handleOpenCancelModal = (m: MatchAdmin) => {
    setTargetMatch(m)
    setModalOpen(true)
  }

  const handleConfirmCancel = async () => {
    if (!targetMatch) return
    setModalLoading(true)
    try {
      await adminService.cancelMatch(targetMatch.id)
      setModalOpen(false)
      setTargetMatch(null)
      loadMatches()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to cancel match.')
    } finally {
      setModalLoading(false)
    }
  }

  return (
    <div className="matches-page">
      <div className="page-header">
        <h1 className="page-title">Match Management</h1>
        <p className="page-subtitle">
          Oversee confirmed, ongoing, and completed matches across all teams and grounds.
        </p>
      </div>

      <div className="table-card">
        {/* Toolbar */}
        <div className="toolbar">
          <div className="toolbar-search">
            <input
              type="text"
              placeholder="Search by ground or team name..."
              className="search-input"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="toolbar-filters">
            <select
              className="filter-select"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>

            <select
              className="filter-select"
              value={formatFilter}
              onChange={(e) => {
                setFormatFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All Formats</option>
              <option value="T20">T20</option>
              <option value="ODI">ODI</option>
              <option value="TAPE_BALL">Tape Ball</option>
              <option value="TEST">Test</option>
            </select>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="loading-indicator">Loading matches...</div>
        ) : error ? (
          <div className="empty-state">
            <h3>Unable to load matches</h3>
            <p>{error}</p>
            <button type="button" className="action-btn action-btn-view" onClick={loadMatches}>
              Retry
            </button>
          </div>
        ) : matches.length === 0 ? (
          <div className="empty-state">
            <h3>No matches found</h3>
            <p>Try adjusting your search query or filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Teams</th>
                  <th>Ground</th>
                  <th>Date & Time</th>
                  <th>Format</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((m) => {
                  const hostTeam = m.matchRequest?.team?.name ?? 'Host Team'
                  const challengingTeam = m.challenge?.challengingTeam?.name ?? 'Challenger'
                  const canCancel = m.status === 'CONFIRMED' || m.status === 'IN_PROGRESS'

                  return (
                    <tr key={m.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {hostTeam} <span style={{ color: '#64748b', fontWeight: 400 }}>vs</span> {challengingTeam}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          ID: {m.id.slice(0, 8)}...
                        </div>
                      </td>
                      <td>{m.ground}</td>
                      <td>{new Date(m.matchDateTime).toLocaleString()}</td>
                      <td>{m.format ? m.format.replace('_', ' ') : 'Any'}</td>
                      <td>
                        <StatusBadge status={m.status} />
                      </td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="action-btn action-btn-view"
                            onClick={() => setSelectedMatch(m)}
                          >
                            Details
                          </button>

                          {canCancel && (
                            <button
                              type="button"
                              className="action-btn action-btn-suspend"
                              onClick={() => handleOpenCancelModal(m)}
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        <Pagination
          currentPage={page}
          totalPages={totalPages}
          totalItems={total}
          pageSize={15}
          onPageChange={setPage}
        />
      </div>

      {/* Cancel Confirmation Modal */}
      <ConfirmModal
        isOpen={modalOpen}
        title="Cancel Match"
        message={`Are you sure you want to administratively cancel the match between "${targetMatch?.matchRequest?.team?.name}" and "${targetMatch?.challenge?.challengingTeam?.name}"?`}
        confirmText="Cancel Match"
        isDangerous={true}
        isLoading={modalLoading}
        onConfirm={handleConfirmCancel}
        onCancel={() => setModalOpen(false)}
      />

      {/* Match Detail Drawer */}
      <DetailDrawer
        isOpen={selectedMatch !== null}
        title="Match Details"
        subtitle={`Match ID: ${selectedMatch?.id}`}
        onClose={() => setSelectedMatch(null)}
      >
        {selectedMatch && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <section>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.85rem' }}>
                FIXTURE INFORMATION
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <strong>Status:</strong> <StatusBadge status={selectedMatch.status} />
                </div>
                <div>
                  <strong>Format:</strong> {selectedMatch.format ?? 'Any'}
                </div>
                <div>
                  <strong>Ground:</strong> {selectedMatch.ground}
                </div>
                <div>
                  <strong>Date & Time:</strong> {new Date(selectedMatch.matchDateTime).toLocaleString()}
                </div>
              </div>
            </section>

            <section>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.85rem' }}>
                PARTICIPATING TEAMS
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <div
                  style={{
                    padding: '0.75rem',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    background: '#f8fafc',
                  }}
                >
                  <div style={{ fontWeight: 700, color: 'var(--color-primary, #1b5e20)', letterSpacing: '0.04em', fontSize: '0.75rem' }}>
                    HOST TEAM
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 700 }}>
                    {selectedMatch.matchRequest?.team?.name}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                    Captain: {selectedMatch.matchRequest?.team?.captain?.name} ({selectedMatch.matchRequest?.team?.captain?.email})
                  </div>
                </div>

                <div
                  style={{
                    padding: '0.75rem',
                    border: '1px solid #e2e8f0',
                    borderRadius: '6px',
                    background: '#f8fafc',
                  }}
                >
                  <div style={{ fontWeight: 700, color: 'var(--color-tapeball, #e65100)', letterSpacing: '0.04em', fontSize: '0.75rem' }}>
                    CHALLENGING TEAM
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 700 }}>
                    {selectedMatch.challenge?.challengingTeam?.name}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: '#64748b' }}>
                    Captain: {selectedMatch.challenge?.challengingTeam?.captain?.name} ({selectedMatch.challenge?.challengingTeam?.captain?.email})
                  </div>
                </div>
              </div>
            </section>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
