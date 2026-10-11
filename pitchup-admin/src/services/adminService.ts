import { api } from './apiClient'
import type {
  AccountStatus,
  AnalyticsData,
  MatchAdmin,
  MatchRequestAdmin,
  PaginatedResponse,
  TeamDetail,
  TeamSummary,
  UserDetail,
  UserSummary,
} from '../types/api'

export interface DashboardStats {
  totalUsers: number
  totalTeams: number
  totalMatchRequests: number
  completedMatches: number
}

export interface ChartDay {
  date: string
  users: number
  teams: number
  matchRequests: number
}

export interface ActivityItem {
  id: string
  type: string
  title: string
  description: string
  createdAt: string
}

export interface DashboardData {
  stats: DashboardStats
  chart: ChartDay[]
  recentActivity: ActivityItem[]
}

function buildQuery(params?: Record<string, string | number | undefined>): string {
  if (!params) return ''
  const searchParams = new URLSearchParams()
  for (const [key, val] of Object.entries(params)) {
    if (val !== undefined && val !== '' && val !== null) {
      searchParams.append(key, String(val))
    }
  }
  const str = searchParams.toString()
  return str ? `?${str}` : ''
}

export const adminService = {
  getDashboard(signal?: AbortSignal) {
    return api.get<DashboardData>('/admin/dashboard', undefined, signal)
  },

  getAnalytics(signal?: AbortSignal) {
    return api.get<AnalyticsData>('/admin/analytics', undefined, signal)
  },

  // Users
  getUsers(
    params?: {
      search?: string
      status?: string
      role?: string
      page?: number
      limit?: number
    },
    signal?: AbortSignal,
  ) {
    return api.get<PaginatedResponse<UserSummary>>(
      `/admin/users${buildQuery(params)}`,
      undefined,
      signal,
    )
  },

  getUserById(id: string, signal?: AbortSignal) {
    return api.get<UserDetail>(`/admin/users/${id}`, undefined, signal)
  },

  updateUserStatus(id: string, status: AccountStatus) {
    return api.patch<UserSummary>(`/admin/users/${id}/status`, { status })
  },

  // Teams
  getTeams(
    params?: {
      search?: string
      status?: string
      preferredFormat?: string
      page?: number
      limit?: number
    },
    signal?: AbortSignal,
  ) {
    return api.get<PaginatedResponse<TeamSummary>>(
      `/admin/teams${buildQuery(params)}`,
      undefined,
      signal,
    )
  },

  getTeamById(id: string, signal?: AbortSignal) {
    return api.get<TeamDetail>(`/admin/teams/${id}`, undefined, signal)
  },

  updateTeamStatus(id: string, status: AccountStatus) {
    return api.patch<TeamSummary>(`/admin/teams/${id}/status`, { status })
  },

  // Match Requests
  getMatchRequests(
    params?: {
      search?: string
      status?: string
      preferredFormat?: string
      city?: string
      page?: number
      limit?: number
    },
    signal?: AbortSignal,
  ) {
    return api.get<PaginatedResponse<MatchRequestAdmin>>(
      `/admin/match-requests${buildQuery(params)}`,
      undefined,
      signal,
    )
  },

  closeMatchRequest(id: string) {
    return api.patch<{ id: string; status: string }>(
      `/admin/match-requests/${id}/close`,
      {},
    )
  },

  // Matches
  getMatches(
    params?: {
      search?: string
      status?: string
      format?: string
      page?: number
      limit?: number
    },
    signal?: AbortSignal,
  ) {
    return api.get<PaginatedResponse<MatchAdmin>>(
      `/admin/matches${buildQuery(params)}`,
      undefined,
      signal,
    )
  },

  getMatchById(id: string, signal?: AbortSignal) {
    return api.get<MatchAdmin>(`/admin/matches/${id}`, undefined, signal)
  },

  cancelMatch(id: string) {
    return api.patch<{ id: string; status: string }>(
      `/admin/matches/${id}/cancel`,
      {},
    )
  },
}
