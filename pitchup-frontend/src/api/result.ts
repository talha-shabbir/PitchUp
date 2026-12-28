import { apiClient } from './client';

// Results typed in by a captain for a match nobody scored. The other captain
// confirms it, or the server accepts it after 3 days.

export interface TeamScore {
  teamId: string;
  runs: number;
  wickets: number;
  /** "10" or "9.3" */
  overs: string;
}

export interface MatchResult {
  id: string;
  enteredByTeamId: string;
  /** null = tie */
  winnerTeamId: string | null;
  /** e.g. "Lions won by 12 runs" */
  text: string;
  scores: TeamScore[];
  accepted: boolean;
  /** when it is accepted if the other captain doesn't answer */
  acceptsAt: string;
}

export interface NewResult {
  winnerTeamId: string | null;
  margin?: number;
  marginType?: 'RUNS' | 'WICKETS';
  scores?: TeamScore[];
}

const post = (matchId: string, path: string, body: object) =>
  apiClient(`/match/${matchId}/result${path}`, { method: 'POST', body: JSON.stringify(body) });

export const enterResult = (matchId: string, result: NewResult) => post(matchId, '', result);

export const confirmResult = (matchId: string, resultId: string) => post(matchId, '/confirm', { resultId });

/** "Wrong result" on the other captain's entry, or taking back your own. */
export const removeResult = (matchId: string, resultId: string) => post(matchId, '/remove', { resultId });
