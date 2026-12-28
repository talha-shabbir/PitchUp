import { mySide } from './my-side';

const day = (d: number) => new Date(Date.UTC(2026, 11, d));
const side = (id: string, captainId: string, joined?: Date) => ({
  id,
  captainId,
  members: joined ? [{ createdAt: joined }] : [],
});
const match = (over: object = {}) => ({
  status: 'COMPLETED' as const,
  matchDateTime: day(12),
  startedAt: day(12),
  innings: [] as unknown[],
  ...over,
});
const sideFor = (joined: Date, over: object = {}) =>
  mySide(
    match(over),
    [side('lions', 'ali', joined), side('kings', 'omar')],
    'bilal',
  )?.id ?? null;

describe('mySide', () => {
  it('hides a match the team finished before the player joined', () => {
    expect(sideFor(day(28))).toBeNull();
  });

  it('keeps a finished match the player was in the squad for', () => {
    expect(sideFor(day(1))).toBe('lions');
  });

  it('keeps an old match the player has figures in, even if re-added later', () => {
    expect(sideFor(day(28), { innings: [{ id: 'i1' }] })).toBe('lions');
  });

  it('shows a new player every match that is not over yet', () => {
    for (const status of ['PENDING', 'CONFIRMED', 'IN_PROGRESS'] as const) {
      expect(sideFor(day(28), { status })).toBe('lions');
    }
  });

  it('hides matches cancelled before the player joined', () => {
    expect(
      sideFor(day(28), { status: 'CANCELLED', startedAt: null }),
    ).toBeNull();
  });

  it('gives a captain every match, on the side they captain', () => {
    const sides: Parameters<typeof mySide>[1] = [
      side('lions', 'ali', day(1)),
      side('kings', 'omar'),
    ];
    expect(mySide(match(), sides, 'omar')).toBe(sides[1]);
  });
});
