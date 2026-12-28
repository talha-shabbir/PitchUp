import { apiClient } from './client';
import type { City } from '../constants/cities';

export type LeaderboardList = 'batters' | 'bowlers' | 'teams';
export type LeaderboardPeriod = 'year' | 'all';

interface Row {
  id: string;
  name: string;
  city: string | null;
  /** level rows share a place: 1, 2, 2, 4 */
  rank: number;
  /** the user themself, or a team they captain or play for */
  mine: boolean;
}

export interface BatterRow extends Row {
  photo: string | null;
  runs: number;
  balls: number;
  innings: number;
}

export interface BowlerRow extends Row {
  photo: string | null;
  wickets: number;
  runs: number;
  balls: number;
  innings: number;
}

export interface TeamRow extends Row {
  won: number;
  played: number;
}

/** The user's own row, and how far it is from the place above. */
export type MyRow<R> = R & {
  /** null in first place; a gap of 0 = level, but behind on the tie-break */
  next: { rank: number; gap: number } | null;
};

interface Ranking<L extends LeaderboardList, R> {
  list: L;
  period: LeaderboardPeriod;
  /** the city shown; null = everyone in the app */
  city: City | null;
  top: R[];
  /** null when the user isn't ranked */
  me: MyRow<R> | null;
  total: number;
}

export type Leaderboard = Ranking<'batters', BatterRow> | Ranking<'bowlers', BowlerRow> | Ranking<'teams', TeamRow>;

export function getLeaderboard(list: LeaderboardList, period: LeaderboardPeriod, city: City | null): Promise<Leaderboard> {
  return apiClient(`/stats/leaderboard?list=${list}&period=${period}${city ? `&city=${city}` : ''}`);
}
