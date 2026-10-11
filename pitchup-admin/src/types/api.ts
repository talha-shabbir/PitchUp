/** Response of POST /auth/login (verified in pitchup-backend auth.service.ts). */
export interface LoginResponse {
  access_token: string
}

/** Response of GET /admin/me (verified in pitchup-backend admin.service.ts). */
export interface AdminProfile {
  id: string
  name: string
  email: string
  isAdmin: boolean
  createdAt: string
}

export type AccountStatus = 'ACTIVE' | 'SUSPENDED'
export type Role = 'BATSMAN' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKET_KEEPER'
export type SkillLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'PROFESSIONAL'
export type PreferredFormat = 'T20' | 'ODI' | 'TEST' | 'TAPE_BALL'
export type MatchRequestStatus = 'OPEN' | 'CLOSED'
export type MatchStatus = 'PENDING' | 'CONFIRMED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

export interface UserSummary {
  id: string
  name: string
  email: string
  isAdmin: boolean
  status: AccountStatus
  role?: Role | null
  skillLevel?: SkillLevel | null
  preferredFormat?: PreferredFormat | null
  city?: string | null
  createdAt: string
  _count?: { teamsAsCaptain: number }
}

export interface UserDetail extends UserSummary {
  teamsAsCaptain: {
    id: string
    name: string
    city?: string | null
    homeGround?: string | null
    status: AccountStatus
    preferredFormat?: PreferredFormat | null
    createdAt: string
  }[]
}

export interface TeamSummary {
  id: string
  name: string
  captainId: string
  captain: { id: string; name: string; email: string; status?: AccountStatus }
  homeGround?: string | null
  city?: string | null
  skillLevel?: SkillLevel | null
  preferredFormat?: PreferredFormat | null
  status: AccountStatus
  createdAt: string
  _count?: { matchRequests: number; challengeSent: number }
}

export interface TeamDetail extends TeamSummary {
  matchRequests: {
    id: string
    ground: string
    matchDateTime: string
    status: MatchRequestStatus
    createdAt: string
  }[]
}

export interface MatchRequestAdmin {
  id: string
  teamId: string
  team: {
    id: string
    name: string
    city?: string | null
    captain: { id: string; name: string; email: string }
  }
  matchDateTime: string
  ground: string
  preferredFormat?: PreferredFormat | null
  skillLevel?: SkillLevel | null
  city?: string | null
  status: MatchRequestStatus
  createdAt: string
  _count?: { challenges: number }
}

export interface MatchAdmin {
  id: string
  matchRequestId: string
  ground: string
  matchDateTime: string
  format?: PreferredFormat | null
  status: MatchStatus
  createdAt: string
  matchRequest: {
    id: string
    ground: string
    team: {
      id: string
      name: string
      captain: { id: string; name: string; email: string }
    }
  }
  challenge: {
    id: string
    challengingTeam: {
      id: string
      name: string
      captain: { id: string; name: string; email: string }
    }
  }
}

export interface PaginatedResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface AnalyticsData {
  overview: {
    totalUsers: number
    totalTeams: number
    totalMatchRequests: number
    totalMatches: number
    completedMatches: number
    cancelledMatches: number
    inProgressMatches: number
    confirmedMatches: number
  }
  registrationTrend: { date: string; users: number; teams: number }[]
  formatBreakdown: { format: string; count: number }[]
  topCities: { city: string; count: number }[]
}
