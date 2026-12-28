// Rules for a result typed in by a captain. Pure functions, easy to test.

/** After this long without an answer the other captain's silence counts as yes. */
export const ACCEPT_AFTER_DAYS = 3;
const DAY = 24 * 60 * 60 * 1000;

const BALLS_PER_OVER = 6;
const MAX_WICKETS = 10;

interface Team {
  id: string;
  name: string;
}

export interface EnteredScore {
  teamId: string;
  runs: number;
  wickets: number;
  /** as written on a scoreboard: "10" or "9.3" */
  overs: string;
}

export interface EnteredResult {
  /** null = tie */
  winnerTeamId: string | null;
  margin?: number;
  marginType?: 'RUNS' | 'WICKETS';
  scores?: EnteredScore[];
}

/** What the database keeps for each entered result. */
export interface StoredResult {
  id: string;
  enteredByTeamId: string;
  winnerTeamId: string | null;
  margin: number | null;
  marginType: 'RUNS' | 'WICKETS' | null;
  hostRuns: number | null;
  hostWickets: number | null;
  hostBalls: number | null;
  awayRuns: number | null;
  awayWickets: number | null;
  awayBalls: number | null;
  createdAt: Date;
  acceptedAt: Date | null;
}

/** "9.3" → 57 balls. Null when it isn't a real number of overs. */
export function oversToBalls(overs: string): number | null {
  const match = /^(\d{1,2})(?:\.([0-5]))?$/.exec(overs.trim());
  if (!match) return null;
  return Number(match[1]) * BALLS_PER_OVER + Number(match[2] ?? 0);
}

const ballsToOvers = (balls: number) =>
  balls % BALLS_PER_OVER
    ? `${Math.floor(balls / BALLS_PER_OVER)}.${balls % BALLS_PER_OVER}`
    : String(balls / BALLS_PER_OVER);

/** Checks that the details make sense together. Returns an error message or null. */
export function resultError(
  result: EnteredResult,
  host: Team,
  away: Team,
): string | null {
  const teams = [host, away];
  const { winnerTeamId, margin, marginType, scores = [] } = result;
  const winner = teams.find((t) => t.id === winnerTeamId);
  if (winnerTeamId !== null && !winner) {
    return 'The winner must be one of the two teams';
  }
  if ((margin === undefined) !== (marginType === undefined)) {
    return 'Enter the margin and choose runs or wickets';
  }
  if (margin !== undefined && !winner) return 'A tie has no winning margin';
  if (marginType === 'WICKETS' && margin! > MAX_WICKETS) {
    return `A team can win by ${MAX_WICKETS} wickets at most`;
  }

  if (new Set(scores.map((s) => s.teamId)).size !== scores.length) {
    return 'Enter one score for each team';
  }
  for (const s of scores) {
    const team = teams.find((t) => t.id === s.teamId);
    if (!team) return 'Scores must belong to the two teams';
    if (!oversToBalls(s.overs)) {
      return `Overs for ${team.name} should look like 10 or 9.3`;
    }
  }
  if (scores.length < 2) return null;

  // with both scores known, they have to agree with the result
  if (!winner) {
    return scores[0].runs === scores[1].runs
      ? null
      : 'The scores are different, so this was not a tie';
  }
  const won = scores.find((s) => s.teamId === winner.id)!;
  const lost = scores.find((s) => s.teamId !== winner.id)!;
  // level scores are fine: a super over can decide the winner
  if (won.runs < lost.runs) {
    return `${winner.name} can't have won with fewer runs`;
  }
  if (marginType === 'RUNS' && margin !== won.runs - lost.runs) {
    return `These scores make it a win by ${won.runs - lost.runs} runs`;
  }
  return null;
}

/** "Lions won by 12 runs", "Lions won" or "Match tied". */
export function resultText(
  result: Pick<StoredResult, 'winnerTeamId' | 'margin' | 'marginType'>,
  host: Team,
  away: Team,
): string {
  if (result.winnerTeamId === null) return 'Match tied';
  const winner = result.winnerTeamId === host.id ? host : away;
  if (!result.margin) return `${winner.name} won`;
  const unit = result.marginType === 'WICKETS' ? 'wicket' : 'run';
  return `${winner.name} won by ${result.margin} ${unit}${result.margin === 1 ? '' : 's'}`;
}

/** The team totals that were entered, in the shape an innings has. */
export function enteredTotals(
  r: StoredResult,
  hostId: string,
  awayId: string,
): { teamId: string; runs: number; wickets: number; legalBalls: number }[] {
  const total = (
    teamId: string,
    runs: number | null,
    wickets: number | null,
    legalBalls: number | null,
  ) =>
    runs === null || wickets === null || legalBalls === null
      ? []
      : [{ teamId, runs, wickets, legalBalls }];
  return [
    ...total(hostId, r.hostRuns, r.hostWickets, r.hostBalls),
    ...total(awayId, r.awayRuns, r.awayWickets, r.awayBalls),
  ];
}

export const acceptsAt = (enteredAt: Date) =>
  new Date(enteredAt.getTime() + ACCEPT_AFTER_DAYS * DAY);

/** Agreed, but its time has passed without being scored or given a result. */
export const isOverdue = (match: { status: string; matchDateTime: Date }) =>
  match.status === 'CONFIRMED' && match.matchDateTime.getTime() <= Date.now();

/**
 * The entered result as the app sees it. Null when there is none, or when it no
 * longer matters because the match was cancelled or scored instead.
 */
export function presentResult(
  match: { status: string; result: StoredResult | null },
  host: Team,
  away: Team,
) {
  const r = match.result;
  if (!r || (!r.acceptedAt && match.status !== 'CONFIRMED')) return null;
  return {
    id: r.id,
    enteredByTeamId: r.enteredByTeamId,
    winnerTeamId: r.winnerTeamId,
    text: resultText(r, host, away),
    scores: enteredTotals(r, host.id, away.id).map((t) => ({
      teamId: t.teamId,
      runs: t.runs,
      wickets: t.wickets,
      overs: ballsToOvers(t.legalBalls),
    })),
    accepted: r.acceptedAt !== null,
    acceptsAt: acceptsAt(r.createdAt),
  };
}
