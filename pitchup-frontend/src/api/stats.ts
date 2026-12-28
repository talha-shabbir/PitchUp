import { apiClient } from './client';

// Shapes returned by the backend stats module (6.6). Numbers that can't be
// calculated yet (e.g. an average before the first dismissal) come back as null.

export interface BattingStats {
  innings: number;
  notOuts: number;
  runs: number;
  balls: number;
  highest: { runs: number; notOut: boolean } | null;
  average: number | null;
  strikeRate: number | null;
  fours: number;
  sixes: number;
  thirties: number;
  fifties: number;
  hundreds: number;
}

export interface BowlingStats {
  innings: number;
  balls: number;
  overs: string;
  runs: number;
  wickets: number;
  maidens: number;
  economy: number | null;
  average: number | null;
  strikeRate: number | null;
  best: { wickets: number; runs: number } | null;
  threeWickets: number;
  fiveWickets: number;
}

export interface FormEntry {
  matchId: string;
  date: string;
  team: string;
  opponent: string;
  batting: { runs: number; balls: number; isOut: boolean } | null;
  bowling: { wickets: number; runs: number; balls: number } | null;
}

export interface PlayerStats {
  player: { id: string; name: string; role: string | null; city: string | null; skillLevel: string | null; photo: string | null };
  matches: number;
  batting: BattingStats;
  bowling: BowlingStats;
  recentForm: FormEntry[];
}

export type ResultLetter = 'W' | 'L' | 'T';

export interface TeamStats {
  team: { id: string; name: string };
  record: {
    played: number;
    won: number;
    lost: number;
    tied: number;
    winPercent: number | null;
    highestTotal: { runs: number; wickets: number; overs: string } | null;
    lowestTotal: { runs: number; wickets: number; overs: string } | null;
    /** every match the team has played, newest first */
    results: { matchId: string; date: string; opponent: string; result: ResultLetter; resultText: string | null }[];
  };
  topRunScorers: { memberId: string; name: string; userId: string | null; photo: string | null; runs: number; balls: number; innings: number }[];
  topWicketTakers: { memberId: string; name: string; userId: string | null; photo: string | null; wickets: number; runs: number; balls: number }[];
}

export function getMyStats(): Promise<PlayerStats> {
  return apiClient('/stats/me');
}

export function getPlayerStats(userId: string): Promise<PlayerStats> {
  return apiClient(`/stats/player/${userId}`);
}

export function getTeamStats(teamId: string): Promise<TeamStats> {
  return apiClient(`/stats/team/${teamId}`);
}
