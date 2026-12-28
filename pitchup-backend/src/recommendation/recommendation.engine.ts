// Pure scoring rules for 6.3 Smart Recommendations.
// No database calls here: the service loads the data, this file decides how
// well each open match request fits the caller's team. That keeps the rules
// easy to unit test and easy to explain (a points table, not machine learning).

import { areNearby } from '../city/city';

export const SKILL_ORDER = [
  'BEGINNER',
  'INTERMEDIATE',
  'ADVANCED',
  'PROFESSIONAL',
] as const;

export const POINTS = {
  sameCity: 30,
  nearbyCity: 20,
  exactLevel: 25,
  anyLevel: 15,
  nearLevel: 10,
  sameFormat: 20,
  thisWeek: 15,
  activeHost: 10,
} as const;

// a perfect fit is 100; below half it isn't worth calling a recommendation
export const MIN_SCORE = 50;

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

// null on any field means "not known" and simply earns no points for that rule
export interface TeamProfile {
  city: string | null;
  skillLevel: string | null;
  preferredFormat: string | null;
}

export interface RequestProfile {
  city: string | null;
  skillLevel: string | null; // the opponent level the host wants; null = any level
  preferredFormat: string | null;
  matchDateTime: Date;
}

export interface ScoreContext {
  now: Date;
  hostCompletedMatches: number;
}

export interface ScoreResult {
  score: number;
  reasons: string[];
}

const norm = (s: string | null) => s?.trim().toLowerCase() || null;

function levelGap(a: string | null, b: string | null): number | null {
  if (!a || !b) return null;
  const i = SKILL_ORDER.indexOf(a as (typeof SKILL_ORDER)[number]);
  const j = SKILL_ORDER.indexOf(b as (typeof SKILL_ORDER)[number]);
  if (i < 0 || j < 0) return null;
  return Math.abs(i - j);
}

export function scoreRequest(
  team: TeamProfile,
  request: RequestProfile,
  ctx: ScoreContext,
): ScoreResult {
  let score = 0;
  const reasons: string[] = [];

  const myCity = norm(team.city);
  if (myCity && myCity === norm(request.city)) {
    score += POINTS.sameCity;
    reasons.push('Same city');
  } else if (team.city && request.city && areNearby(team.city, request.city)) {
    score += POINTS.nearbyCity;
    reasons.push('Nearby city');
  }

  const gap = levelGap(team.skillLevel, request.skillLevel);
  if (!request.skillLevel) {
    score += POINTS.anyLevel;
    reasons.push('Open to any level');
  } else if (gap === 0) {
    score += POINTS.exactLevel;
    reasons.push('Your level');
  } else if (gap === 1) {
    score += POINTS.nearLevel;
    reasons.push('Similar level');
  }

  if (
    team.preferredFormat &&
    team.preferredFormat === request.preferredFormat
  ) {
    score += POINTS.sameFormat;
    reasons.push('Your format');
  }

  const msAway = request.matchDateTime.getTime() - ctx.now.getTime();
  if (msAway >= 0 && msAway <= WEEK_MS) {
    score += POINTS.thisWeek;
    reasons.push('This week');
  }

  if (ctx.hostCompletedMatches > 0) {
    score += POINTS.activeHost;
    reasons.push('Active team');
  }

  return { score, reasons };
}

/** The calendar day in Pakistan (UTC+5 all year), e.g. "2026-12-29". */
export function matchDay(date: Date): string {
  return new Date(date.getTime() + 5 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);
}

export interface Scored<T> extends ScoreResult {
  item: T;
  matchDateTime: Date;
}

// Highest score first; on a tie the sooner match wins. Weak fits are dropped,
// even when that leaves nothing to recommend.
export function rankRecommendations<T>(
  scored: Scored<T>[],
  limit = 5,
): Scored<T>[] {
  return scored
    .filter((s) => s.score >= MIN_SCORE)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.matchDateTime.getTime() - b.matchDateTime.getTime(),
    )
    .slice(0, limit);
}
