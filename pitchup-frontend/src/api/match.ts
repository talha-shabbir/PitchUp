import { apiClient } from './client';

export type MatchStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export interface MatchTeam {
  id: string;
  name: string;
  captain: { name: string; email: string };
}

export interface Match {
  id: string;
  ground: string;
  matchDateTime: string;
  format: string;
  status: MatchStatus;
  matchRequest: { team: MatchTeam };
  challenge: { challengingTeam: MatchTeam };
}

export function getMyMatches(): Promise<Match[]> {
  return apiClient('/match/mine');
}

export function updateMatchStatus(id: string, status: MatchStatus) {
  return apiClient(`/match/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  });
}