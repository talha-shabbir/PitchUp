import React, { useCallback, useEffect, useState } from 'react'
import { adminService } from '../services/adminService'
import type { AccountStatus, UserDetail, UserSummary } from '../types/api'
import { StatusBadge } from '../components/common/StatusBadge'
import { Pagination } from '../components/common/Pagination'
import { ConfirmModal } from '../components/common/ConfirmModal'
import { DetailDrawer } from '../components/common/DetailDrawer'
import { useAuth } from '../auth/useAuth'
import '../styles/admin-table.css'

export const UsersPage: React.FC = () => {
  const { admin } = useAuth()
  const [users, setUsers] = useState<UserSummary[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('')
  const [roleFilter, setRoleFilter] = useState<string>('')

  // Details Drawer
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null)
  const [drawerLoading, setDrawerLoading] = useState(false)

  // Suspend/Reactivate Modal
  const [targetUser, setTargetUser] = useState<UserSummary | null>(null)
  const [newStatus, setNewStatus] = useState<AccountStatus>('SUSPENDED')
  const [modalLoading, setModalLoading] = useState(false)
  const [modalOpen, setModalOpen] = useState(false)

  const loadUsers = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await adminService.getUsers({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        role: roleFilter || undefined,
        page,
        limit: 15,
      })
      setUsers(res.items)
      setTotal(res.total)
      setTotalPages(res.totalPages)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users.')
    } finally {
      setLoading(false)
    }
  }, [search, statusFilter, roleFilter, page])

  useEffect(() => {
    loadUsers()
  }, [loadUsers])

  const handleOpenStatusModal = (user: UserSummary, statusToSet: AccountStatus) => {
    setTargetUser(user)
    setNewStatus(statusToSet)
    setModalOpen(true)
  }

  const handleConfirmStatusChange = async () => {
    if (!targetUser) return
    setModalLoading(true)
    try {
      await adminService.updateUserStatus(targetUser.id, newStatus)
      setModalOpen(false)
      setTargetUser(null)
      loadUsers()
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Action failed.')
    } finally {
      setModalLoading(false)
    }
  }

  const handleViewDetails = async (userId: string) => {
    setDrawerLoading(true)
    try {
      const details = await adminService.getUserById(userId)
      setSelectedUser(details)
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Could not fetch user details.')
    } finally {
      setDrawerLoading(false)
    }
  }

  return (
    <div className="users-page">
      <div className="page-header">
        <h1 className="page-title">User Management</h1>
        <p className="page-subtitle">
          Oversee registered players and captains, monitor account statuses, and moderate users.
        </p>
      </div>

      <div className="table-card">
        {/* Toolbar */}
        <div className="toolbar">
          <div className="toolbar-search">
            <input
              type="text"
              placeholder="Search by name or email..."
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
              value={roleFilter}
              onChange={(e) => {
                setRoleFilter(e.target.value)
                setPage(1)
              }}
            >
              <option value="">All Roles</option>
              <option value="BATSMAN">Batsman</option>
              <option value="BOWLER">Bowler</option>
              <option value="ALL_ROUNDER">All-Rounder</option>
              <option value="WICKET_KEEPER">Wicket Keeper</option>
            </select>
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="loading-indicator">Loading users...</div>
        ) : error ? (
          <div className="empty-state">
            <h3>Unable to load users</h3>
            <p>{error}</p>
            <button type="button" className="action-btn action-btn-view" onClick={loadUsers}>
              Retry
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="empty-state">
            <h3>No users found</h3>
            <p>Try adjusting your search query or filters.</p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="admin-data-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>City</th>
                  <th>Teams</th>
                  <th>Status</th>
                  <th>Registered</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isCurrentAdmin = u.id === admin?.id
                  return (
                    <tr key={u.id}>
                      <td>
                        <div style={{ fontWeight: 600 }}>{u.name}</div>
                        <div style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {u.email} {u.isAdmin && <span style={{ color: 'var(--color-primary, #1b5e20)', fontWeight: 700 }}>(Admin)</span>}
                        </div>
                      </td>
                      <td>{u.role ? u.role.replace('_', ' ') : '—'}</td>
                      <td>{u.city || '—'}</td>
                      <td>{u._count?.teamsAsCaptain ?? 0} as Captain</td>
                      <td>
                        <StatusBadge status={u.status} />
                      </td>
                      <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                      <td>
                        <div className="table-actions">
                          <button
                            type="button"
                            className="action-btn action-btn-view"
                            onClick={() => handleViewDetails(u.id)}
                            disabled={drawerLoading}
                          >
                            Details
                          </button>

                          {!isCurrentAdmin && !u.isAdmin && (
                            u.status === 'ACTIVE' ? (
                              <button
                                type="button"
                                className="action-btn action-btn-suspend"
                                onClick={() => handleOpenStatusModal(u, 'SUSPENDED')}
                              >
                                Suspend
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="action-btn action-btn-activate"
                                onClick={() => handleOpenStatusModal(u, 'ACTIVE')}
                              >
                                Reactivate
                              </button>
                            )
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

      {/* Confirmation Modal */}
      <ConfirmModal
        isOpen={modalOpen}
        title={newStatus === 'SUSPENDED' ? 'Suspend User Account' : 'Reactivate User Account'}
        message={
          newStatus === 'SUSPENDED'
            ? `Are you sure you want to suspend "${targetUser?.name}" (${targetUser?.email})? This user will be immediately logged out and blocked from logging in.`
            : `Reactivate account for "${targetUser?.name}" (${targetUser?.email})? They will regain platform access.`
        }
        confirmText={newStatus === 'SUSPENDED' ? 'Suspend Account' : 'Reactivate Account'}
        isDangerous={newStatus === 'SUSPENDED'}
        isLoading={modalLoading}
        onConfirm={handleConfirmStatusChange}
        onCancel={() => setModalOpen(false)}
      />

      {/* User Detail Drawer */}
      <DetailDrawer
        isOpen={selectedUser !== null}
        title={selectedUser?.name ?? 'User Details'}
        subtitle={selectedUser?.email}
        onClose={() => setSelectedUser(null)}
      >
        {selectedUser && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <section>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.85rem' }}>
                ACCOUNT OVERVIEW
              </h4>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <strong>Status:</strong> <StatusBadge status={selectedUser.status} />
                </div>
                <div>
                  <strong>Role:</strong> {selectedUser.role ?? 'Not specified'}
                </div>
                <div>
                  <strong>City:</strong> {selectedUser.city ?? 'Not specified'}
                </div>
                <div>
                  <strong>Skill Level:</strong> {selectedUser.skillLevel ?? 'Not specified'}
                </div>
                <div>
                  <strong>Preferred Format:</strong> {selectedUser.preferredFormat ?? 'Not specified'}
                </div>
                <div>
                  <strong>Joined:</strong> {new Date(selectedUser.createdAt).toLocaleDateString()}
                </div>
              </div>
            </section>

            <section>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#475569', fontSize: '0.85rem' }}>
                TEAMS CAPTAINED ({selectedUser.teamsAsCaptain?.length ?? 0})
              </h4>
              {selectedUser.teamsAsCaptain?.length === 0 ? (
                <p style={{ color: '#64748b', fontSize: '0.875rem' }}>No captained teams.</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {selectedUser.teamsAsCaptain?.map((t) => (
                    <div
                      key={t.id}
                      style={{
                        padding: '0.75rem',
                        border: '1px solid #e2e8f0',
                        borderRadius: '6px',
                        background: '#f8fafc',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <strong>{t.name}</strong>
                        <StatusBadge status={t.status} />
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' }}>
                        City: {t.city ?? 'N/A'} • Ground: {t.homeGround ?? 'N/A'} • Format: {t.preferredFormat ?? 'N/A'}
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
