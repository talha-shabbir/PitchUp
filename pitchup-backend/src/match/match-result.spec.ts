import {
  acceptsAt,
  oversToBalls,
  presentResult,
  resultError,
  resultText,
  type EnteredResult,
} from './match-result';

const lions = { id: 'l', name: 'Lions' };
const kings = { id: 'k', name: 'Kings' };
const score = (teamId: string, runs: number, wickets = 5, overs = '10') => ({
  teamId,
  runs,
  wickets,
  overs,
});
const check = (r: EnteredResult) => resultError(r, lions, kings);

describe('oversToBalls', () => {
  it('reads overs the way a scoreboard shows them', () => {
    expect(oversToBalls('10')).toBe(60);
    expect(oversToBalls('9.3')).toBe(57);
    expect(oversToBalls('9.6')).toBeNull();
    expect(oversToBalls('ten')).toBeNull();
  });
});

describe('resultError', () => {
  it('accepts just the winner, or a tie', () => {
    expect(check({ winnerTeamId: 'l' })).toBeNull();
    expect(check({ winnerTeamId: null })).toBeNull();
  });

  it('refuses a winner from outside the match', () => {
    expect(check({ winnerTeamId: 'x' })).toMatch('one of the two teams');
  });

  it('checks the margin', () => {
    expect(
      check({ winnerTeamId: 'l', margin: 12, marginType: 'RUNS' }),
    ).toBeNull();
    expect(check({ winnerTeamId: 'l', margin: 12 })).toMatch('runs or wickets');
    expect(
      check({ winnerTeamId: 'l', margin: 11, marginType: 'WICKETS' }),
    ).toMatch('10 wickets');
    expect(
      check({ winnerTeamId: null, margin: 1, marginType: 'RUNS' }),
    ).toMatch('tie');
  });

  it('refuses scores that contradict the result', () => {
    const scores = [score('l', 120), score('k', 100)];
    expect(check({ winnerTeamId: 'l', scores })).toBeNull();
    expect(check({ winnerTeamId: 'k', scores })).toMatch("can't have won");
    expect(check({ winnerTeamId: null, scores })).toMatch('not a tie');
    expect(
      check({ winnerTeamId: 'l', margin: 5, marginType: 'RUNS', scores }),
    ).toMatch('by 20 runs');
  });

  it('accepts one score, but not two for the same team or bad overs', () => {
    expect(check({ winnerTeamId: 'l', scores: [score('l', 90)] })).toBeNull();
    expect(
      check({ winnerTeamId: 'l', scores: [score('l', 90), score('l', 80)] }),
    ).toMatch('each team');
    expect(
      check({ winnerTeamId: 'l', scores: [score('l', 90, 5, '9.8')] }),
    ).toMatch('10 or 9.3');
  });
});

describe('resultText', () => {
  it('says as much as was entered', () => {
    const text = (
      winnerTeamId: string | null,
      margin: number | null = null,
      marginType: 'RUNS' | 'WICKETS' | null = null,
    ) => resultText({ winnerTeamId, margin, marginType }, lions, kings);
    expect(text('l')).toBe('Lions won');
    expect(text('k', 1, 'WICKETS')).toBe('Kings won by 1 wicket');
    expect(text('l', 12, 'RUNS')).toBe('Lions won by 12 runs');
    expect(text(null)).toBe('Match tied');
  });
});

describe('presentResult', () => {
  const result = {
    id: 'r',
    enteredByTeamId: 'l',
    winnerTeamId: 'l',
    margin: null,
    marginType: null,
    hostRuns: 120,
    hostWickets: 6,
    hostBalls: 57,
    awayRuns: null,
    awayWickets: null,
    awayBalls: null,
    createdAt: new Date('2026-12-18'),
    acceptedAt: null,
  };

  it('shows only the scores that were entered, and the deadline', () => {
    const shown = presentResult({ status: 'CONFIRMED', result }, lions, kings);
    expect(shown?.scores).toEqual([
      { teamId: 'l', runs: 120, wickets: 6, overs: '9.3' },
    ]);
    expect(shown?.acceptsAt).toEqual(new Date('2026-12-21'));
    expect(acceptsAt(result.createdAt)).toEqual(new Date('2026-12-21'));
  });

  it('forgets an unanswered result once the match is cancelled', () => {
    expect(
      presentResult({ status: 'CANCELLED', result }, lions, kings),
    ).toBeNull();
  });
});
