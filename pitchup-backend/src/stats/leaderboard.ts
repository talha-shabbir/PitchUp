// Pure leaderboard rules. The database adds up each player's and team's
// numbers; this file decides the order, the shared places and who is shown.

export const TOP = 20;

export interface BatterTotals {
  id: string;
  name: string;
  runs: number;
  balls: number;
}

export interface BowlerTotals {
  id: string;
  name: string;
  wickets: number;
  runs: number;
  balls: number;
}

export interface TeamTotals {
  id: string;
  name: string;
  won: number;
  played: number;
}

/** Below zero when `a` belongs higher on the list; 0 when they are level. */
type Compare<T> = (a: T, b: T) => number;

/** Most runs, then the higher strike rate. */
export const byRuns: Compare<BatterTotals> = (a, b) =>
  b.runs - a.runs || perBall(b.runs, b.balls) - perBall(a.runs, a.balls);

/** Most wickets, then the lower economy. */
export const byWickets: Compare<BowlerTotals> = (a, b) =>
  b.wickets - a.wickets || perBall(a.runs, a.balls) - perBall(b.runs, b.balls);

/** Most wins, then the higher win percentage (fewer matches for those wins). */
export const byWins: Compare<TeamTotals> = (a, b) =>
  b.won - a.won || a.played - b.played;

const perBall = (runs: number, balls: number) =>
  balls === 0 ? 0 : runs / balls;

export type Ranked<T> = T & { rank: number; mine: boolean };

/** The user's own row, and what is needed to reach the place above. */
export type MyRow<T> = Ranked<T> & {
  /** null in first place; a gap of 0 means level, but behind on the tie-break */
  next: { rank: number; gap: number } | null;
};

/**
 * Sorts the rows and gives each a place. Level rows share one and the next
 * place is skipped (1, 2, 2, 4). `scoreOf` is the number the list is about.
 * `me` is the best row that belongs to the user, wherever it is.
 */
export function rankRows<T extends { id: string; name: string }>(
  rows: T[],
  compare: Compare<T>,
  scoreOf: (row: T) => number,
  myIds: string[],
): { top: Ranked<T>[]; me: MyRow<T> | null; total: number } {
  const sorted = [...rows].sort(
    // level rows are listed by name, so the order never jumps around
    (a, b) =>
      compare(a, b) || a.name.localeCompare(b.name) || a.id.localeCompare(b.id),
  );
  const ranked: Ranked<T>[] = [];
  sorted.forEach((row, i) => {
    const level = i > 0 && compare(sorted[i - 1], row) === 0;
    ranked.push({
      ...row,
      rank: level ? ranked[i - 1].rank : i + 1,
      mine: myIds.includes(row.id),
    });
  });

  const mine = ranked.find((r) => r.mine);
  const above = mine && ranked.filter((r) => r.rank < mine.rank).at(-1);
  return {
    top: ranked.slice(0, TOP),
    me: mine
      ? {
          ...mine,
          next: above
            ? { rank: above.rank, gap: scoreOf(above) - scoreOf(mine) }
            : null,
        }
      : null,
    total: ranked.length,
  };
}

/** Pakistan is 5 hours ahead of UTC all year round. */
const PAKISTAN_MS = 5 * 60 * 60 * 1000;

/** The moment this year began in Pakistan. */
export function startOfYear(now: Date): Date {
  const year = new Date(now.getTime() + PAKISTAN_MS).getUTCFullYear();
  return new Date(Date.UTC(year, 0, 1) - PAKISTAN_MS);
}
