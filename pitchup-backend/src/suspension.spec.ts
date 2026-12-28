import { ForbiddenException } from '@nestjs/common';
import { TeamService } from './team/team.service';
import { MatchRequestService } from './match-request/match-request.service';
import { ChallengeService } from './challenge/challenge.service';
import { MatchService } from './match/match.service';

/**
 * Tests for the suspension rules added to existing services.
 * The database is replaced by jest mocks, so these check OUR LOGIC,
 * not PostgreSQL itself.
 */

const withPhone = { findUnique: () => Promise.resolve({ phone: '+923001234567' }) };

describe('TeamService.updateTeam', () => {
  const findUnique = jest.fn();
  const update = jest.fn();
  const service = new TeamService({ team: { findUnique, update } } as any);

  beforeEach(() => { findUnique.mockReset(); update.mockReset(); });

  it('blocks the captain of a SUSPENDED team', async () => {
    findUnique.mockResolvedValue({ id: 't1', captainId: 'u1', status: 'SUSPENDED' });
    await expect(service.updateTeam('t1', { city: 'Lahore' }, 'u1')).rejects.toThrow(
      new ForbiddenException('This team has been suspended'),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('still lets the captain of an ACTIVE team update it', async () => {
    findUnique.mockResolvedValue({ id: 't1', captainId: 'u1', status: 'ACTIVE' });
    update.mockResolvedValue({ id: 't1' });
    await service.updateTeam('t1', { city: 'Lahore' }, 'u1');
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('keeps the original "not the captain" error first (no status leak)', async () => {
    findUnique.mockResolvedValue({ id: 't1', captainId: 'someone-else', status: 'SUSPENDED' });
    await expect(service.updateTeam('t1', {}, 'u1')).rejects.toThrow(
      'You are not the captain of this team',
    );
  });
});

describe('MatchRequestService', () => {
  const team = { findUnique: jest.fn() };
  const matchRequest = { create: jest.fn(), findMany: jest.fn() };
  const service = new MatchRequestService({ team, matchRequest, user: withPhone } as any, {} as any);
  const dto = { matchDateTime: new Date(Date.now() + 86_400_000).toISOString(), ground: 'G' } as any;

  beforeEach(() => { jest.clearAllMocks(); });

  it('blocks a SUSPENDED team from posting a match request', async () => {
    team.findUnique.mockResolvedValue({ id: 't1', captainId: 'u1', status: 'SUSPENDED' });
    await expect(service.create('t1', dto, 'u1')).rejects.toThrow(
      'This team has been suspended',
    );
    expect(matchRequest.create).not.toHaveBeenCalled();
  });

  it('lets an ACTIVE team post a match request', async () => {
    team.findUnique.mockResolvedValue({ id: 't1', captainId: 'u1', status: 'ACTIVE' });
    matchRequest.create.mockResolvedValue({ id: 'r1' });
    await service.create('t1', dto, 'u1');
    expect(matchRequest.create).toHaveBeenCalledTimes(1);
  });

  it('hides requests of suspended teams from the public board, keeping OPEN + filters', async () => {
    matchRequest.findMany.mockResolvedValue([]);
    await service.findAll({ city: 'Lahore' } as any, 'u1');
    const where = matchRequest.findMany.mock.calls[0][0].where;
    expect(where.status).toBe('OPEN');
    expect(where.team).toMatchObject({ status: 'ACTIVE' });
    expect(where.city).toBe('Lahore');
  });

  it("flags requests the caller's team already challenged", async () => {
    matchRequest.findMany.mockResolvedValue([
      { id: 'r1', challenges: [{ status: 'PENDING' }] },
      { id: 'r2', challenges: [] },
    ]);
    const result: any[] = await service.findAll({} as any, 'u1');
    const include = matchRequest.findMany.mock.calls[0][0].include;
    expect(include.challenges.where).toEqual({ challengingTeam: { captainId: 'u1' } });
    expect(result[0].myChallengeStatus).toBe('PENDING');
    expect(result[1].myChallengeStatus).toBeNull();
    expect(result[0].challenges).toBeUndefined();
  });

  it("still has the teammate's findMine() method", () => {
    expect(typeof service.findMine).toBe('function');
  });
});

describe('ChallengeService', () => {
  const db: any = {
    user: withPhone,
    matchRequest: { findUnique: jest.fn() },
    team: { findUnique: jest.fn() },
    challenge: {
      create: jest.fn(), findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn(), updateMany: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    match: { create: jest.fn() },
    $queryRaw: jest.fn(),
    $transaction: jest.fn(),
  };
  db.matchRequest.updateMany = jest.fn();
  const notifications = { notify: jest.fn() };
  const service = new ChallengeService(db, notifications as any);

  beforeEach(() => {
    jest.clearAllMocks();
    db.$transaction.mockImplementation((run: any) => run(db));
    db.$queryRaw.mockResolvedValue([{ status: 'OPEN' }]);
    db.matchRequest.updateMany.mockResolvedValue({ count: 1 });
    db.challenge.updateMany.mockResolvedValue({ count: 1 });
  });

  const openRequest = (hostStatus: string) => ({
    id: 'r1', status: 'OPEN', teamId: 'host', team: { status: hostStatus },
  });
  const challenger = (status: string) => ({ id: 'ch', captainId: 'u2', status });

  describe('create', () => {
    it('blocks a SUSPENDED challenging team', async () => {
      db.matchRequest.findUnique.mockResolvedValue(openRequest('ACTIVE'));
      db.team.findUnique.mockResolvedValue(challenger('SUSPENDED'));
      await expect(service.create('r1', 'ch', 'u2')).rejects.toThrow('Your team has been suspended');
      expect(db.challenge.create).not.toHaveBeenCalled();
    });

    it('blocks challenging a request owned by a SUSPENDED team', async () => {
      db.matchRequest.findUnique.mockResolvedValue(openRequest('SUSPENDED'));
      db.team.findUnique.mockResolvedValue(challenger('ACTIVE'));
      await expect(service.create('r1', 'ch', 'u2')).rejects.toThrow('no longer available');
      expect(db.challenge.create).not.toHaveBeenCalled();
    });

    it('allows a challenge between two ACTIVE teams', async () => {
      db.matchRequest.findUnique.mockResolvedValue(openRequest('ACTIVE'));
      db.team.findUnique.mockResolvedValue(challenger('ACTIVE'));
      db.challenge.create.mockResolvedValue({ id: 'c1' });
      await service.create('r1', 'ch', 'u2');
      expect(db.challenge.create).toHaveBeenCalledTimes(1);
    });

    it('blocks the same team challenging the same request twice', async () => {
      db.matchRequest.findUnique.mockResolvedValue(openRequest('ACTIVE'));
      db.team.findUnique.mockResolvedValue(challenger('ACTIVE'));
      db.challenge.findFirst.mockResolvedValueOnce({ status: 'PENDING' });
      await expect(service.create('r1', 'ch', 'u2')).rejects.toThrow('already challenged');
      expect(db.challenge.create).not.toHaveBeenCalled();
    });
  });

  describe('accept', () => {
    const challengeRow = (hostStatus: string, challengerStatus: string) => ({
      id: 'c1', matchRequestId: 'r1', status: 'PENDING',
      matchRequest: {
        status: 'OPEN', ground: 'G', matchDateTime: new Date(Date.now() + 86_400_000), preferredFormat: null,
        team: { captainId: 'u1', status: hostStatus },
      },
      challengingTeam: { status: challengerStatus },
    });

    it('blocks accepting when the HOST team is suspended', async () => {
      db.challenge.findUnique.mockResolvedValue(challengeRow('SUSPENDED', 'ACTIVE'));
      await expect(service.accept('c1', 'u1')).rejects.toThrow('Your team has been suspended');
      expect(db.$transaction).not.toHaveBeenCalled();
    });

    it('blocks accepting when the CHALLENGING team is suspended', async () => {
      db.challenge.findUnique.mockResolvedValue(challengeRow('ACTIVE', 'SUSPENDED'));
      await expect(service.accept('c1', 'u1')).rejects.toThrow('challenging team has been suspended');
      expect(db.$transaction).not.toHaveBeenCalled();
    });

    it('creates the match when both teams are ACTIVE', async () => {
      db.challenge.findUnique.mockResolvedValue(challengeRow('ACTIVE', 'ACTIVE'));
      db.match.create.mockResolvedValue({ id: 'm1' });
      await expect(service.accept('c1', 'u1')).resolves.toEqual({ id: 'm1' });
      expect(db.$transaction).toHaveBeenCalledTimes(1);
    });

    it('makes no second match when accepted twice at the same moment', async () => {
      db.challenge.findUnique.mockResolvedValue(challengeRow('ACTIVE', 'ACTIVE'));
      db.matchRequest.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.accept('c1', 'u1')).rejects.toThrow('no longer open');
      expect(db.match.create).not.toHaveBeenCalled();
      expect(notifications.notify).not.toHaveBeenCalled();
    });

    it('makes no match when the challenge was taken back at the same moment', async () => {
      db.challenge.findUnique.mockResolvedValue(challengeRow('ACTIVE', 'ACTIVE'));
      db.challenge.updateMany.mockResolvedValue({ count: 0 });
      await expect(service.accept('c1', 'u1')).rejects.toThrow('taken back');
      expect(db.match.create).not.toHaveBeenCalled();
    });

    it('does not check team status before authorisation (non-captain still gets the old error)', async () => {
      db.challenge.findUnique.mockResolvedValue({
        ...challengeRow('SUSPENDED', 'SUSPENDED'),
        matchRequest: { ...challengeRow('SUSPENDED', 'SUSPENDED').matchRequest, team: { captainId: 'other', status: 'SUSPENDED' } },
      });
      await expect(service.accept('c1', 'u1')).rejects.toThrow('not authorized to accept');
    });
  });
});

describe('MatchService.updateStatus', () => {
  const findUnique = jest.fn();
  const update = jest.fn();
  const service = new MatchService({ match: { findUnique, updateMany: update } } as any, { notify: jest.fn() } as any);

  beforeEach(() => { jest.clearAllMocks(); update.mockResolvedValue({ count: 1 }); });

  const matchRow = (hostStatus: string, challengerStatus: string, status = 'CONFIRMED') => ({
    id: 'm1', status,
    matchRequest: { team: { captainId: 'host-captain', status: hostStatus, members: [] } },
    challenge: { challengingTeam: { captainId: 'chal-captain', status: challengerStatus, members: [] } },
  });

  it('blocks a captain whose own team is SUSPENDED', async () => {
    findUnique.mockResolvedValue(matchRow('SUSPENDED', 'ACTIVE'));
    await expect(service.updateStatus('m1', 'host-captain', 'CANCELLED' as any)).rejects.toThrow(
      'Your team has been suspended',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('lets the ACTIVE team cancel when the OTHER team is suspended', async () => {
    findUnique.mockResolvedValue(matchRow('ACTIVE', 'SUSPENDED'));
    await service.updateStatus('m1', 'host-captain', 'CANCELLED' as any);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('does NOT let the ACTIVE team start the match when the other team is suspended', async () => {
    findUnique.mockResolvedValue(matchRow('ACTIVE', 'SUSPENDED'));
    await expect(service.updateStatus('m1', 'host-captain', 'IN_PROGRESS' as any)).rejects.toThrow(
      'only cancel',
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('keeps the existing behaviour when both teams are ACTIVE', async () => {
    findUnique.mockResolvedValue(matchRow('ACTIVE', 'ACTIVE'));
    await service.updateStatus('m1', 'chal-captain', 'CANCELLED' as any);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('leaves starting a match to live scoring', async () => {
    findUnique.mockResolvedValue(matchRow('ACTIVE', 'ACTIVE'));
    await expect(service.updateStatus('m1', 'host-captain', 'IN_PROGRESS' as any)).rejects.toThrow(
      'Cannot change status',
    );
  });

  it('still enforces the existing transition rules', async () => {
    findUnique.mockResolvedValue(matchRow('ACTIVE', 'ACTIVE', 'COMPLETED'));
    await expect(service.updateStatus('m1', 'host-captain', 'CANCELLED' as any)).rejects.toThrow(
      'Cannot change status',
    );
  });
});
