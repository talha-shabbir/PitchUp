import {
  matchDay,
  MIN_SCORE,
  POINTS,
  rankRecommendations,
  scoreRequest,
  type RequestProfile,
  type Scored,
  type TeamProfile,
} from './recommendation.engine';

const now = new Date('2026-12-17T12:00:00Z');
const inDays = (d: number) => new Date(now.getTime() + d * 24 * 60 * 60 * 1000);

const myTeam: TeamProfile = {
  city: 'Rawalpindi',
  skillLevel: 'INTERMEDIATE',
  preferredFormat: 'T20',
};

const req = (extra: Partial<RequestProfile> = {}): RequestProfile => ({
  city: null,
  skillLevel: 'PROFESSIONAL', // two steps from my team: no points
  preferredFormat: null,
  matchDateTime: inDays(30),
  ...extra,
});

const ctx = { now, hostCompletedMatches: 0 };

describe('scoreRequest', () => {
  it('gives 0 and no reasons when nothing matches', () => {
    expect(scoreRequest(myTeam, req(), ctx)).toEqual({ score: 0, reasons: [] });
  });

  it('scores the same city higher than a different city, ignoring case and spaces', () => {
    const same = scoreRequest(myTeam, req({ city: '  rawalpindi ' }), ctx);
    const other = scoreRequest(myTeam, req({ city: 'Karachi' }), ctx);
    expect(same.score).toBe(POINTS.sameCity);
    expect(same.reasons).toEqual(['Same city']);
    expect(other.score).toBe(0);
  });

  it('gives the neighbouring city some points, but fewer than my own', () => {
    expect(scoreRequest(myTeam, req({ city: 'Islamabad' }), ctx)).toEqual({
      score: POINTS.nearbyCity,
      reasons: ['Nearby city'],
    });
    expect(POINTS.nearbyCity).toBeLessThan(POINTS.sameCity);
  });

  it('counts "any level" for more than a near miss, but less than my level', () => {
    expect(scoreRequest(myTeam, req({ skillLevel: null }), ctx)).toEqual({
      score: POINTS.anyLevel,
      reasons: ['Open to any level'],
    });
    expect(POINTS.anyLevel).toBeGreaterThan(POINTS.nearLevel);
    expect(POINTS.anyLevel).toBeLessThan(POINTS.exactLevel);
  });

  it('gives full points for the exact level and fewer for one step away', () => {
    expect(
      scoreRequest(myTeam, req({ skillLevel: 'INTERMEDIATE' }), ctx),
    ).toEqual({
      score: POINTS.exactLevel,
      reasons: ['Your level'],
    });
    expect(scoreRequest(myTeam, req({ skillLevel: 'BEGINNER' }), ctx)).toEqual({
      score: POINTS.nearLevel,
      reasons: ['Similar level'],
    });
    expect(
      scoreRequest(myTeam, req({ skillLevel: 'PROFESSIONAL' }), ctx).score,
    ).toBe(0);
  });

  it('rewards the same format, a match within 7 days and an active host', () => {
    const r = scoreRequest(
      myTeam,
      req({ preferredFormat: 'T20', matchDateTime: inDays(3) }),
      {
        now,
        hostCompletedMatches: 2,
      },
    );
    expect(r.score).toBe(
      POINTS.sameFormat + POINTS.thisWeek + POINTS.activeHost,
    );
    expect(r.reasons).toEqual(['Your format', 'This week', 'Active team']);
  });

  it('does not count a match more than 7 days away as this week', () => {
    expect(
      scoreRequest(myTeam, req({ matchDateTime: inDays(8) }), ctx).score,
    ).toBe(0);
  });

  it('gives no points for what is not known', () => {
    const empty: TeamProfile = {
      city: null,
      skillLevel: null,
      preferredFormat: null,
    };
    const full = req({
      city: 'Rawalpindi',
      skillLevel: 'INTERMEDIATE',
      preferredFormat: 'T20',
    });
    expect(scoreRequest(empty, full, ctx).score).toBe(0);
    expect(scoreRequest(myTeam, req(), ctx).score).toBe(0);
  });

  it('adds every rule up for a perfect fit', () => {
    const perfect = req({
      city: 'Rawalpindi',
      skillLevel: 'INTERMEDIATE',
      preferredFormat: 'T20',
      matchDateTime: inDays(2),
    });
    expect(
      scoreRequest(myTeam, perfect, { now, hostCompletedMatches: 1 }).score,
    ).toBe(100);
  });
});

describe('rankRecommendations', () => {
  const s = (id: string, score: number, days: number): Scored<string> => ({
    item: id,
    score,
    reasons: [],
    matchDateTime: inDays(days),
  });

  it('orders by score, breaks ties by the sooner match, drops weak fits and caps the list', () => {
    const ranked = rankRecommendations(
      [
        s('a', 60, 5),
        s('b', 85, 9),
        s('c', 60, 2),
        s('weak', MIN_SCORE - 1, 1),
        s('just enough', MIN_SCORE, 1),
        s('over the limit', MIN_SCORE, 4),
      ],
      4,
    );
    expect(ranked.map((r) => r.item)).toEqual(['b', 'c', 'a', 'just enough']);
  });
});

describe('matchDay', () => {
  it('changes at midnight in Pakistan, not in London', () => {
    expect(matchDay(new Date('2026-12-29T18:59:00Z'))).toBe('2026-12-29');
    expect(matchDay(new Date('2026-12-29T19:00:00Z'))).toBe('2026-12-30');
  });
});
