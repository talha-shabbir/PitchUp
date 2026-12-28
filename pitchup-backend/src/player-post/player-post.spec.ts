import { isUpcoming, spotsLeft } from './player-post';

describe('player posts', () => {
  const now = new Date('2026-12-28T10:00:00Z');
  const later = new Date('2026-12-28T12:00:00Z');
  const earlier = new Date('2026-12-28T08:00:00Z');

  it('only counts matches that are still going to be played', () => {
    const upcoming = (status: string, matchDateTime: Date) =>
      isUpcoming({ status, matchDateTime }, now);
    expect(upcoming('CONFIRMED', later)).toBe(true);
    expect(upcoming('PENDING', later)).toBe(true);
    expect(upcoming('CONFIRMED', earlier)).toBe(false);
    expect(upcoming('CANCELLED', later)).toBe(false);
    expect(upcoming('IN_PROGRESS', later)).toBe(false);
  });

  it('fills a place only when an offer is accepted', () => {
    const offers = [
      { status: 'ACCEPTED' },
      { status: 'PENDING' },
      { status: 'REJECTED' },
    ];
    expect(spotsLeft({ playersNeeded: 2, offers })).toBe(1);
    expect(spotsLeft({ playersNeeded: 1, offers })).toBe(0);
    expect(spotsLeft({ playersNeeded: 0, offers })).toBe(0);
  });
});
