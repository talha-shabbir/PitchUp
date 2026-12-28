// The numbers behind the AI report (module 6.7). Everything is worked out here
// from the saved balls; the AI only explains them. Pure functions, no database.
import {
  BALLS_PER_OVER,
  battingCard,
  bowlerGetsWicket,
  bowlingCard,
  oversText,
  type BallRecord,
  type WicketType,
} from '../scoring/scoring.engine';
import { performancePoints } from '../scoring/summary.engine';

/** Matches scored ball by ball that a player needs before we say anything. */
export const MATCHES_NEEDED = 3;
/** Fewer balls than this say nothing about, for example, the middle overs. */
export const MIN_BALLS = 12;
/** The trend compares the last few matches with at least this many earlier ones. */
const RECENT_MATCHES = 3;
const MIN_EARLIER_MATCHES = 2;
const TREND_CHANGE = 0.2;

export interface Fact {
  id: string;
  /** results are only for teams */
  area: 'batting' | 'bowling' | 'results';
  label: string;
  value: string;
  /** what the number is based on, e.g. "42 balls" */
  note: string;
}

export type Trend = 'IMPROVING' | 'STEADY' | 'DROPPING';

/** What a report is made from, for a player or a team. */
export interface FactSet {
  /** how many matches the facts come from */
  matches: number;
  facts: Fact[];
  trend: Trend | null;
}

/** One innings in which the player batted or bowled. */
export interface PlayerInnings {
  matchId: string;
  /** null for old matches; the stages of the innings are then unknown */
  oversPerInnings: number | null;
  did: 'batted' | 'bowled';
  /** the player's TeamMember id in this innings */
  memberId: string;
  /** out in any way, including retired out */
  isOut: boolean;
  /** the balls the player faced, bowled or got out on, in order */
  balls: BallRecord[];
}

export const STAGES = [
  { id: 'early', label: 'in the early overs' },
  { id: 'middle', label: 'in the middle overs' },
  { id: 'late', label: 'in the last overs' },
];

export const WICKETS: { type: WicketType; id: string; label: string }[] = [
  { type: 'BOWLED', id: 'bowled', label: 'bowled' },
  { type: 'CAUGHT', id: 'caught', label: 'caught' },
  { type: 'LBW', id: 'lbw', label: 'lbw' },
  { type: 'STUMPED', id: 'stumped', label: 'stumped' },
  { type: 'HIT_WICKET', id: 'hit_wicket', label: 'hit wicket' },
  { type: 'RUN_OUT', id: 'run_out', label: 'run out' },
];

/** 0 = first third of the overs, 1 = middle, 2 = last; null when unknown */
export function stageOf(ball: BallRecord, overs: number | null) {
  if (!overs || overs < STAGES.length) return null;
  return Math.min(2, Math.floor((ball.overNumber * STAGES.length) / overs));
}

export const count = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;
export const oneDecimal = (n: number) => String(Math.round(n * 10) / 10);
export const percent = (part: number, whole: number) =>
  `${Math.round((part / whole) * 100)}%`;

export const isLegal = (b: BallRecord) =>
  b.extraType !== 'WIDE' && b.extraType !== 'NO_BALL';
const batRuns = (b: BallRecord) =>
  b.extraType === 'NONE' || b.extraType === 'NO_BALL' ? b.runs : 0;
export const isBoundary = (b: BallRecord) =>
  batRuns(b) === 4 || batRuns(b) === 6;
/** what counts against the bowler: not byes and leg-byes */
const conceded = (b: BallRecord) =>
  batRuns(b) +
  (b.extraType === 'WIDE' || b.extraType === 'NO_BALL' ? b.extras : 0);
export const sum = (balls: BallRecord[], of: (b: BallRecord) => number) =>
  balls.reduce((total, b) => total + of(b), 0);

function battingFacts(all: PlayerInnings[]): Fact[] {
  const innings = all.filter((i) => i.did === 'batted');
  if (innings.length === 0) return [];
  const facts: Fact[] = [];
  const add = (id: string, label: string, value: string, note: string) =>
    facts.push({ id: `bat_${id}`, area: 'batting', label, value, note });

  const faced = innings.map((i) => ({
    overs: i.oversPerInnings,
    balls: i.balls.filter(
      (b) => b.batsmanId === i.memberId && b.extraType !== 'WIDE',
    ),
  }));
  const balls = faced.flatMap((i) => i.balls);
  const runs = sum(balls, batRuns);
  const outs = innings.filter((i) => i.isOut).length;

  add('runs', 'Runs', String(runs), `${innings.length} innings`);
  if (outs > 0) {
    add(
      'average',
      'Batting average',
      oneDecimal(runs / outs),
      `out ${count(outs, 'time')}`,
    );
  }

  const strikeRate = (id: string, label: string, some: BallRecord[]) => {
    if (some.length < MIN_BALLS) return;
    const rate = (sum(some, batRuns) / some.length) * 100;
    add(id, label, oneDecimal(rate), `${some.length} balls`);
  };
  strikeRate('strike_rate', 'Strike rate', balls);
  if (balls.length >= MIN_BALLS) {
    const dots = balls.filter((b) => batRuns(b) === 0).length;
    const fours = balls.filter(isBoundary).length;
    const note = `${balls.length} balls`;
    add(
      'dots',
      'Balls faced without scoring',
      percent(dots, balls.length),
      note,
    );
    add(
      'boundaries',
      'Balls hit for 4 or 6',
      percent(fours, balls.length),
      note,
    );
  }
  strikeRate(
    'start',
    'Strike rate in the first 10 balls',
    faced.flatMap((i) => i.balls.slice(0, 10)),
  );
  strikeRate(
    'settled',
    'Strike rate after 10 balls',
    faced.flatMap((i) => i.balls.slice(10)),
  );
  STAGES.forEach((stage, n) =>
    strikeRate(
      stage.id,
      `Strike rate ${stage.label}`,
      faced.flatMap((i) => i.balls.filter((b) => stageOf(b, i.overs) === n)),
    ),
  );

  for (const w of WICKETS) {
    const times = innings.filter((i) =>
      i.balls.some(
        (b) => b.dismissedId === i.memberId && b.wicketType === w.type,
      ),
    ).length;
    if (times > 0) {
      add(
        `out_${w.id}`,
        `Out ${w.label}`,
        `${times} of ${outs}`,
        `out ${count(outs, 'time')}`,
      );
    }
  }
  return facts;
}

function bowlingFacts(all: PlayerInnings[]): Fact[] {
  const innings = all.filter((i) => i.did === 'bowled');
  if (innings.length === 0) return [];
  const facts: Fact[] = [];
  const add = (id: string, label: string, value: string, note: string) =>
    facts.push({ id: `bowl_${id}`, area: 'bowling', label, value, note });

  const bowled = innings.map((i) => ({
    overs: i.oversPerInnings,
    balls: i.balls.filter((b) => b.bowlerId === i.memberId),
  }));
  const balls = bowled.flatMap((i) => i.balls);
  const legal = balls.filter(isLegal).length;
  const wickets = balls.filter(
    (b) => b.isWicket && bowlerGetsWicket(b.wicketType),
  );
  const overs = `${oversText(legal)} overs`;

  add('wickets', 'Wickets', String(wickets.length), overs);
  if (wickets.length > 0) {
    add(
      'average',
      'Runs given per wicket',
      oneDecimal(sum(balls, conceded) / wickets.length),
      count(wickets.length, 'wicket'),
    );
  }

  const economy = (id: string, label: string, some: BallRecord[]) => {
    const n = some.filter(isLegal).length;
    if (n < MIN_BALLS) return;
    const rate = (sum(some, conceded) / n) * BALLS_PER_OVER;
    add(id, label, oneDecimal(rate), `${oversText(n)} overs`);
  };
  economy('economy', 'Runs given per over', balls);
  if (legal >= MIN_BALLS) {
    const dots = balls.filter((b) => isLegal(b) && conceded(b) === 0).length;
    const fours = balls.filter(isBoundary).length;
    add('dots', 'Balls without a run', percent(dots, legal), overs);
    add(
      'boundaries',
      'Balls hit for 4 or 6',
      percent(fours, balls.length),
      overs,
    );
    const wides = balls.filter((b) => b.extraType === 'WIDE').length;
    const noBalls = balls.filter((b) => b.extraType === 'NO_BALL').length;
    add('wides', 'Wides', String(wides), overs);
    add('no_balls', 'No-balls', String(noBalls), overs);
  }
  STAGES.forEach((stage, n) =>
    economy(
      stage.id,
      `Runs given per over ${stage.label}`,
      bowled.flatMap((i) => i.balls.filter((b) => stageOf(b, i.overs) === n)),
    ),
  );

  for (const w of WICKETS) {
    const times = wickets.filter((b) => b.wicketType === w.type).length;
    if (times > 0) {
      add(
        `wicket_${w.id}`,
        `Wickets: ${w.label}`,
        `${times} of ${wickets.length}`,
        overs,
      );
    }
  }
  return facts;
}

/** Points for one match, by the same rule as player of the match. */
function matchPoints(innings: PlayerInnings[]) {
  const mine = <T extends { memberId: string }>(
    did: PlayerInnings['did'],
    card: (balls: BallRecord[]) => T[],
  ) => {
    const inn = innings.find((i) => i.did === did);
    return inn
      ? (card(inn.balls).find((r) => r.memberId === inn.memberId) ?? null)
      : null;
  };
  return performancePoints(
    mine('batted', (balls) => battingCard(balls, () => '')),
    mine('bowled', bowlingCard),
  );
}

/** Averages of the recent and the earlier matches; null when there are too few. */
export function splitRecent(perMatch: number[]) {
  const earlier = perMatch.slice(0, -RECENT_MATCHES);
  if (earlier.length < MIN_EARLIER_MATCHES) return null;
  const mean = (list: number[]) =>
    list.reduce((a, b) => a + b, 0) / list.length;
  return { before: mean(earlier), now: mean(perMatch.slice(-RECENT_MATCHES)) };
}

export function trendOf(points: number[]): Trend | null {
  const split = splitRecent(points);
  if (!split) return null;
  const { before, now } = split;
  if (now > before * (1 + TREND_CHANGE)) return 'IMPROVING';
  if (now < before * (1 - TREND_CHANGE)) return 'DROPPING';
  return 'STEADY';
}

/** Everything we know about a player's game. `innings` is oldest match first. */
export function playerFacts(innings: PlayerInnings[]): FactSet {
  const byMatch = new Map<string, PlayerInnings[]>();
  for (const i of innings) {
    byMatch.set(i.matchId, [...(byMatch.get(i.matchId) ?? []), i]);
  }
  return {
    matches: byMatch.size,
    facts: [...battingFacts(innings), ...bowlingFacts(innings)],
    trend: trendOf([...byMatch.values()].map(matchPoints)),
  };
}

export type PlayerFacts = FactSet;
