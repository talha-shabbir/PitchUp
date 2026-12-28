import { RecommendationService } from './recommendation.service';

describe('RecommendationService', () => {
  const NOW = new Date('2026-12-24T12:00:00Z');
  const prisma = {
    team: { findFirst: jest.fn() },
    matchRequest: { findMany: jest.fn() },
    match: { findMany: jest.fn() },
  };
  const service = new RecommendationService(prisma as never);

  const request = (id: string, date: string) => ({
    id,
    teamId: 'host',
    city: 'Rawalpindi',
    skillLevel: 'INTERMEDIATE',
    preferredFormat: 'T20',
    matchDateTime: new Date(date),
    team: { city: null },
  });
  const recommended = async () =>
    (await service.matchRequests('u1')).map((r) => r.matchRequest.id);

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });
    prisma.team.findFirst.mockResolvedValue({
      id: 'mine',
      status: 'ACTIVE',
      city: 'Rawalpindi',
      skillLevel: 'INTERMEDIATE',
      preferredFormat: 'T20',
    });
    prisma.matchRequest.findMany.mockResolvedValue([
      request('free day', '2026-12-26T10:00:00Z'),
      request('busy day', '2026-12-27T04:00:00Z'),
    ]);
    prisma.match.findMany.mockResolvedValue([]);
  });
  afterEach(() => jest.useRealTimers());

  it('recommends good fits on free days', async () => {
    expect(await recommended()).toEqual(['free day', 'busy day']);
  });

  it('leaves out a day my team already plays on', async () => {
    prisma.match.findMany.mockResolvedValueOnce([
      { matchDateTime: new Date('2026-12-27T14:00:00Z') },
    ]);
    expect(await recommended()).toEqual(['free day']);
  });

  it('does not count cancelled matches, or those of other teams', async () => {
    await recommended();
    const calls = prisma.match.findMany.mock.calls as [{ where: object }][];
    expect(calls[0][0].where).toMatchObject({
      status: { not: 'CANCELLED' },
      OR: [
        { matchRequest: { teamId: 'mine' } },
        { challenge: { challengingTeamId: 'mine' } },
      ],
    });
  });
});
