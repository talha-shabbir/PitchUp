import { ChallengeService } from './challenge/challenge.service';
import { MatchRequestService } from './match-request/match-request.service';

/** A match request whose date has passed is hidden and can't be used any more. */
const NOW = new Date('2026-12-24T12:00:00Z');
const PAST = new Date('2026-12-20T10:00:00Z');
const FUTURE = new Date('2026-12-28T10:00:00Z');

describe('Expired match requests', () => {
  const prisma = {
    user: { findUnique: jest.fn() },
    team: { findUnique: jest.fn() },
    matchRequest: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
    },
    challenge: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    match: { create: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  const notifications = { notify: jest.fn() };
  const requests = new MatchRequestService(
    prisma as never,
    notifications as never,
  );
  const challenges = new ChallengeService(
    prisma as never,
    notifications as never,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    jest.useFakeTimers({ now: NOW });
    prisma.matchRequest.findMany.mockResolvedValue([]);
    prisma.challenge.findMany.mockResolvedValue([]);
    prisma.user.findUnique.mockResolvedValue({ phone: '+923001234567' });
    prisma.$transaction.mockImplementation(
      (run: (tx: typeof prisma) => unknown) => run(prisma),
    );
    prisma.$queryRaw.mockResolvedValue([{ status: 'OPEN' }]);
    prisma.matchRequest.updateMany.mockResolvedValue({ count: 1 });
    prisma.challenge.updateMany.mockResolvedValue({ count: 1 });
  });
  afterEach(() => jest.useRealTimers());

  type Where = {
    matchDateTime?: unknown;
    matchRequest: { matchDateTime: unknown };
  };
  const whereOf = (fn: jest.Mock) =>
    (fn.mock.calls as [{ where: Where }][])[0][0].where;

  describe('open matches list', () => {
    it('asks only for requests in the future', async () => {
      await requests.findAll({}, 'u1');
      expect(whereOf(prisma.matchRequest.findMany).matchDateTime).toEqual({
        gt: NOW,
      });
    });

    it('still hides past ones when a day is picked', async () => {
      const dateFrom = '2026-12-24T00:00:00.000Z';
      const dateTo = '2026-12-25T00:00:00.000Z';
      await requests.findAll({ dateFrom, dateTo }, 'u1');
      expect(whereOf(prisma.matchRequest.findMany).matchDateTime).toEqual({
        gt: NOW,
        gte: new Date(dateFrom),
        lt: new Date(dateTo),
      });
    });
  });

  it('hides incoming challenges for expired requests', async () => {
    await challenges.findIncoming('u1');
    expect(
      whereOf(prisma.challenge.findMany).matchRequest.matchDateTime,
    ).toEqual({ gt: NOW });
  });

  describe('posting', () => {
    const post = (date: Date) =>
      requests.create(
        't1',
        {
          matchDateTime: date.toISOString(),
          ground: 'G',
          city: 'Rawalpindi',
          area: 'Saddar',
        },
        'u1',
      );
    beforeEach(() =>
      prisma.team.findUnique.mockResolvedValue({
        captainId: 'u1',
        status: 'ACTIVE',
      }),
    );

    it('rejects a past date', async () => {
      await expect(post(PAST)).rejects.toThrow('date and time in the future');
      expect(prisma.matchRequest.create).not.toHaveBeenCalled();
    });

    it('allows a future date', async () => {
      await post(FUTURE);
      expect(prisma.matchRequest.create).toHaveBeenCalled();
    });
  });

  describe('challenging', () => {
    const challenge = (date: Date) => {
      prisma.matchRequest.findUnique.mockResolvedValue({
        status: 'OPEN',
        teamId: 'host',
        ground: 'G',
        matchDateTime: date,
        team: { status: 'ACTIVE', captainId: 'u2' },
      });
      prisma.team.findUnique.mockResolvedValue({
        captainId: 'u1',
        status: 'ACTIVE',
        name: 'Mine',
      });
      return challenges.create('r1', 'mine', 'u1');
    };

    it('rejects an expired request', async () => {
      await expect(challenge(PAST)).rejects.toThrow('match date has passed');
      expect(prisma.challenge.create).not.toHaveBeenCalled();
    });

    it('allows a future request', async () => {
      await challenge(FUTURE);
      expect(prisma.challenge.create).toHaveBeenCalled();
    });
  });

  describe('accepting', () => {
    const accept = (date: Date) => {
      prisma.challenge.findUnique.mockResolvedValue({
        id: 'c1',
        status: 'PENDING',
        matchRequestId: 'r1',
        matchRequest: {
          status: 'OPEN',
          ground: 'G',
          matchDateTime: date,
          team: { captainId: 'u1', status: 'ACTIVE', name: 'Host' },
        },
        challengingTeam: { status: 'ACTIVE', captainId: 'u2' },
      });
      prisma.match.create.mockResolvedValue({ id: 'm1' });
      return challenges.accept('c1', 'u1');
    };

    it('does not create a match in the past', async () => {
      await expect(accept(PAST)).rejects.toThrow('match date has passed');
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('creates a match in the future', async () => {
      await expect(accept(FUTURE)).resolves.toEqual({ id: 'm1' });
    });
  });
});
