// The numbers behind a team's AI report (module 6.7), worked out from the saved
// balls like a player's. Pure functions, no database.
import {
  BALLS_PER_OVER,
  oversText,
  type BallRecord,
} from '../scoring/scoring.engine';
import {
  count,
  isBoundary,
  isLegal,
  MIN_BALLS,
  oneDecimal,
  percent,
  splitRecent,
  STAGES,
  stageOf,
  sum,
  WICKETS,
  type Fact,
  type FactSet,
  type Trend,
} from './facts.engine';

/** The trend changes when the team is this many runs an over better or worse. */
const TREND_RUNS = 1;

/** One finished match, seen from the team's side. */
export interface TeamMatch {
  oversPerInnings: number | null;
  battedFirst: boolean;
  result: 'WON' | 'LOST' | 'TIED';
  /** every ball of the team's own innings */
  batted: BallRecord[];
  /** every ball the team bowled */
  bowled: BallRecord[];
}

/** For a team every run counts, extras too. */
const allRuns = (b: BallRecord) => b.runs + b.extras;

const runRate = (balls: BallRecord[]) => {
  const legal = balls.filter(isLegal).length;
  return legal ? (sum(balls, allRuns) / legal) * BALLS_PER_OVER : 0;
};

function resultFacts(matches: TeamMatch[]): Fact[] {
  const facts: Fact[] = [];
  const add = (id: string, label: string, some: TeamMatch[]) => {
    if (some.length === 0) return;
    const won = some.filter((m) => m.result === 'WON').length;
    const tied = some.filter((m) => m.result === 'TIED').length;
    facts.push({
      id: `result_${id}`,
      area: 'results',
      label,
      value: `${won} of ${some.length}`,
      note:
        count(some.length, 'match', 'matches') + (tied ? `, ${tied} tied` : ''),
    });
  };
  add('won', 'Matches won', matches);
  add(
    'won_batting_first',
    'Won when batting first',
    matches.filter((m) => m.battedFirst),
  );
  add(
    'won_chasing',
    'Won when chasing',
    matches.filter((m) => !m.battedFirst),
  );
  return facts;
}

/** Batting and bowling are the same sums, only seen from the other side. */
function sideFacts(area: 'batting' | 'bowling', matches: TeamMatch[]): Fact[] {
  const batting = area === 'batting';
  const innings = matches
    .map((m) => ({
      overs: m.oversPerInnings,
      balls: batting ? m.batted : m.bowled,
    }))
    .filter((i) => i.balls.length > 0);
  const balls = innings.flatMap((i) => i.balls);
  const legal = balls.filter(isLegal).length;
  if (legal < MIN_BALLS) return [];

  const facts: Fact[] = [];
  const overs = (n: number) => `${oversText(n)} overs`;
  const add = (id: string, label: string, value: string, note: string) =>
    facts.push({
      id: `${batting ? 'bat' : 'bowl'}_${id}`,
      area,
      label,
      value,
      note,
    });

  const runs = batting ? 'Runs scored per over' : 'Runs given per over';
  const wickets = batting ? 'Wickets lost' : 'Wickets taken';
  const out = balls.filter((b) => b.isWicket);

  add('run_rate', runs, oneDecimal(runRate(balls)), overs(legal));
  add('wickets', wickets, String(out.length), `${innings.length} innings`);
  add(
    'dots',
    batting ? 'Balls faced without a run' : 'Balls bowled without a run',
    percent(balls.filter((b) => isLegal(b) && allRuns(b) === 0).length, legal),
    overs(legal),
  );
  add(
    'boundaries',
    batting ? 'Balls hit for 4 or 6' : 'Balls hit for 4 or 6 against you',
    percent(balls.filter(isBoundary).length, balls.length),
    overs(legal),
  );
  if (!batting) {
    const extra = (type: BallRecord['extraType']) =>
      String(balls.filter((b) => b.extraType === type).length);
    add('wides', 'Wides', extra('WIDE'), overs(legal));
    add('no_balls', 'No-balls', extra('NO_BALL'), overs(legal));
  }

  STAGES.forEach((stage, n) => {
    const some = innings.flatMap((i) =>
      i.balls.filter((b) => stageOf(b, i.overs) === n),
    );
    const legalHere = some.filter(isLegal).length;
    if (legalHere < MIN_BALLS) return;
    const rate = oneDecimal(runRate(some));
    add(stage.id, `${runs} ${stage.label}`, rate, overs(legalHere));
    add(
      `wickets_${stage.id}`,
      `${wickets} ${stage.label}`,
      `${some.filter((b) => b.isWicket).length} of ${out.length}`,
      overs(legalHere),
    );
  });

  for (const w of WICKETS) {
    const times = out.filter((b) => b.wicketType === w.type).length;
    if (times === 0) continue;
    add(
      `wicket_${w.id}`,
      `${wickets}: ${w.label}`,
      `${times} of ${out.length}`,
      `${innings.length} innings`,
    );
  }
  return facts;
}

/** How much faster the team scores than its opponents, lately and before. */
function teamTrend(matches: TeamMatch[]): Trend | null {
  const split = splitRecent(
    matches.map((m) => runRate(m.batted) - runRate(m.bowled)),
  );
  if (!split) return null;
  const change = split.now - split.before;
  if (change > TREND_RUNS) return 'IMPROVING';
  if (change < -TREND_RUNS) return 'DROPPING';
  return 'STEADY';
}

/** Everything we know about how a team plays. `matches` is oldest first. */
export function teamFacts(matches: TeamMatch[]): FactSet {
  return {
    matches: matches.length,
    facts: [
      ...resultFacts(matches),
      ...sideFacts('batting', matches),
      ...sideFacts('bowling', matches),
    ],
    trend: teamTrend(matches),
  };
}
