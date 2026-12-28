// Pure statistics rules (module 6.6). No database access here, so every
// formula can be unit tested on its own. The service feeds it rows that were
// saved by live scoring when each innings finished.
import { oversText } from '../scoring/scoring.engine';

/** Rounds to 2 decimals; null stays null (used for "—" in the app). */
const round2 = (n: number | null) =>
  n === null ? null : Math.round(n * 100) / 100;

const ratio = (top: number, bottom: number) =>
  bottom === 0 ? null : top / bottom;

// ---------------------------------------------------------------- batting

export interface BatInput {
  matchId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
}

export interface BattingSummary {
  innings: number;
  notOuts: number;
  runs: number;
  balls: number;
  /** e.g. { runs: 54, notOut: true } shows as 54* */
  highest: { runs: number; notOut: boolean } | null;
  /** runs ÷ dismissals — null if never dismissed */
  average: number | null;
  /** runs per 100 balls — null if no balls faced */
  strikeRate: number | null;
  fours: number;
  sixes: number;
  thirties: number;
  fifties: number;
  hundreds: number;
}

export function battingSummary(rows: BatInput[]): BattingSummary {
  let runs = 0;
  let balls = 0;
  let fours = 0;
  let sixes = 0;
  let outs = 0;
  let thirties = 0;
  let fifties = 0;
  let hundreds = 0;
  let highest: BattingSummary['highest'] = null;

  for (const r of rows) {
    runs += r.runs;
    balls += r.balls;
    fours += r.fours;
    sixes += r.sixes;
    if (r.isOut) outs++;
    // a score counts once, in its highest band (a 104 is a hundred, not a fifty)
    if (r.runs >= 100) hundreds++;
    else if (r.runs >= 50) fifties++;
    else if (r.runs >= 30) thirties++;
    // higher score wins; on equal runs a not-out beats an out (54* > 54)
    if (
      !highest ||
      r.runs > highest.runs ||
      (r.runs === highest.runs && !r.isOut && !highest.notOut)
    ) {
      highest = { runs: r.runs, notOut: !r.isOut };
    }
  }

  return {
    innings: rows.length,
    notOuts: rows.length - outs,
    runs,
    balls,
    highest,
    average: round2(ratio(runs, outs)),
    strikeRate: round2(balls === 0 ? null : (runs / balls) * 100),
    fours,
    sixes,
    thirties,
    fifties,
    hundreds,
  };
}

// ---------------------------------------------------------------- bowling

export interface BowlInput {
  matchId: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
}

export interface BowlingSummary {
  innings: number;
  balls: number;
  /** cricket notation, e.g. "12.3" = 12 overs and 3 balls */
  overs: string;
  runs: number;
  wickets: number;
  maidens: number;
  /** runs per over — null if no balls bowled */
  economy: number | null;
  /** runs per wicket — null if no wickets */
  average: number | null;
  /** balls per wicket — null if no wickets */
  strikeRate: number | null;
  /** best innings: most wickets, then fewest runs, e.g. { wickets: 4, runs: 18 } = 4/18 */
  best: { wickets: number; runs: number } | null;
  threeWickets: number;
  fiveWickets: number;
}

export function bowlingSummary(rows: BowlInput[]): BowlingSummary {
  let balls = 0;
  let runs = 0;
  let wickets = 0;
  let maidens = 0;
  let threeWickets = 0;
  let fiveWickets = 0;
  let best: BowlingSummary['best'] = null;

  for (const r of rows) {
    balls += r.balls;
    runs += r.runs;
    wickets += r.wickets;
    maidens += r.maidens;
    if (r.wickets >= 5) fiveWickets++;
    else if (r.wickets >= 3) threeWickets++;
    if (
      !best ||
      r.wickets > best.wickets ||
      (r.wickets === best.wickets && r.runs < best.runs)
    ) {
      best = { wickets: r.wickets, runs: r.runs };
    }
  }

  return {
    innings: rows.length,
    balls,
    overs: oversText(balls),
    runs,
    wickets,
    maidens,
    economy: round2(balls === 0 ? null : runs / (balls / 6)),
    average: round2(ratio(runs, wickets)),
    strikeRate: round2(ratio(balls, wickets)),
    best,
    threeWickets,
    fiveWickets,
  };
}

/**
 * Distinct matches a player appeared in: batted, bowled, or `present` (in the
 * playing XI, or in the squad for a match that was never scored).
 */
export function matchesPlayed(
  bat: BatInput[],
  bowl: BowlInput[],
  present: { matchId: string }[] = [],
) {
  return new Set([...bat, ...bowl, ...present].map((r) => r.matchId)).size;
}

// ---------------------------------------------------------------- team

export type ResultLetter = 'W' | 'L' | 'T';

export interface TeamMatchInput {
  matchId: string;
  date: Date;
  opponent: string;
  /** null = tie / no result */
  winnerTeamId: string | null;
  /** e.g. "Lions won by 12 runs" */
  resultText: string | null;
  /** this team's completed innings totals */
  totals: { runs: number; wickets: number; legalBalls: number }[];
  /** won batting second: they stopped because they won, not for lack of runs */
  wonChase?: boolean;
}

export interface TeamRecord {
  played: number;
  won: number;
  lost: number;
  tied: number;
  /** won ÷ played × 100 — null before the first match */
  winPercent: number | null;
  highestTotal: { runs: number; wickets: number; overs: string } | null;
  lowestTotal: { runs: number; wickets: number; overs: string } | null;
  /** every match the team has played, newest first */
  results: {
    matchId: string;
    date: Date;
    opponent: string;
    result: ResultLetter;
    resultText: string | null;
  }[];
}

export function resultFor(
  teamId: string,
  winnerTeamId: string | null,
): ResultLetter {
  if (winnerTeamId === null) return 'T';
  return winnerTeamId === teamId ? 'W' : 'L';
}

export function teamRecord(
  teamId: string,
  matches: TeamMatchInput[],
): TeamRecord {
  let won = 0;
  let lost = 0;
  let tied = 0;
  type Total = NonNullable<TeamRecord['highestTotal']>;
  let highest: Total | null = null;
  let lowest: Total | null = null;

  for (const m of matches) {
    const r = resultFor(teamId, m.winnerTeamId);
    if (r === 'W') won++;
    else if (r === 'L') lost++;
    else tied++;

    for (const t of m.totals) {
      const total = {
        runs: t.runs,
        wickets: t.wickets,
        overs: oversText(t.legalBalls),
      };
      if (!highest || t.runs > highest.runs) highest = total;
      if (!m.wonChase && (!lowest || t.runs < lowest.runs)) lowest = total;
    }
  }

  const results = [...matches]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map((m) => ({
      matchId: m.matchId,
      date: m.date,
      opponent: m.opponent,
      result: resultFor(teamId, m.winnerTeamId),
      resultText: m.resultText,
    }));

  return {
    played: matches.length,
    won,
    lost,
    tied,
    winPercent: round2(matches.length ? (won / matches.length) * 100 : null),
    highestTotal: highest,
    lowestTotal: lowest,
    results,
  };
}
