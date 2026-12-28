import {
  battingSummary,
  bowlingSummary,
  matchesPlayed,
  teamRecord,
  type BatInput,
  type BowlInput,
  type TeamMatchInput,
} from './stats.engine';

const bat = (
  runs: number,
  balls: number,
  isOut: boolean,
  extra: Partial<BatInput> = {},
): BatInput => ({
  matchId: 'm1',
  runs,
  balls,
  fours: 0,
  sixes: 0,
  isOut,
  ...extra,
});
const bowl = (
  balls: number,
  runs: number,
  wickets: number,
  extra: Partial<BowlInput> = {},
): BowlInput => ({
  matchId: 'm1',
  balls,
  runs,
  wickets,
  maidens: 0,
  ...extra,
});

describe('battingSummary', () => {
  it('divides runs by dismissals, not innings (not-outs raise the average)', () => {
    const s = battingSummary([
      bat(40, 30, true),
      bat(20, 10, false),
      bat(30, 20, true),
    ]);
    expect(s.innings).toBe(3);
    expect(s.notOuts).toBe(1);
    expect(s.runs).toBe(90);
    expect(s.average).toBe(45); // 90 / 2 outs
    expect(s.strikeRate).toBe(150); // 90 runs off 60 balls
  });

  it('has no average when never dismissed and no strike rate with no balls', () => {
    const s = battingSummary([bat(0, 0, false)]);
    expect(s.average).toBeNull();
    expect(s.strikeRate).toBeNull();
  });

  it('returns empty totals for a player who never batted', () => {
    const s = battingSummary([]);
    expect(s).toMatchObject({
      innings: 0,
      runs: 0,
      highest: null,
      average: null,
    });
  });

  it('counts each score once in its highest milestone band', () => {
    const s = battingSummary([
      bat(104, 70, true),
      bat(50, 40, true),
      bat(35, 30, true),
      bat(29, 20, true),
    ]);
    expect(s.hundreds).toBe(1);
    expect(s.fifties).toBe(1);
    expect(s.thirties).toBe(1);
  });

  it('prefers a not-out for the highest score when runs are equal', () => {
    expect(
      battingSummary([bat(54, 40, true), bat(54, 38, false)]).highest,
    ).toEqual({ runs: 54, notOut: true });
    expect(
      battingSummary([bat(60, 40, true), bat(54, 38, false)]).highest,
    ).toEqual({ runs: 60, notOut: false });
  });

  it('adds up boundaries and rounds the strike rate to 2 decimals', () => {
    const s = battingSummary([
      bat(10, 7, true, { fours: 1, sixes: 1 }),
      bat(4, 1, true, { fours: 1 }),
    ]);
    expect(s.fours).toBe(2);
    expect(s.sixes).toBe(1);
    expect(s.strikeRate).toBe(175); // 14 / 8
    expect(battingSummary([bat(10, 3, true)]).strikeRate).toBe(333.33);
  });
});

describe('bowlingSummary', () => {
  it('calculates overs, economy, average and strike rate', () => {
    const s = bowlingSummary([bowl(24, 30, 2), bowl(15, 20, 1)]); // 39 balls = 6.3 overs
    expect(s.overs).toBe('6.3');
    expect(s.runs).toBe(50);
    expect(s.wickets).toBe(3);
    expect(s.economy).toBe(7.69); // 50 / 6.5
    expect(s.average).toBe(16.67); // 50 / 3
    expect(s.strikeRate).toBe(13); // 39 / 3
  });

  it('has no average or strike rate without wickets, and no economy without balls', () => {
    const s = bowlingSummary([bowl(0, 0, 0)]);
    expect(s.economy).toBeNull();
    expect(s.average).toBeNull();
    expect(s.strikeRate).toBeNull();
  });

  it('picks best figures by most wickets, then fewest runs', () => {
    expect(
      bowlingSummary([bowl(24, 18, 3), bowl(24, 40, 4), bowl(24, 25, 4)]).best,
    ).toEqual({ wickets: 4, runs: 25 });
  });

  it('counts 3-wicket and 5-wicket hauls separately', () => {
    const s = bowlingSummary([
      bowl(24, 20, 3),
      bowl(24, 20, 4),
      bowl(24, 20, 5),
      bowl(24, 20, 2),
    ]);
    expect(s.threeWickets).toBe(2);
    expect(s.fiveWickets).toBe(1);
  });
});

describe('matchesPlayed', () => {
  it('counts a match once even if the player batted and bowled in it', () => {
    expect(
      matchesPlayed(
        [bat(1, 1, true, { matchId: 'a' })],
        [bowl(6, 5, 0, { matchId: 'a' }), bowl(6, 5, 0, { matchId: 'b' })],
      ),
    ).toBe(2);
  });
});

describe('teamRecord', () => {
  const match = (
    id: string,
    day: number,
    winner: string | null,
    runs: number,
  ): TeamMatchInput => ({
    matchId: id,
    date: new Date(2026, 11, day),
    opponent: `Opp ${id}`,
    winnerTeamId: winner,
    resultText: `Result ${id}`,
    totals: [{ runs, wickets: 5, legalBalls: 120 }],
  });

  it('counts wins, losses and ties and works out win %', () => {
    const r = teamRecord('t1', [
      match('a', 1, 't1', 150),
      match('b', 2, 't2', 90),
      match('c', 3, null, 120),
      match('d', 4, 't1', 180),
    ]);
    expect(r).toMatchObject({
      played: 4,
      won: 2,
      lost: 1,
      tied: 1,
      winPercent: 50,
    });
    expect(r.highestTotal).toEqual({ runs: 180, wickets: 5, overs: '20.0' });
    expect(r.lowestTotal?.runs).toBe(90);
  });

  it('does not call a won chase the lowest total', () => {
    const chase = { ...match('a', 1, 't1', 30), wonChase: true };
    expect(teamRecord('t1', [chase]).lowestTotal).toBeNull();
    const r = teamRecord('t1', [chase, match('b', 2, 't2', 90)]);
    expect(r.lowestTotal?.runs).toBe(90);
    expect(r.highestTotal?.runs).toBe(90);
  });

  it('lists every match the team has played, newest first', () => {
    const ms = [1, 2, 3, 4, 5, 6, 7].map((d) =>
      match(`m${d}`, d, d % 2 ? 't1' : 'x', 100),
    );
    const r = teamRecord('t1', ms);
    expect(r.results.map((x) => x.matchId)).toEqual([
      'm7',
      'm6',
      'm5',
      'm4',
      'm3',
      'm2',
      'm1',
    ]);
    expect(r.results.map((x) => x.result).join('')).toBe('WLWLWLW');
    expect(r.results[0].resultText).toBe('Result m7');
  });

  it('has no win % before the first match', () => {
    expect(teamRecord('t1', [])).toMatchObject({
      played: 0,
      winPercent: null,
      highestTotal: null,
    });
  });
});
