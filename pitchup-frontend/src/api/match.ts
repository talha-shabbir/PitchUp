import { apiClient } from './client';
import type { MatchResult } from './result';

export type MatchStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'CANCELLED';

export interface MatchTeam {
  id: string;
  name: string;
  // the server sends no email or phone to players who aren't a captain of the match
  captain: { name: string; email: string | null; phone: string | null };
}

export interface Match {
  id: string;
  ground: string;
  matchDateTime: string;
  format: string;
  status: MatchStatus;
  matchRequest: { team: MatchTeam };
  challenge: { challengingTeam: MatchTeam };
  myTeamId: string;
  myRole: 'CAPTAIN' | 'PLAYER';
  /** its time has passed, but it was never scored and has no agreed result */
  needsResult: boolean;
  result: MatchResult | null;
  /** set when a captain cancelled it; null when an admin did */
  cancelledByTeamId: string | null;
  cancelReason: string | null;
}

export function getMyMatches(): Promise<Match[]> {
  return apiClient('/match/mine');
}

export function updateMatchStatus(id: string, status: MatchStatus, reason?: string) {
  return apiClient(`/match/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status, reason }),
  });
}

export interface MatchHistoryItem {
  id: string;
  matchDateTime: string;
  ground: string;
  format: string | null;
  status: MatchStatus;
  myTeam: { id: string; name: string };
  opponent: { id: string; name: string };
}

export function getMatchHistory(): Promise<MatchHistoryItem[]> {
  return apiClient('/match/history');
}
