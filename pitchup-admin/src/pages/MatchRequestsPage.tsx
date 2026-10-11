import React, { useCallback, useEffect, useState } from 'react'
import { adminService } from '../services/adminService'
import type { MatchRequestAdmin } from '../types/api'
import { StatusBadge } from '../components/common/StatusBadge'
import { Pagination } from '../components/common/Pagination'
import { ConfirmModal } from '../components/common/ConfirmModal'
import '../styles/admin-table.css'

export const MatchRequestsPage: React.FC = () => {
  const [requests, setRequests] = useState<MatchRequestAdmin[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [formatFilter, setFormatFilter] = useState<string>('')

  // Close Request Modal
  const [targetRequest, setTargetRequest] = useState<MatchRequestAdmin | null>(null)
  const [modalLoading, setModalLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const loadRequests = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminService.getMatchRequests({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        preferredFormat: formatFilter || undefined,
        page,
        limit: 15,
      })
      setRequests(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load match requests.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, formatFilter, page])

  useEffect(() => {
    loadRequests()
  }, [loadRequests])

  const handleOpenCloseModal = (req: MatchRequestAdmin) => {
    setTargetRequest(req)
    setModalOpen(true)
  }

  const handleConfirmClose = async () => {
    if (!targetRequest) return
    setModalLoading(true)
    try {
      await adminService.closeMatchRequest(targetRequest.id)
      setModalOpen(false)
      setTargetRequest(null)
      loadRequests()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setModalLoading(false)
    }
  }

  return (
    <div className="match-requests-page">
      <div className="page-header">
        <h1 className="page-title">Match Request Moderation</h1>
        <p className="page-subtitle">
          Monitor open and closed match requests across all grounds and moderate spam requests.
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
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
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
          <div className="loading-indicator">Loading match requests...</div>
        ) : error ? (
          <div className="empty-state">
            <h3>Unable to load match requests</h3>
            <p>{error}</p>
            <button type="button" className="action-btn action-btn-view" onClick={loadRequests}>
              Retry
            </button>
          </div>
        ) : requests.length === 0 ? (
          <div className="empty-state">
            <h3>No match requests found</h3>
            <p>Try adjusting your search query or filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Ground / Location</th>
                  <th>Hosting Team</th>
                  <th>Captain</th>
                  <th>Date & Time</th>
                  <th>Format</th>
                  <th>Challenges</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.ground}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        City: {r.city || r.team.city || '—'}
                      </div>
                    </td>
                    <td>{r.team.name}</td>
                    <td>
                      <div>{r.team.captain?.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        {r.team.captain?.email}
                      </div>
                    </td>
                    <td>{new Date(r.matchDateTime).toLocaleString()}</td>
                    <td>{r.preferredFormat ? r.preferredFormat.replace('_', ' ') : 'Any'}</td>
                    <td>{r._count?.challenges ?? 0} challenges</td>
                    <td>
                      <StatusBadge status={r.status} />
                    </td>
                    <td>
                      <div className="table-actions">
                        {r.status === 'OPEN' ? (
                          <button
                            type="button"
                            className="action-btn action-btn-suspend"
                            onClick={() => handleOpenCloseModal(r)}
                          >
                            Close Request
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>Archived</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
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

      {/* Close Confirmation Modal */}
      <ConfirmModal
        isOpen={modalOpen}
        title="Close Match Request"
        message={`Are you sure you want to close this match request at "${targetRequest?.ground}" posted by "${targetRequest?.team.name}"? It will no longer receive challenges.`}
        confirmText="Close Request"
        isDangerous={true}
        isLoading={modalLoading}
        onConfirm={handleConfirmClose}
        onCancel={() => setModalOpen(false)}
      />
    </div>
  )
}
