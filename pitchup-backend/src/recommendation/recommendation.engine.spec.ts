import {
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
  city: 'Lahore',
  skillLevel: 'INTERMEDIATE',
  preferredFormat: 'T20',
};

const req = (extra: Partial<RequestProfile> = {}): RequestProfile => ({
  city: null,
  skillLevel: null,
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
    const same = scoreRequest(myTeam, req({ city: '  lahore ' }), ctx);
    const other = scoreRequest(myTeam, req({ city: 'Karachi' }), ctx);
    expect(same.score).toBe(POINTS.sameCity);
    expect(same.reasons).toEqual(['Same city']);
    expect(other.score).toBe(0);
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

  it('treats nulls on either side as no preference without crashing', () => {
    const empty: TeamProfile = {
      city: null,
      skillLevel: null,
      preferredFormat: null,
    };
    const full = req({
      city: 'Lahore',
      skillLevel: 'INTERMEDIATE',
      preferredFormat: 'T20',
    });
    expect(scoreRequest(empty, full, ctx).score).toBe(0);
    expect(scoreRequest(myTeam, req(), ctx).score).toBe(0);
  });

  it('adds every rule up for a perfect fit', () => {
    const perfect = req({
      city: 'Lahore',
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

  it('orders by score, breaks ties by the sooner match, drops zeros and caps the list', () => {
    const ranked = rankRecommendations(
      [
        s('a', 30, 5),
        s('b', 55, 9),
        s('c', 30, 2),
        s('d', 0, 1),
        s('e', 10, 1),
      ],
      3,
    );
    expect(ranked.map((r) => r.item)).toEqual(['b', 'c', 'a']);
  });
});
