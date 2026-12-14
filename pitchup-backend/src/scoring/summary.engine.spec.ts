import {
  buildMatchSummary,
  performancePoints,
  shareText,
  type SummaryBatter,
  type SummaryBowler,
  type SummaryInput,
} from './summary.engine';

const bat = (
  memberId: string,
  runs: number,
  balls: number,
  extra: Partial<SummaryBatter> = {},
): SummaryBatter => ({
  memberId,
  name: memberId.toUpperCase(),
  runs,
  balls,
  fours: 0,
  sixes: 0,
  isOut: true,
  ...extra,
});
const bowl = (
  memberId: string,
  balls: number,
  runs: number,
  wickets: number,
  extra: Partial<SummaryBowler> = {},
): SummaryBowler => ({
  memberId,
  name: memberId.toUpperCase(),
  balls,
  runs,
  wickets,
  maidens: 0,
  ...extra,
});

/** Lions (L) bat first and score 30/2; Tigers (T) chase and fall short. */
const input = (over: Partial<SummaryInput> = {}): SummaryInput => ({
  teams: [
    { id: 'L', name: 'Lions' },
    { id: 'T', name: 'Tigers' },
  ],
  userIds: new Map([['l1', 'user-l1']]),
  winnerTeamId: 'L',
  resultText: 'Lions won by 8 runs',
  toss: { winnerTeamId: 'T', decision: 'BOWL' },
  innings: [
    {
      battingTeamId: 'L',
      bowlingTeamId: 'T',
      runs: 30,
      wickets: 2,
      legalBalls: 12,
      batting: [
        bat('l1', 20, 10, { fours: 2, isOut: false }),
        bat('l2', 6, 4),
        bat('l3', 0, 0, { isOut: false }),
      ],
      bowling: [bowl('t1', 6, 18, 1), bowl('t2', 6, 12, 1)],
    },
    {
      battingTeamId: 'T',
      bowlingTeamId: 'L',
      runs: 22,
      wickets: 3,
      legalBalls: 12,
      batting: [bat('t1', 12, 9), bat('t2', 5, 3)],
      bowling: [bowl('l2', 6, 9, 2), bowl('l1', 6, 13, 1)],
    },
  ],
  ...over,
});

describe('performancePoints', () => {
  it('adds runs, boundary bonus, wickets and maidens', () => {
    expect(
      performancePoints({ runs: 40, balls: 35, fours: 3, sixes: 2 }, null),
    ).toBe(47); // 40 + 3 + 4
    expect(
      performancePoints(null, { balls: 6, runs: 10, wickets: 2, maidens: 1 }),
    ).toBe(60); // 50 + 10
  });

  it('gives the strike-rate bonus only from 10 balls and the economy bonus only from 2 overs', () => {
    expect(
      performancePoints({ runs: 20, balls: 9, fours: 0, sixes: 0 }, null),
    ).toBe(20);
    expect(
      performancePoints({ runs: 20, balls: 10, fours: 0, sixes: 0 }, null),
    ).toBe(30); // SR 200
    expect(
      performancePoints(null, { balls: 6, runs: 2, wickets: 0, maidens: 0 }),
    ).toBe(0);
    expect(
      performancePoints(null, { balls: 12, runs: 10, wickets: 0, maidens: 0 }),
    ).toBe(10); // econ 5
  });
});

describe('buildMatchSummary', () => {
  it('writes the toss and both innings totals', () => {
    const s = buildMatchSummary(input());
    expect(s.toss).toBe('Tigers won the toss and chose to bowl');
    expect(s.innings).toEqual([
      { teamId: 'L', team: 'Lions', score: '30/2', overs: '2.0' },
      { teamId: 'T', team: 'Tigers', score: '22/3', overs: '2.0' },
    ]);
    expect(s.result).toBe('Lions won by 8 runs');
  });

  it("combines a player's batting and bowling to pick player of the match", () => {
    // l1: 20* + 2 fours + 10 (SR 250) = 32, plus 25 for a wicket = 57
    // l2: 6 + 50 for two wickets = 56
    const s = buildMatchSummary(input());
    expect(s.playerOfTheMatch).toMatchObject({
      memberId: 'l1',
      userId: 'user-l1',
      team: 'Lions',
      points: 57,
      reason: '20* (10) & 1/13',
    });
  });

  it('gives a points tie to the player from the winning side', () => {
    const s = buildMatchSummary(
      input({
        innings: [
          {
            battingTeamId: 'L',
            bowlingTeamId: 'T',
            runs: 10,
            wickets: 0,
            legalBalls: 6,
            batting: [bat('l1', 10, 6)],
            bowling: [bowl('t1', 6, 10, 0)],
          },
          {
            battingTeamId: 'T',
            bowlingTeamId: 'L',
            runs: 9,
            wickets: 0,
            legalBalls: 6,
            batting: [bat('t2', 10, 6)],
            bowling: [bowl('l2', 6, 9, 0)],
          },
        ],
      }),
    );
    // both batters have 10 points; t2 is listed later but Lions won
    expect(s.playerOfTheMatch?.memberId).toBe('l1');
  });

  it('has no player of the match when nobody scored points', () => {
    const s = buildMatchSummary(input({ innings: [], winnerTeamId: null }));
    expect(s.playerOfTheMatch).toBeNull();
  });

  it('lists the top 2 batters and bowlers for each side, skipping players who did nothing', () => {
    const [lions, tigers] = buildMatchSummary(input()).topPerformers;
    expect(lions.batters.map((b) => b.text)).toEqual(['20* (10)', '6 (4)']); // l3 (0 off 0) left out
    expect(lions.bowlers.map((b) => `${b.name} ${b.text}`)).toEqual([
      'L2 2/9 (1.0)',
      'L1 1/13 (1.0)',
    ]);
    expect(tigers.bowlers.map((b) => b.text)).toEqual([
      '1/12 (1.0)',
      '1/18 (1.0)',
    ]); // same wickets: fewer runs first
  });

  it('builds a readable share text', () => {
    const text = shareText(
      buildMatchSummary(input()),
      'Model Town Ground',
      new Date(2026, 11, 14),
    );
    expect(text).toContain('Model Town Ground, 14 Dec 2026');
    expect(text).toContain('Lions: 30/2 (2.0 ov)');
    expect(text).toContain('Lions won by 8 runs');
    expect(text).toContain('Player of the match: L1 (Lions) — 20* (10) & 1/13');
    expect(text).toContain(
      'Lions — bat: L1 20* (10), L2 6 (4) | bowl: L2 2/9 (1.0), L1 1/13 (1.0)',
    );
  });
});
