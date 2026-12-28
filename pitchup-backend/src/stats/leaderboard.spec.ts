import {
  byRuns,
  byWickets,
  byWins,
  rankRows,
  startOfYear,
  TOP,
} from './leaderboard';

const bat = (id: string, runs: number, balls: number) => ({
  id,
  name: id,
  runs,
  balls,
});
const places = (rows: { id: string; rank: number }[]) =>
  rows.map((r) => `${r.rank} ${r.id}`);

describe('the order', () => {
  it('puts the most runs first, then the higher strike rate', () => {
    const { top } = rankRows(
      [bat('slow', 50, 60), bat('few', 10, 2), bat('fast', 50, 30)],
      byRuns,
      (r) => r.runs,
      [],
    );
    expect(places(top)).toEqual(['1 fast', '2 slow', '3 few']);
  });

  it('puts the most wickets first, then the lower economy', () => {
    const bowl = (
      id: string,
      wickets: number,
      runs: number,
      balls: number,
    ) => ({
      id,
      name: id,
      wickets,
      runs,
      balls,
    });
    const { top } = rankRows(
      [
        bowl('costly', 3, 40, 24),
        bowl('one', 1, 2, 24),
        bowl('tight', 3, 12, 24),
      ],
      byWickets,
      (r) => r.wickets,
      [],
    );
    expect(places(top)).toEqual(['1 tight', '2 costly', '3 one']);
  });

  it('puts the most wins first, then the higher win percentage', () => {
    const team = (id: string, won: number, played: number) => ({
      id,
      name: id,
      won,
      played,
    });
    const { top } = rankRows(
      [team('half', 2, 4), team('one', 1, 1), team('perfect', 2, 2)],
      byWins,
      (r) => r.won,
      [],
    );
    expect(places(top)).toEqual(['1 perfect', '2 half', '3 one']);
  });
});

describe('rankRows', () => {
  it('gives level rows the same place and skips the next one', () => {
    const { top } = rankRows(
      [bat('d', 5, 10), bat('c', 20, 20), bat('a', 30, 20), bat('b', 20, 20)],
      byRuns,
      (r) => r.runs,
      [],
    );
    expect(places(top)).toEqual(['1 a', '2 b', '2 c', '4 d']);
  });

  it('sees the same strike rate from different balls as level', () => {
    const { top } = rankRows(
      [bat('a', 0, 3), bat('b', 0, 7)],
      byRuns,
      (r) => r.runs,
      [],
    );
    expect(places(top)).toEqual(['1 a', '1 b']);
  });

  const many = Array.from({ length: 30 }, (_, i) =>
    bat(`p${String(i + 1).padStart(2, '0')}`, 100 - i, 50),
  );

  it('gives my row when I am lower than the top, and the gap above me', () => {
    const { top, me, total } = rankRows(many, byRuns, (r) => r.runs, ['p25']);
    expect(top).toHaveLength(TOP);
    expect(top.some((r) => r.mine)).toBe(false);
    expect(me).toMatchObject({
      id: 'p25',
      rank: 25,
      next: { rank: 24, gap: 1 },
    });
    expect(total).toBe(30);
  });

  it('gives my best row when I have several, also inside the top', () => {
    const { top, me } = rankRows(many, byRuns, (r) => r.runs, ['p25', 'p03']);
    expect(top.filter((r) => r.mine).map((r) => r.id)).toEqual(['p03']);
    expect(me?.rank).toBe(3);
  });

  it('has nobody above me in first place, also when I share it', () => {
    const rows = [bat('a', 20, 20), bat('b', 20, 20), bat('c', 5, 5)];
    const { me } = rankRows(rows, byRuns, (r) => r.runs, ['b']);
    expect(me).toMatchObject({ rank: 1, next: null });
  });

  it('looks past level players for the next place', () => {
    const rows = [bat('a', 30, 20), bat('b', 20, 20), bat('c', 20, 20)];
    const { me } = rankRows(rows, byRuns, (r) => r.runs, ['c']);
    expect(me).toMatchObject({ rank: 2, next: { rank: 1, gap: 10 } });
  });

  it('has a gap of 0 when only the tie-break separates us', () => {
    const rows = [bat('fast', 20, 10), bat('slow', 20, 20)];
    const { me } = rankRows(rows, byRuns, (r) => r.runs, ['slow']);
    expect(me?.next).toEqual({ rank: 1, gap: 0 });
  });

  it('has no row for me when I am not ranked, and copes with nobody', () => {
    expect(rankRows(many, byRuns, (r) => r.runs, ['x']).me).toBeNull();
    expect(rankRows([], byRuns, (r) => r.runs, ['x'])).toEqual({
      top: [],
      me: null,
      total: 0,
    });
  });
});

describe('startOfYear', () => {
  it('starts the year at midnight in Pakistan', () => {
    expect(startOfYear(new Date('2026-12-28T10:00:00Z')).toISOString()).toBe(
      '2025-12-31T19:00:00.000Z',
    );
    // 1 January 01:00 in Pakistan, still 31 December in UTC
    expect(startOfYear(new Date('2026-12-31T20:00:00Z')).toISOString()).toBe(
      '2026-12-31T19:00:00.000Z',
    );
  });
});
