import type { BallRecord } from '../scoring/scoring.engine';
import { teamFacts, type TeamMatch } from './team-facts.engine';

/** `overs` full overs with `runs` off every ball, starting at over `from` */
const overs = (
  n: number,
  runs: number,
  from = 0,
  over: Partial<BallRecord> = {},
): BallRecord[] =>
  Array.from({ length: n * 6 }, (_, i) => ({
    sequence: i + 1,
    overNumber: from + Math.floor(i / 6),
    batsmanId: 'a',
    nonStrikerId: 'b',
    bowlerId: 'c',
    runs,
    extraType: 'NONE',
    extras: 0,
    isWicket: false,
    wicketType: null,
    dismissedId: null,
    fielderId: null,
    ...over,
  }));

const match = (over: Partial<TeamMatch> = {}): TeamMatch => ({
  oversPerInnings: 6,
  battedFirst: true,
  result: 'WON',
  batted: overs(6, 1),
  bowled: overs(6, 1),
  ...over,
});
const values = (matches: TeamMatch[]) =>
  Object.fromEntries(teamFacts(matches).facts.map((f) => [f.id, f.value]));

describe('teamFacts', () => {
  it('splits the results by batting first and chasing', () => {
    const matches = [
      match(),
      match({ result: 'LOST' }),
      match({ battedFirst: false, result: 'TIED' }),
    ];
    expect(values(matches)).toMatchObject({
      result_won: '1 of 3',
      result_won_batting_first: '1 of 2',
      result_won_chasing: '0 of 1',
    });
    const chasing = teamFacts(matches).facts.find(
      (f) => f.id === 'result_won_chasing',
    );
    expect(chasing?.note).toBe('1 match, 1 tied');
  });

  it('gives the run rate of each stage for both sides', () => {
    const batted = [...overs(2, 1), ...overs(2, 2, 2), ...overs(2, 0, 4)];
    const facts = values([match({ batted, bowled: overs(6, 2) })]);
    expect(facts).toMatchObject({
      bat_run_rate: '6',
      bat_early: '6',
      bat_middle: '12',
      bat_late: '0',
      bat_dots: '33%',
      bowl_run_rate: '12',
      bowl_dots: '0%',
    });
  });

  it('counts extras as runs, but not wides as balls', () => {
    const wide = { extraType: 'WIDE' as const, extras: 1, runs: 0 };
    const bowled = [...overs(2, 0), ...overs(1, 0, 0, wide)];
    expect(values([match({ bowled })])).toMatchObject({
      bowl_run_rate: '3',
      bowl_wides: '6',
      bowl_dots: '100%',
    });
  });

  it('says when and how wickets fall', () => {
    const out = { isWicket: true, wicketType: 'CAUGHT' as const };
    const batted = [...overs(4, 1), ...overs(2, 1, 4)];
    batted[0] = { ...batted[0], ...out };
    batted[1] = { ...batted[1], ...out, wicketType: 'RUN_OUT' };
    batted[35] = { ...batted[35], ...out };
    expect(values([match({ batted })])).toMatchObject({
      bat_wickets: '3',
      bat_wickets_early: '2 of 3',
      bat_wickets_late: '1 of 3',
      bat_wicket_caught: '2 of 3',
      bat_wicket_run_out: '1 of 3',
    });
  });

  it('leaves out a side or stage with too few balls', () => {
    const facts = values([
      match({ bowled: overs(1, 1), batted: overs(2, 1), oversPerInnings: 6 }),
    ]);
    expect(Object.keys(facts).some((id) => id.startsWith('bowl_'))).toBe(false);
    expect(facts.bat_early).toBe('6');
    expect(facts.bat_middle).toBeUndefined();
    // old matches have no planned overs, so no stages
    expect(
      values([match({ oversPerInnings: null })]).bat_early,
    ).toBeUndefined();
  });

  it('compares the last three matches with the ones before', () => {
    const good = match({ batted: overs(6, 2) });
    const even = match();
    const trend = (...m: TeamMatch[]) => teamFacts(m).trend;
    expect(trend(even, even, good, good, good)).toBe('IMPROVING');
    expect(trend(good, good, even, even, even)).toBe('DROPPING');
    expect(trend(even, even, even, even, even)).toBe('STEADY');
    expect(trend(even, good, good, good)).toBeNull();
  });
});
