import { MatchRequestService } from './match-request/match-request.service';

/** The feed is for finding opponents; my own requests are listed apart. */
describe('My own match requests', () => {
  const NOW = new Date('2026-12-24T12:00:00Z');
  const findMany = jest.fn();
  const service = new MatchRequestService(
    { matchRequest: { findMany } } as never,
    { notify: jest.fn() } as never,
  );
  const where = () =>
    (findMany.mock.calls as [{ where: object }][])[0][0].where;

  beforeEach(() => {
    jest.useFakeTimers({ now: NOW });
    findMany.mockReset().mockResolvedValue([]);
  });
  afterEach(() => jest.useRealTimers());

  it('are left out of the feed', async () => {
    await service.findAll({}, 'u1');
    expect(where()).toMatchObject({
      team: { status: 'ACTIVE', captainId: { not: 'u1' } },
    });
  });

  it('are listed while they are open and in the future', async () => {
    await service.findMine('u1');
    expect(where()).toEqual({
      status: 'OPEN',
      team: { status: 'ACTIVE', captainId: 'u1' },
      matchDateTime: { gt: NOW },
    });
  });
});
