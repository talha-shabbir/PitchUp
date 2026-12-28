import {
  ballLabel,
  battingCard,
  bowlingCard,
  canEndInnings,
  fallOfWickets,
  inningsOver,
  lastAction,
  loneBatsman,
  matchResult,
  nextCrease,
  outBatsmen,
  oversText,
  resolveDelivery,
  retiredBatsmen,
  wicketError,
  type BallRecord,
} from './scoring.engine';

let seq = 0;
const ball = (over: number, p: Partial<BallRecord>): BallRecord => ({
  sequence: ++seq,
  overNumber: over,
  batsmanId: 'A',
  nonStrikerId: 'B',
  bowlerId: 'X',
  runs: 0,
  extraType: 'NONE',
  extras: 0,
  isWicket: false,
  wicketType: null,
  dismissedId: null,
  fielderId: null,
  ...p,
});
const names: Record<string, string> = {
  A: 'Ali',
  B: 'Babar',
  C: 'Fakhar',
  X: 'Shaheen',
  Y: 'Naseem',
  F: 'Rizwan',
};
const name = (id: string | null) => (id ? names[id] : '');

describe('resolveDelivery', () => {
  it('splits runs into bat runs and extras for each delivery type', () => {
    expect(resolveDelivery(4, 'NONE')).toEqual({
      batRuns: 4,
      extras: 0,
      legal: true,
    });
    expect(resolveDelivery(0, 'WIDE')).toEqual({
      batRuns: 0,
      extras: 1,
      legal: false,
    });
    expect(resolveDelivery(2, 'WIDE')).toEqual({
      batRuns: 0,
      extras: 3,
      legal: false,
    });
    expect(resolveDelivery(4, 'NO_BALL')).toEqual({
      batRuns: 4,
      extras: 1,
      legal: false,
    });
    expect(resolveDelivery(2, 'LEG_BYE')).toEqual({
      batRuns: 0,
      extras: 2,
      legal: true,
    });
  });
});

describe('wicketError', () => {
  it('only allows dismissals that are possible on that delivery', () => {
    expect(wicketError('NONE', 'CAUGHT')).toBeNull();
    expect(wicketError('NO_BALL', 'BOWLED')).toMatch(/no-ball/);
    expect(wicketError('NO_BALL', 'RUN_OUT')).toBeNull();
    expect(wicketError('WIDE', 'STUMPED')).toBeNull();
    expect(wicketError('WIDE', 'LBW')).toMatch(/wide/);
    expect(wicketError('BYE', 'RUN_OUT')).toBeNull();
  });
});

describe('nextCrease', () => {
  const crease = { strikerId: 'A', nonStrikerId: 'B' };
  it('keeps strike on even runs and swaps on odd runs', () => {
    expect(nextCrease(crease, 2, null, false)).toEqual({
      strikerId: 'A',
      nonStrikerId: 'B',
    });
    expect(nextCrease(crease, 1, null, false)).toEqual({
      strikerId: 'B',
      nonStrikerId: 'A',
    });
  });
  it('swaps ends at the end of the over', () => {
    expect(nextCrease(crease, 0, null, true)).toEqual({
      strikerId: 'B',
      nonStrikerId: 'A',
    });
    expect(nextCrease(crease, 1, null, true)).toEqual({
      strikerId: 'A',
      nonStrikerId: 'B',
    });
  });
  it('empties the slot of a dismissed batsman', () => {
    expect(nextCrease(crease, 0, 'A', false)).toEqual({
      strikerId: null,
      nonStrikerId: 'B',
    });
    expect(nextCrease(crease, 1, 'A', false)).toEqual({
      strikerId: 'B',
      nonStrikerId: null,
    });
  });
});

describe('cards', () => {
  const balls = [
    ball(0, { runs: 4 }),
    ball(0, { runs: 1 }),
    ball(0, {
      batsmanId: 'B',
      nonStrikerId: 'A',
      extraType: 'WIDE',
      extras: 1,
    }),
    ball(0, {
      batsmanId: 'B',
      nonStrikerId: 'A',
      runs: 6,
      extraType: 'NO_BALL',
      extras: 1,
    }),
    ball(0, {
      batsmanId: 'B',
      nonStrikerId: 'A',
      extraType: 'LEG_BYE',
      extras: 1,
    }),
    ball(0, {
      runs: 0,
      isWicket: true,
      wicketType: 'CAUGHT',
      dismissedId: 'A',
      fielderId: 'F',
    }),
    ball(0, { batsmanId: 'C', runs: 0 }),
    ball(0, { batsmanId: 'C', runs: 0 }),
  ];

  it('builds the batting card', () => {
    const card = battingCard(balls, name);
    const ali = card.find((r) => r.memberId === 'A')!;
    const babar = card.find((r) => r.memberId === 'B')!;
    expect(ali).toMatchObject({
      runs: 5,
      balls: 3,
      fours: 1,
      isOut: true,
      dismissal: 'c Rizwan b Shaheen',
      position: 1,
    });
    // a wide is not a ball faced; a no-ball is; leg-byes do not add to the batsman's runs
    expect(babar).toMatchObject({
      runs: 6,
      balls: 2,
      sixes: 1,
      isOut: false,
      position: 2,
    });
    expect(card.find((r) => r.memberId === 'C')).toMatchObject({
      position: 3,
      balls: 2,
    });
  });

  it('builds the bowling card without charging leg-byes', () => {
    const [x] = bowlingCard(balls);
    // 4 + 1 + 1 (wide) + 7 (6 off a no-ball + 1) = 13; leg-bye not charged
    expect(x).toMatchObject({
      balls: 6,
      overs: '1.0',
      runs: 13,
      wickets: 1,
      wides: 1,
      noBalls: 1,
      maidens: 0,
      economy: 13,
    });
  });

  it('counts a maiden over', () => {
    const maiden = Array.from({ length: 6 }, () => ball(3, { bowlerId: 'Y' }));
    expect(bowlingCard(maiden)[0]).toMatchObject({
      maidens: 1,
      runs: 0,
      overs: '1.0',
    });
  });

  it('does not credit the bowler for a run out', () => {
    const [x] = bowlingCard([
      ball(0, {
        isWicket: true,
        wicketType: 'RUN_OUT',
        dismissedId: 'B',
        runs: 1,
      }),
    ]);
    expect(x.wickets).toBe(0);
  });
});

describe('helpers', () => {
  it('formats overs and ball labels', () => {
    expect(oversText(0)).toBe('0.0');
    expect(oversText(14)).toBe('2.2');
    expect(
      ballLabel({ runs: 0, extraType: 'NONE', extras: 0, isWicket: false }),
    ).toBe('•');
    expect(
      ballLabel({ runs: 0, extraType: 'WIDE', extras: 3, isWicket: false }),
    ).toBe('2+wd');
    expect(
      ballLabel({ runs: 0, extraType: 'NONE', extras: 0, isWicket: true }),
    ).toBe('W');
  });

  it('detects the end of an innings', () => {
    const base = {
      legalBalls: 10,
      wickets: 2,
      runs: 50,
      oversPerInnings: 5,
      battingSideSize: 11,
      target: null,
    };
    expect(inningsOver(base)).toBeNull();
    expect(inningsOver({ ...base, legalBalls: 30 })).toBe('overs');
    expect(inningsOver({ ...base, wickets: 10 })).toBe('all_out');
    expect(inningsOver({ ...base, target: 50 })).toBe('target');
  });

  it('works out the result', () => {
    expect(
      matchResult(
        { battingTeamId: 't1', runs: 150, wickets: 6 },
        { battingTeamId: 't2', runs: 151, wickets: 3 },
        11,
      ),
    ).toEqual({
      winnerTeamId: 't2',
      margin: 7,
      by: 'wickets',
    });
    expect(
      matchResult(
        { battingTeamId: 't1', runs: 150, wickets: 6 },
        { battingTeamId: 't2', runs: 120, wickets: 10 },
        11,
      ),
    ).toEqual({
      winnerTeamId: 't1',
      margin: 30,
      by: 'runs',
    });
    expect(
      matchResult(
        { battingTeamId: 't1', runs: 100, wickets: 6 },
        { battingTeamId: 't2', runs: 100, wickets: 9 },
        11,
      ).by,
    ).toBe('tie');
  });
});

describe('retired hurt', () => {
  const at = (sequence: number, batsmanId: string, nonStrikerId: string) => ({
    sequence,
    batsmanId,
    nonStrikerId,
  });
  const state = (p: object = {}) => ({
    balls: [at(1, 'A', 'B')],
    retirements: [{ memberId: 'A', isOut: false, afterSequence: 1 }],
    strikerId: null as string | null,
    nonStrikerId: 'B' as string | null,
    ...p,
  });

  it('is off the field until they come back', () => {
    expect(retiredBatsmen(state())).toEqual(['A']);
    expect(retiredBatsmen(state({ strikerId: 'A' }))).toEqual([]);
  });

  it('stays back after a return, even once they are no longer at the crease', () => {
    const balls = [at(1, 'A', 'B'), at(2, 'C', 'B'), at(3, 'B', 'A')];
    expect(retiredBatsmen(state({ balls }))).toEqual([]);
  });

  it('can retire a second time', () => {
    const balls = [at(1, 'A', 'B'), at(2, 'A', 'B')];
    const retirements = [
      { memberId: 'A', isOut: false, afterSequence: 1 },
      { memberId: 'A', isOut: false, afterSequence: 2 },
    ];
    expect(retiredBatsmen(state({ balls, retirements }))).toEqual(['A']);
  });

  it('is on the card as not out', () => {
    const card = battingCard([ball(0, { runs: 4 })], name, ['C', 'B'], ['A']);
    const ali = card.find((r) => r.memberId === 'A')!;
    expect(ali).toMatchObject({
      runs: 4,
      isOut: false,
      dismissal: 'retired hurt',
    });
  });

  it('lets the scorer end the innings only when just hurt batsmen are left', () => {
    const end = {
      strikerId: null,
      nonStrikerId: 'B',
      side: ['A', 'B', 'C'],
      out: ['C'],
      retired: ['A'],
    };
    expect(canEndInnings(end)).toBe(true);
    expect(canEndInnings({ ...end, side: ['A', 'B', 'C', 'D'] })).toBe(false);
    expect(canEndInnings({ ...end, strikerId: 'A', retired: [] })).toBe(false);
  });
});

describe('lastAction', () => {
  const inn = (balls: number, retiredAfter: number[], endedEarly = false) => ({
    balls: Array(balls).fill(null),
    retirements: retiredAfter.map((afterSequence) => ({ afterSequence })),
    endedEarly,
  });
  it('takes things back newest first', () => {
    expect(lastAction(inn(3, [3], true))).toBe('END_INNINGS');
    expect(lastAction(inn(3, [3]))).toBe('RETIREMENT');
    expect(lastAction(inn(4, [3]))).toBe('BALL');
    expect(lastAction(inn(0, [0]))).toBe('RETIREMENT');
    expect(lastAction(inn(0, []))).toBeNull();
  });
});

describe('last man stands', () => {
  const side = {
    strikerId: null as string | null,
    nonStrikerId: 'C' as string | null,
    side: ['A', 'B', 'C'],
    out: ['A', 'B'],
    retired: [] as string[],
    lastManStands: true,
  };

  it('lets the last batsman bat on, whichever end he is at', () => {
    expect(loneBatsman(side)).toBe('C');
    expect(loneBatsman({ ...side, lastManStands: false })).toBeNull();
  });

  it('waits while someone fit can still come in', () => {
    expect(loneBatsman({ ...side, out: ['A'] })).toBeNull();
  });

  it('does not wait for a batsman who retired hurt', () => {
    const hurt = { ...side, out: ['A'], retired: ['B'] };
    expect(loneBatsman(hurt)).toBe('C');
    expect(canEndInnings(hurt)).toBe(false);
    // once he is out as well, the scorer may close the innings
    expect(
      canEndInnings({ ...hurt, nonStrikerId: null, out: ['A', 'C'] }),
    ).toBe(true);
  });

  it('keeps him on strike after odd runs and at the end of an over', () => {
    const alone = { strikerId: 'C', nonStrikerId: null };
    expect(nextCrease(alone, 1, null, true)).toEqual(alone);
    expect(nextCrease(alone, 0, 'C', false)).toEqual({
      strikerId: null,
      nonStrikerId: null,
    });
  });

  it('needs one more wicket, which also changes the winning margin', () => {
    const innings = {
      legalBalls: 5,
      wickets: 2,
      runs: 10,
      oversPerInnings: 5,
      battingSideSize: 3,
      target: null,
    };
    expect(inningsOver(innings)).toBe('all_out');
    expect(inningsOver({ ...innings, lastManStands: true })).toBeNull();
    expect(inningsOver({ ...innings, wickets: 3, lastManStands: true })).toBe(
      'all_out',
    );
    const first = { battingTeamId: 'x', runs: 9, wickets: 3 };
    const second = { battingTeamId: 'y', runs: 10, wickets: 2 };
    expect(matchResult(first, second, 3, true).margin).toBe(1);
  });
});

describe('retired out', () => {
  const out = { memberId: 'A', isOut: true, afterSequence: 1 };

  it('is out and can not come back, unlike retired hurt', () => {
    const innings = {
      balls: [],
      retirements: [out],
      strikerId: null,
      nonStrikerId: 'B',
    };
    expect(retiredBatsmen(innings)).toEqual([]);
    expect(outBatsmen(innings)).toEqual(['A']);
  });

  it('shows on the batting card and in the fall of wickets', () => {
    const balls = [
      ball(0, { sequence: 1, batsmanId: 'A', nonStrikerId: 'B', runs: 4 }),
    ];
    const card = battingCard(balls, (id) => id ?? '', ['B'], [], ['A']);
    expect(card[0]).toMatchObject({ isOut: true, dismissal: 'retired out' });
    expect(fallOfWickets(balls, [out], (id) => id ?? '')).toEqual([
      { wicket: 1, runs: 4, overs: '0.1', batsman: 'A' },
    ]);
  });
});
