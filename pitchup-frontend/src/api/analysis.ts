import { apiClient } from './client';

/** A number the server worked out from the saved balls. */
export interface Fact {
  id: string;
  /** results are only for teams */
  area: 'batting' | 'bowling' | 'results';
  label: string;
  value: string;
  /** what it is based on, e.g. "42 balls" */
  note: string;
}

export type Trend = 'IMPROVING' | 'STEADY' | 'DROPPING';

export interface ReportPoint {
  title: string;
  text: string;
  fact: Fact;
}

export interface Report {
  summary: string;
  strengths: ReportPoint[];
  weaknesses: ReportPoint[];
  tips: ReportPoint[];
  trend: Trend | null;
  /** how many matches it was made from */
  matches: number;
  createdAt: string;
  /** false once there are newer matches than the report knows about */
  upToDate: boolean;
}

export interface Analysis {
  matches: number;
  /** how many more matches scored ball by ball are needed; 0 = enough */
  matchesNeeded: number;
  facts: Fact[];
  trend: Trend | null;
  /** false = the server can't write reports, only show the facts */
  aiAvailable: boolean;
  reportsLeftToday: number;
  report: Report | null;
  /** only for teams: false = a player, who can read but not make reports */
  canCreate?: boolean;
}

// The AI needs longer than our usual limit to write a report.
const REPORT_TIMEOUT_MS = 60_000;

export function getMyAnalysis(): Promise<Analysis> {
  return apiClient('/analysis/me');
}

export function createMyReport(): Promise<Analysis> {
  return apiClient('/analysis/me', { method: 'POST' }, REPORT_TIMEOUT_MS);
}

export function getTeamAnalysis(teamId: string): Promise<Analysis> {
  return apiClient(`/analysis/team/${teamId}`);
}

export function createTeamReport(teamId: string): Promise<Analysis> {
  return apiClient(`/analysis/team/${teamId}`, { method: 'POST' }, REPORT_TIMEOUT_MS);
}
