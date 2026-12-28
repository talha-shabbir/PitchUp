import { apiClient } from './client';
import type { MatchStatus } from './match';
import type { MatchResult } from './result';
import type { Contact } from '../lib/contact';

export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';
export type WicketType = 'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED' | 'HIT_WICKET';

export interface Player {
  id: string;
  name: string;
  role: string | null;
  photo: string | null;
}

/** Someone in the playing XI. */
export interface PlayingPlayer extends Player {
  /** already on the scorecard, so they can't be taken out of the XI */
  locked: boolean;
}

/** What the undo button takes back. */
export type LastAction = 'BALL' | 'RETIREMENT' | 'END_INNINGS';

export interface ScoreTeam {
  id: string;
  name: string;
  captainId: string;
  captainName: string;
  /** the playing XI; the whole squad until the match starts */
  players: PlayingPlayer[];
  /** in the squad but not playing; they can still field */
  substitutes: Player[];
}

export interface BattingRow {
  memberId: string;
  name: string;
  position: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal: string | null;
  strikeRate: number;
}

export interface BowlingRow {
  memberId: string;
  name: string;
  overs: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
  wides: number;
  noBalls: number;
  economy: number;
}

export interface InningsState {
  id: string;
  number: number;
  status: 'IN_PROGRESS' | 'COMPLETED';
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  overs: string;
  legalBalls: number;
  target: number | null;
  runRate: number;
  requiredRunRate: number | null;
  runsNeeded: number | null;
  ballsLeft: number;
  extras: { total: number; wides: number; noBalls: number; byes: number; legByes: number };
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  previousOverBowlerId: string | null;
  outBatsmen: string[];
  /** off the field hurt right now; they may bat again */
  retiredBatsmen: string[];
  /** true when only hurt batters are left, so the scorer may close the innings */
  canEndInnings: boolean;
  /** the last batter left, batting without a partner; null in every other case */
  loneBatsmanId: string | null;
  thisOver: { label: string; isWicket: boolean; extraType: ExtraType; runs: number }[];
  batting: BattingRow[];
  bowling: BowlingRow[];
  fallOfWickets: { wicket: number; runs: number; overs: string; batsman: string }[];
}

export interface ScoringState {
  id: string;
  status: MatchStatus;
  /** its time has passed, but it was never scored and has no agreed result */
  needsResult: boolean;
  /** typed in by a captain instead of scored */
  result: MatchResult | null;
  /** the team I captain in this match, if any */
  myCaptainTeamId: string | null;
  /** for the captains, until the match is over */
  opponentCaptain: Contact | null;
  ground: string;
  city: string | null;
  area: string | null;
  mapsLink: string | null;
  matchDateTime: string;
  format: string | null;
  oversPerInnings: number | null;
  /** local rule: the last batter bats on alone */
  lastManStands: boolean;
  /** who cancelled the match and why; team is null when an admin did */
  cancellation: { team: string | null; reason: string | null } | null;
  toss: { winnerTeamId: string; decision: 'BAT' | 'BOWL' } | null;
  resultText: string | null;
  winnerTeamId: string | null;
  home: ScoreTeam;
  away: ScoreTeam;
  scorerId: string | null;
  isScorer: boolean;
  canStart: boolean;
  scoringOpensAt: string;
  innings: InningsState[];
  currentInnings: number | null;
  lastAction: LastAction | null;
  /** post-match summary (6.8); null until the match is COMPLETED */
  summary: MatchSummary | null;
  /** plain-text scorecard for the Share button; null until COMPLETED */
  shareText: string | null;
}

export interface PerformerLine {
  memberId: string;
  name: string;
  /** e.g. "54* (38)" for batters, "3/21 (4.0)" for bowlers */
  text: string;
}

export interface MatchSummary {
  result: string | null;
  toss: string | null;
  innings: { teamId: string; team: string; score: string; overs: string }[];
  playerOfTheMatch: {
    memberId: string;
    userId: string | null;
    name: string;
    teamId: string;
    team: string;
    points: number;
    reason: string;
  } | null;
  topPerformers: { teamId: string; team: string; batters: PerformerLine[]; bowlers: PerformerLine[] }[];
}

export function getScoring(matchId: string): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}`);
}

export function startMatch(
  matchId: string,
  data: {
    tossWinnerTeamId: string;
    tossDecision: 'BAT' | 'BOWL';
    oversPerInnings: number;
    lastManStands: boolean;
    homePlayerIds: string[];
    awayPlayerIds: string[];
    strikerId: string;
    nonStrikerId: string;
    bowlerId: string;
  },
): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}/start`, { method: 'POST', body: JSON.stringify(data) });
}

export function setPlayers(
  matchId: string,
  data: { strikerId?: string; nonStrikerId?: string; bowlerId?: string },
): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}/players`, { method: 'POST', body: JSON.stringify(data) });
}

export function recordBall(
  matchId: string,
  data: {
    runs: number;
    extraType: ExtraType;
    isWicket?: boolean;
    wicketType?: WicketType;
    dismissedId?: string;
    fielderId?: string;
  },
): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}/ball`, { method: 'POST', body: JSON.stringify(data) });
}

/** Replace one team's playing XI during the match. */
export function updateLineup(matchId: string, teamId: string, playerIds: string[]): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}/lineup`, { method: 'PATCH', body: JSON.stringify({ teamId, playerIds }) });
}

export function retireBatter(matchId: string, batsmanId: string, isOut: boolean): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}/retire`, { method: 'POST', body: JSON.stringify({ batsmanId, isOut }) });
}

export function endInnings(matchId: string): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}/end-innings`, { method: 'POST' });
}

export function undoLast(matchId: string): Promise<ScoringState> {
  return apiClient(`/scoring/${matchId}/undo`, { method: 'POST' });
}
