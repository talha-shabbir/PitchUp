// Pure cricket scoring rules. No database access here, so it is easy to test.

export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE';
export type WicketType =
  'BOWLED' | 'CAUGHT' | 'LBW' | 'RUN_OUT' | 'STUMPED' | 'HIT_WICKET';

export const BALLS_PER_OVER = 6;

export interface BallRecord {
  sequence: number;
  overNumber: number;
  batsmanId: string;
  nonStrikerId: string | null; // null = the last man was batting alone
  bowlerId: string;
  runs: number; // runs off the bat
  extraType: ExtraType;
  extras: number; // extra runs incl. the wide/no-ball penalty
  isWicket: boolean;
  wicketType: WicketType | null;
  dismissedId: string | null;
  fielderId: string | null;
}

/**
 * Turns what the scorer tapped into runs for the batsman and extras.
 * `runs` means: runs off the bat (normal / no-ball) or runs taken (wide / bye / leg-bye).
 */
export function resolveDelivery(runs: number, extraType: ExtraType) {
  switch (extraType) {
    case 'WIDE':
      return { batRuns: 0, extras: 1 + runs, legal: false };
    case 'NO_BALL':
      return { batRuns: runs, extras: 1, legal: false };
    case 'BYE':
    case 'LEG_BYE':
      return { batRuns: 0, extras: runs, legal: true };
    default:
      return { batRuns: runs, extras: 0, legal: true };
  }
}

/** Which dismissals are possible on each kind of delivery. Returns an error message or null. */
export function wicketError(
  extraType: ExtraType,
  wicketType: WicketType,
): string | null {
  if (extraType === 'NO_BALL' && wicketType !== 'RUN_OUT') {
    return 'Only a run out is possible off a no-ball';
  }
  if (
    extraType === 'WIDE' &&
    !['RUN_OUT', 'STUMPED', 'HIT_WICKET'].includes(wicketType)
  ) {
    return 'Only run out, stumped or hit wicket are possible off a wide';
  }
  if (
    (extraType === 'BYE' || extraType === 'LEG_BYE') &&
    wicketType !== 'RUN_OUT'
  ) {
    return 'Only a run out is possible on a bye or leg-bye';
  }
  return null;
}

export const bowlerGetsWicket = (type: WicketType | null) =>
  !!type && type !== 'RUN_OUT';

/**
 * Who is on strike after a delivery. Odd runs swap ends, a dismissed batsman
 * leaves an empty slot (the scorer picks the new batsman) and the batsmen swap
 * ends at the end of an over. The last man batting alone always keeps the strike.
 */
export function nextCrease(
  crease: { strikerId: string; nonStrikerId: string | null },
  runsTaken: number,
  dismissedId: string | null,
  overEnded: boolean,
) {
  if (!crease.nonStrikerId) {
    const isOut = dismissedId === crease.strikerId;
    return { strikerId: isOut ? null : crease.strikerId, nonStrikerId: null };
  }
  let striker: string | null = crease.strikerId;
  let nonStriker: string | null = crease.nonStrikerId;
  if (runsTaken % 2 === 1) [striker, nonStriker] = [nonStriker, striker];
  if (dismissedId) {
    if (striker === dismissedId) striker = null;
    else if (nonStriker === dismissedId) nonStriker = null;
  }
  if (overEnded) [striker, nonStriker] = [nonStriker, striker];
  return { strikerId: striker, nonStrikerId: nonStriker };
}

export const oversText = (legalBalls: number) =>
  `${Math.floor(legalBalls / BALLS_PER_OVER)}.${legalBalls % BALLS_PER_OVER}`;

export interface BattingRow {
  memberId: string;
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
  balls: number;
  overs: string;
  runs: number;
  wickets: number;
  maidens: number;
  wides: number;
  noBalls: number;
  economy: number;
}

function dismissalText(ball: BallRecord, name: (id: string | null) => string) {
  const bowler = name(ball.bowlerId);
  const fielder = name(ball.fielderId);
  switch (ball.wicketType) {
    case 'BOWLED':
      return `b ${bowler}`;
    case 'CAUGHT':
      return ball.fielderId && ball.fielderId !== ball.bowlerId
        ? `c ${fielder} b ${bowler}`
        : `c & b ${bowler}`;
    case 'LBW':
      return `lbw b ${bowler}`;
    case 'STUMPED':
      return `st ${fielder} b ${bowler}`;
    case 'HIT_WICKET':
      return `hit wicket b ${bowler}`;
    case 'RUN_OUT':
      return ball.fielderId ? `run out (${fielder})` : 'run out';
    default:
      return 'out';
  }
}

/**
 * Batting card for one innings. `atCrease` adds batsmen who are in but have
 * not faced a ball yet, so they still appear on the card. `retired` are off
 * the field hurt: not out, but shown as retired. `retiredOut` chose to leave,
 * which counts as out.
 */
export function battingCard(
  balls: BallRecord[],
  name: (id: string | null) => string,
  atCrease: (string | null)[] = [],
  retired: string[] = [],
  retiredOut: string[] = [],
): BattingRow[] {
  const rows = new Map<string, BattingRow>();
  const ensure = (id: string) => {
    if (!rows.has(id)) {
      rows.set(id, {
        memberId: id,
        position: rows.size + 1,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        isOut: false,
        dismissal: null,
        strikeRate: 0,
      });
    }
    return rows.get(id)!;
  };

  for (const ball of [...balls].sort((a, b) => a.sequence - b.sequence)) {
    const striker = ensure(ball.batsmanId);
    if (ball.nonStrikerId) ensure(ball.nonStrikerId);
    if (ball.extraType !== 'WIDE') striker.balls += 1;
    if (ball.extraType === 'NONE' || ball.extraType === 'NO_BALL') {
      striker.runs += ball.runs;
      if (ball.runs === 4) striker.fours += 1;
      if (ball.runs === 6) striker.sixes += 1;
    }
    if (ball.isWicket && ball.dismissedId) {
      const out = ensure(ball.dismissedId);
      out.isOut = true;
      out.dismissal = dismissalText(ball, name);
    }
  }
  for (const id of atCrease) if (id) ensure(id);
  for (const id of retired) ensure(id).dismissal = 'retired hurt';
  for (const id of retiredOut) {
    const row = ensure(id);
    row.isOut = true;
    row.dismissal = 'retired out';
  }

  return [...rows.values()]
    .map((r) => ({
      ...r,
      strikeRate: r.balls ? Math.round((r.runs / r.balls) * 10000) / 100 : 0,
    }))
    .sort((a, b) => a.position - b.position);
}

export function bowlingCard(balls: BallRecord[]): BowlingRow[] {
  const rows = new Map<
    string,
    BowlingRow & { overRuns: Map<number, { legal: number; runs: number }> }
  >();
  for (const ball of [...balls].sort((a, b) => a.sequence - b.sequence)) {
    if (!rows.has(ball.bowlerId)) {
      rows.set(ball.bowlerId, {
        memberId: ball.bowlerId,
        balls: 0,
        overs: '0.0',
        runs: 0,
        wickets: 0,
        maidens: 0,
        wides: 0,
        noBalls: 0,
        economy: 0,
        overRuns: new Map(),
      });
    }
    const row = rows.get(ball.bowlerId)!;
    const legal =
      ball.extraType === 'NONE' ||
      ball.extraType === 'BYE' ||
      ball.extraType === 'LEG_BYE';
    // byes and leg-byes are not charged to the bowler
    const conceded =
      ball.extraType === 'NONE'
        ? ball.runs
        : ball.extraType === 'NO_BALL'
          ? ball.runs + ball.extras
          : ball.extraType === 'WIDE'
            ? ball.extras
            : 0;
    if (legal) row.balls += 1;
    row.runs += conceded;
    if (ball.isWicket && bowlerGetsWicket(ball.wicketType)) row.wickets += 1;
    if (ball.extraType === 'WIDE') row.wides += 1;
    if (ball.extraType === 'NO_BALL') row.noBalls += 1;
    const over = row.overRuns.get(ball.overNumber) ?? { legal: 0, runs: 0 };
    over.legal += legal ? 1 : 0;
    over.runs += conceded;
    row.overRuns.set(ball.overNumber, over);
  }

  return [...rows.values()].map(({ overRuns, ...r }) => ({
    ...r,
    overs: oversText(r.balls),
    maidens: [...overRuns.values()].filter(
      (o) => o.legal === BALLS_PER_OVER && o.runs === 0,
    ).length,
    economy: r.balls
      ? Math.round((r.runs / (r.balls / BALLS_PER_OVER)) * 100) / 100
      : 0,
  }));
}

/** Short label for a ball in the "this over" strip, e.g. "4", "W", "1wd", "2nb", "1lb". */
export function ballLabel(
  ball: Pick<BallRecord, 'runs' | 'extraType' | 'extras' | 'isWicket'>,
) {
  if (ball.isWicket) return 'W';
  switch (ball.extraType) {
    case 'WIDE':
      return ball.extras > 1 ? `${ball.extras - 1}+wd` : 'wd';
    case 'NO_BALL':
      return ball.runs ? `${ball.runs}+nb` : 'nb';
    case 'BYE':
      return `${ball.extras}b`;
    case 'LEG_BYE':
      return `${ball.extras}lb`;
    default:
      return ball.runs === 0 ? '•' : String(ball.runs);
  }
}

export interface InningsTotals {
  battingTeamId: string;
  runs: number;
  wickets: number;
}

/**
 * How many wickets end an innings. Normally the last batsman has no partner
 * left, so it is one fewer than the players; with "last man stands" he bats on.
 */
export const wicketsToFall = (sideSize: number, lastManStands = false) =>
  lastManStands ? sideSize : sideSize - 1;

/** Result once both innings are complete. */
export function matchResult(
  first: InningsTotals,
  second: InningsTotals,
  secondSideSize: number,
  lastManStands = false,
) {
  if (second.runs > first.runs) {
    const margin =
      wicketsToFall(secondSideSize, lastManStands) - second.wickets;
    return {
      winnerTeamId: second.battingTeamId,
      margin,
      by: 'wickets' as const,
    };
  }
  if (first.runs > second.runs) {
    return {
      winnerTeamId: first.battingTeamId,
      margin: first.runs - second.runs,
      by: 'runs' as const,
    };
  }
  return { winnerTeamId: null, margin: 0, by: 'tie' as const };
}

/** Has the innings finished after the latest ball? */
export function inningsOver(params: {
  legalBalls: number;
  wickets: number;
  runs: number;
  oversPerInnings: number;
  battingSideSize: number;
  target: number | null;
  lastManStands?: boolean;
}) {
  if (params.target !== null && params.runs >= params.target) return 'target';
  if (
    params.wickets >=
    wicketsToFall(params.battingSideSize, params.lastManStands)
  )
    return 'all_out';
  if (params.legalBalls >= params.oversPerInnings * BALLS_PER_OVER)
    return 'overs';
  return null;
}

// ---------- batsmen who retire ----------

export interface RetirementRecord {
  memberId: string;
  /** retired out: a wicket, and they can't bat again */
  isOut: boolean;
  /** the last ball bowled before they left; 0 = none yet */
  afterSequence: number;
}

interface InningsProgress {
  balls: Pick<BallRecord, 'sequence' | 'batsmanId' | 'nonStrikerId'>[];
  retirements: RetirementRecord[];
  strikerId: string | null;
  nonStrikerId: string | null;
}

/** Batsmen who chose to leave and are out. */
export const retiredOut = (
  retirements: Pick<RetirementRecord, 'memberId' | 'isOut'>[],
) => retirements.filter((r) => r.isOut).map((r) => r.memberId);

/** Everyone who can't bat again in this innings. */
export const outBatsmen = (inn: {
  balls: { dismissedId: string | null }[];
  retirements: Pick<RetirementRecord, 'memberId' | 'isOut'>[];
}) => [
  ...inn.balls.flatMap((b) => b.dismissedId ?? []),
  ...retiredOut(inn.retirements),
];

/**
 * Batsmen who are off the field hurt right now. Someone who came back is at the
 * crease, or was there for a ball bowled after they retired.
 */
export function retiredBatsmen(inn: InningsProgress): string[] {
  const latest = new Map<string, number>();
  const out = new Set(retiredOut(inn.retirements));
  for (const r of inn.retirements) {
    latest.set(
      r.memberId,
      Math.max(r.afterSequence, latest.get(r.memberId) ?? 0),
    );
  }
  return [...latest]
    .filter(
      ([id, after]) =>
        !out.has(id) &&
        id !== inn.strikerId &&
        id !== inn.nonStrikerId &&
        !inn.balls.some(
          (b) =>
            b.sequence > after && (b.batsmanId === id || b.nonStrikerId === id),
        ),
    )
    .map(([id]) => id);
}

interface BattingSide {
  strikerId: string | null;
  nonStrikerId: string | null;
  side: string[];
  out: string[];
  retired: string[];
  lastManStands?: boolean;
}

/** Nobody fit is waiting to bat: all others are in, out or retired hurt. */
const nobodyWaiting = ({
  strikerId,
  nonStrikerId,
  side,
  out,
  retired,
}: BattingSide) =>
  side.every(
    (id) =>
      id === strikerId ||
      id === nonStrikerId ||
      out.includes(id) ||
      retired.includes(id),
  );

/**
 * The one batsman who may bat on alone under "last man stands", or null. Someone
 * who retired hurt may still come back, so then it is the scorer's choice.
 */
export function loneBatsman(params: BattingSide): string | null {
  const { strikerId, nonStrikerId, lastManStands } = params;
  if (!lastManStands || (strikerId && nonStrikerId)) return null;
  return nobodyWaiting(params) ? (strikerId ?? nonStrikerId) : null;
}

/**
 * The scorer may close an innings by hand only when a batsman is needed and
 * everyone left to bat has retired hurt.
 */
export function canEndInnings(params: BattingSide) {
  const { strikerId, nonStrikerId, retired } = params;
  if ((strikerId && nonStrikerId) || retired.length === 0) return false;
  if (loneBatsman(params)) return false; // he can bat on
  return nobodyWaiting(params);
}

/** Score and overs at each wicket, including batsmen who retired out. */
export function fallOfWickets(
  balls: BallRecord[],
  retirements: RetirementRecord[],
  name: (id: string | null) => string,
) {
  const falls = [
    ...balls
      .filter((b) => b.isWicket)
      .map((b) => ({ at: b.sequence, id: b.dismissedId })),
    ...retirements
      .filter((r) => r.isOut)
      .map((r) => ({ at: r.afterSequence, id: r.memberId })),
  ].sort((a, b) => a.at - b.at); // the ball's own wicket stays first
  return falls.map(({ at, id }, i) => {
    const upTo = balls.filter((b) => b.sequence <= at);
    return {
      wicket: i + 1,
      runs: upTo.reduce((s, b) => s + b.runs + b.extras, 0),
      overs: oversText(
        upTo.filter((b) => b.extraType !== 'WIDE' && b.extraType !== 'NO_BALL')
          .length,
      ),
      batsman: name(id),
    };
  });
}

export type LastAction = 'BALL' | 'RETIREMENT' | 'END_INNINGS';

/** What undo would take back in this innings, or null if nothing happened yet. */
export function lastAction(inn: {
  endedEarly: boolean;
  balls: unknown[];
  retirements: { afterSequence: number }[];
}): LastAction | null {
  if (inn.endedEarly) return 'END_INNINGS';
  if (inn.retirements.some((r) => r.afterSequence >= inn.balls.length)) {
    return 'RETIREMENT';
  }
  return inn.balls.length > 0 ? 'BALL' : null;
}
