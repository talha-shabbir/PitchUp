import type { BallRecord } from '../scoring/scoring.engine';
import { playerFacts, trendOf, type PlayerInnings } from './facts.engine';

const ball = (over: Partial<BallRecord> = {}): BallRecord => ({
  sequence: 1,
  overNumber: 0,
  batsmanId: 'me',
  nonStrikerId: 'x',
  bowlerId: 'b',
  runs: 0,
  extraType: 'NONE',
  extras: 0,
  isWicket: false,
  wicketType: null,
  dismissedId: null,
  fielderId: null,
  ...over,
});
/** the same ball n times */
const times = (n: number, over: Partial<BallRecord> = {}) =>
  Array.from({ length: n }, () => ball(over));

const innings = (
  balls: BallRecord[],
  over: Partial<PlayerInnings> = {},
): PlayerInnings => ({
  matchId: 'm1',
  oversPerInnings: 6,
  did: 'batted',
  memberId: 'me',
  isOut: false,
  balls: balls.map((b, i) => ({ ...b, sequence: i + 1 })),
  ...over,
});
const values = (list: PlayerInnings[]) =>
  Object.fromEntries(playerFacts(list).facts.map((f) => [f.id, f.value]));

describe('batting facts', () => {
  it('works out runs, strike rate, dots and boundaries', () => {
    const v = values([
      innings([
        ...times(10),
        ...times(5, { runs: 1 }),
        ...times(5, { runs: 4 }),
      ]),
    ]);
    expect(v).toMatchObject({
      bat_runs: '25',
      bat_strike_rate: '125',
      bat_dots: '50%',
      bat_boundaries: '25%',
    });
    expect(v.bat_average).toBeUndefined(); // never out
  });

  it('ignores wides, and gives byes to nobody', () => {
    const v = values([
      innings([
        ...times(12, { runs: 1 }),
        ...times(3, { extraType: 'WIDE', extras: 1 }),
        ...times(4, { extraType: 'BYE', extras: 4 }),
      ]),
    ]);
    expect(v).toMatchObject({ bat_runs: '12', bat_strike_rate: '75' });
  });

  it('splits the overs into three stages, counting from over 0', () => {
    const v = values([
      innings([
        ...times(12, { overNumber: 1, runs: 1 }),
        ...times(12, { overNumber: 2, runs: 0 }),
        ...times(12, { overNumber: 5, runs: 2 }),
      ]),
    ]);
    expect(v).toMatchObject({
      bat_early: '100',
      bat_middle: '0',
      bat_late: '200',
    });
  });

  it('leaves out what too few balls would show', () => {
    const v = values([innings(times(11, { runs: 1 }))]);
    expect(Object.keys(v)).toEqual(['bat_runs']);
  });

  it('has no stages when the overs are unknown', () => {
    const v = values([innings(times(20), { oversPerInnings: null })]);
    expect(v.bat_strike_rate).toBe('0');
    expect(v.bat_early).toBeUndefined();
  });

  it('compares the first 10 balls of each innings with the rest', () => {
    const one = [...times(10), ...times(10, { runs: 2 })];
    const v = values([innings(one), innings(one, { matchId: 'm2' })]);
    expect(v).toMatchObject({ bat_start: '0', bat_settled: '200' });
  });

  it('counts how they got out, also at the other end', () => {
    const out = (wicketType: BallRecord['wicketType'], batsmanId = 'me') =>
      ball({ isWicket: true, wicketType, dismissedId: 'me', batsmanId });
    const v = values([
      innings([out('BOWLED')], { isOut: true }),
      innings([out('RUN_OUT', 'partner')], { matchId: 'm2', isOut: true }),
      innings([], { matchId: 'm3', isOut: true }), // retired out
    ]);
    expect(v).toMatchObject({
      bat_out_bowled: '1 of 3',
      bat_out_run_out: '1 of 3',
      bat_average: '0',
    });
  });
});

describe('bowling facts', () => {
  const bowling = (balls: BallRecord[], over: Partial<PlayerInnings> = {}) =>
    innings(
      balls.map((b) => ({ ...b, bowlerId: 'me', batsmanId: 'x' })),
      { did: 'bowled', ...over },
    );

  it('charges wides and no-balls to the bowler, but not byes', () => {
    const v = values([
      bowling([
        ...times(10, { runs: 1 }),
        ...times(2, { extraType: 'BYE', extras: 4 }),
        ball({ extraType: 'WIDE', extras: 1 }),
        ball({ extraType: 'NO_BALL', extras: 1, runs: 4 }),
      ]),
    ]);
    // 10 + 1 + 5 = 16 runs in 2 overs
    expect(v).toMatchObject({
      bowl_economy: '8',
      bowl_dots: '17%',
      bowl_wides: '1',
      bowl_no_balls: '1',
    });
  });

  it('does not credit run outs to the bowler', () => {
    const v = values([
      bowling([
        ball({ isWicket: true, wicketType: 'BOWLED', dismissedId: 'x' }),
        ball({ isWicket: true, wicketType: 'RUN_OUT', dismissedId: 'x' }),
      ]),
    ]);
    expect(v).toMatchObject({
      bowl_wickets: '1',
      bowl_wicket_bowled: '1 of 1',
    });
    expect(v.bowl_wicket_run_out).toBeUndefined();
  });
});

describe('matches and trend', () => {
  it('counts batting and bowling in one match once', () => {
    const list = [innings([ball()]), innings([ball()], { did: 'bowled' })];
    expect(playerFacts(list).matches).toBe(1);
    expect(playerFacts([]).facts).toEqual([]);
  });

  it('needs two earlier matches to compare with', () => {
    expect(trendOf([10, 10, 10, 10])).toBeNull();
    expect(trendOf([10, 10, 20, 20, 20])).toBe('IMPROVING');
    expect(trendOf([20, 20, 10, 10, 10])).toBe('DROPPING');
    expect(trendOf([20, 20, 21, 20, 19])).toBe('STEADY');
    expect(trendOf([0, 0, 0, 0, 0])).toBe('STEADY');
  });
});
