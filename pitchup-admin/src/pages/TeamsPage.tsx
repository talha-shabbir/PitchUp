import React, { useCallback, useEffect, useState } from 'react'
import { adminService } from '../services/adminService'
import type { AccountStatus, TeamDetail, TeamSummary } from '../types/api'
import { StatusBadge } from '../components/common/StatusBadge'
import { Pagination } from '../components/common/Pagination'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { DetailDrawer } from '../components/common/DetailDrawer'
import '../styles/admin-table.css'

export const TeamsPage: React.FC = () => {
  const [teams, setTeams] = useState<TeamSummary[]>([])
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
  const [selectedTeam, setSelectedTeam] = useState<TeamDetail | null>(null)
  const [drawerLoading, setDrawerLoading] = useState(false)

  // Suspend/Restore Modal
  const [targetTeam, setTargetTeam] = useState<TeamSummary | null>(null)
  const [newStatus, setNewStatus] = useState<AccountStatus>('SUSPENDED')
  const [modalLoading, setModalLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const loadTeams = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminService.getTeams({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        preferredFormat: formatFilter || undefined,
        page,
        limit: 15,
      })
      setTeams(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load teams.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, formatFilter, page])

  useEffect(() => {
    loadTeams()
  }, [loadTeams])

  const handleOpenStatusModal = (team: TeamSummary, statusToSet: AccountStatus) => {
    setTargetTeam(team)
    setNewStatus(statusToSet)
    setModalOpen(true)
  }

  const handleConfirmStatusChange = async () => {
    if (!targetTeam) return
    setModalLoading(true)
    try {
      await adminService.updateTeamStatus(targetTeam.id, newStatus)
      setModalOpen(false)
      setTargetTeam(null)
      loadTeams()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setModalLoading(false)
    }
  }

  const handleViewDetails = async (teamId: string) => {
    setDrawerLoading(true)
    try {
      const details = await adminService.getTeamById(teamId)
      setSelectedTeam(details)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not fetch team details.')
    } finally {
      setDrawerLoading(false)
    }
  }

  return (
    <div className="teams-page">
      <div className="page-header">
        <h1 className="page-title">Team Management</h1>
        <p className="page-subtitle">
          Oversee grassroots cricket teams, review captains, and manage team activity status.
        </p>
      </div>

      <div className="table-card">
        {/* Toolbar */}
        <div className="toolbar">
          <div className="toolbar-search">
            <input
              type="text"
              placeholder="Search by team name, captain, or city..."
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
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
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
          <div className="loading-indicator">Loading teams...</div>
        ) : error ? (
          <div className="empty-state">
            <h3>Unable to load teams</h3>
            <p>{error}</p>
            <button type="button" className="action-btn action-btn-view" onClick={loadTeams}>
              Retry
            </button>
          </div>
        ) : teams.length === 0 ? (
          <div className="empty-state">
            <h3>No teams found</h3>
            <p>Try adjusting your search query or filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>Team</th>
                  <th>Captain</th>
                  <th>City</th>
                  <th>Preferred Format</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {teams.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{t.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        Ground: {t.homeGround || 'Not specified'}
                      </div>
                    </td>
                    <td>
                      <div>{t.captain?.name}</div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        {t.captain?.email}
                      </div>
                    </td>
                    <td>{t.city || '—'}</td>
                    <td>{t.preferredFormat ? t.preferredFormat.replace('_', ' ') : 'Any'}</td>
                    <td>
                      <StatusBadge status={t.status} />
                    </td>
                    <td>{new Date(t.createdAt).toLocaleDateString()}</td>
                    <td>
                      <div className="table-actions">
                        <button
                          type="button"
                          className="action-btn action-btn-view"
                          onClick={() => handleViewDetails(t.id)}
                          disabled={drawerLoading}
                        >
                          Details
                        </button>

                        {t.status === 'ACTIVE' ? (
                          <button
                            type="button"
                            className="action-btn action-btn-suspend"
                            onClick={() => handleOpenStatusModal(t, 'SUSPENDED')}
                          >
                            Suspend
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="action-btn action-btn-activate"
                            onClick={() => handleOpenStatusModal(t, 'ACTIVE')}
                          >
                            Restore
                          </button>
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

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={modalOpen}
        title={newStatus === 'SUSPENDED' ? 'Suspend Team' : 'Restore Team'}
        message={
          newStatus === 'SUSPENDED'
            ? `Are you sure you want to suspend "${targetTeam?.name}"? The team will be hidden from the match board and blocked from posting requests or issuing challenges.`
            : `Restore team "${targetTeam?.name}"? The team will regain full matchmaking functionality.`
        }
        confirmText={newStatus === 'SUSPENDED' ? 'Suspend Team' : 'Restore Team'}
        isDangerous={newStatus === 'SUSPENDED'}
        isLoading={modalLoading}
        onConfirm={handleConfirmStatusChange}
        onCancel={() => setModalOpen(false)}
      />

      {/* Team Detail Drawer */}
      <DetailDrawer
        isOpen={selectedTeam !== null}
        title={selectedTeam?.name ?? 'Team Details'}
        subtitle={`Captain: ${selectedTeam?.captain?.name} (${selectedTeam?.captain?.email})`}
        onClose={() => setSelectedTeam(null)}
      >
        {selectedTeam && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <section>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.85rem' }}>
                TEAM PROFILE
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <strong>Status:</strong> <StatusBadge status={selectedTeam.status} />
                </div>
                <div>
                  <strong>City:</strong> {selectedTeam.city ?? 'Not specified'}
                </div>
                <div>
                  <strong>Home Ground:</strong> {selectedTeam.homeGround ?? 'Not specified'}
                </div>
                <div>
                  <strong>Skill Level:</strong> {selectedTeam.skillLevel ?? 'Not specified'}
                </div>
                <div>
                  <strong>Format:</strong> {selectedTeam.preferredFormat ?? 'Not specified'}
                </div>
                <div>
                  <strong>Registered:</strong> {new Date(selectedTeam.createdAt).toLocaleDateString()}
                </div>
              </div>
            </section>

            <section>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.85rem' }}>
                RECENT MATCH REQUESTS ({selectedTeam.matchRequests?.length ?? 0})
              </h4>
              {selectedTeam.matchRequests?.length === 0 ? (
                <p style={{ color: '#64748b', fontSize: '0.875rem' }}>No match requests posted.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {selectedTeam.matchRequests?.map((r) => (
                    <div
                      key={r.id}
                      style={{
                        padding: '0.75rem',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        background: '#f8fafc',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{r.ground}</strong>
                        <StatusBadge status={r.status} />
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' }}>
                        {new Date(r.matchDateTime).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}
      </DetailDrawer>
    </div>
  )
}
