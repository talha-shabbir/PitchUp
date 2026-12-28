import { MatchService } from './match.service';

const team = (id: string, captainId: string, myMemberships = 0) => ({
  id,
  name: id,
  captainId,
  captain: { name: captainId, email: `${captainId}@x.pk`, phone: '0300' },
  // the query only loads the caller's own squad entries
  members: Array.from({ length: myMemberships }, () => ({
    createdAt: new Date('2026-12-01'),
  })),
});

const matchRow = (host: object, away: object) => ({
  id: 'm1',
  status: 'CONFIRMED',
  ground: 'F-9 Park',
  matchDateTime: new Date('2026-12-12'),
  startedAt: null as Date | null,
  innings: [],
  players: [],
  _count: { players: 0 },
  matchRequest: { id: 'r1', team: host },
  challenge: { id: 'c1', challengingTeam: away },
});

describe('MatchService.findMine', () => {
  const findMany = jest.fn();
  const service = new MatchService(
    { match: { findMany } } as never,
    { notify: jest.fn() } as never,
  );
  const mine = async (userId: string, host: object, away: object) => {
    findMany.mockResolvedValue([matchRow(host, away)]);
    return (await service.findMine(userId))[0];
  };

  it('gives a captain the contact details of both captains', async () => {
    const match = await mine(
      'ali',
      team('lions', 'ali', 1),
      team('kings', 'omar'),
    );
    expect(match).toMatchObject({ myRole: 'CAPTAIN', myTeamId: 'lions' });
    expect(match.challenge.challengingTeam.captain).toEqual({
      name: 'omar',
      email: 'omar@x.pk',
      phone: '0300',
    });
  });

  it('gives a player the match without any contact details', async () => {
    const match = await mine(
      'bilal',
      team('lions', 'ali'),
      team('kings', 'omar', 1),
    );
    expect(match).toMatchObject({ myRole: 'PLAYER', myTeamId: 'kings' });
    expect(match.matchRequest.team.captain.name).toBe('ali');
    expect(JSON.stringify(match)).not.toMatch(/x\.pk|0300/);
  });

  it('treats someone as captain even if they also play for the other side', async () => {
    const match = await mine(
      'omar',
      team('lions', 'ali', 1),
      team('kings', 'omar', 1),
    );
    expect(match).toMatchObject({ myRole: 'CAPTAIN', myTeamId: 'kings' });
  });

  it('leaves out matches finished before the player joined, here and in history', async () => {
    const old = {
      ...matchRow(team('lions', 'ali', 1), team('kings', 'omar')),
      status: 'COMPLETED',
      matchDateTime: new Date('2026-11-20'),
    };
    findMany.mockResolvedValue([old]);
    await expect(service.findMine('bilal')).resolves.toEqual([]);
    await expect(service.findHistory('bilal')).resolves.toEqual([]);
    await expect(service.findMine('ali')).resolves.toHaveLength(1);
  });

  it('does not send squad entries to the app', async () => {
    const match = await mine(
      'ali',
      team('lions', 'ali', 1),
      team('kings', 'omar'),
    );
    expect(match.matchRequest.team).not.toHaveProperty('members');
    expect(match.challenge.challengingTeam).not.toHaveProperty('members');
  });
});

describe('MatchService.updateStatus for squads', () => {
  const update = jest.fn().mockResolvedValue({ count: 1 });
  const notify = jest.fn<
    void,
    [{ userId: string; type: string; body: string }[]]
  >();
  const side = (captainId: string, ...userIds: (string | null)[]) => ({
    id: captainId,
    name: captainId,
    captainId,
    status: 'ACTIVE',
    members: userIds.map((userId) => ({ userId })),
  });
  const service = new MatchService(
    {
      match: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            matchRow(
              side('ali', 'ali', 'bilal', null),
              side('omar', 'omar', 'zain'),
            ),
          ),
        updateMany: update,
      },
    } as never,
    { notify } as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('tells both squads, but not the captain who cancelled', async () => {
    await service.updateStatus('m1', 'ali', 'CANCELLED');
    const sent = notify.mock.calls[0][0];
    expect(sent.map((n) => n.userId)).toEqual(['bilal', 'omar', 'zain']);
    expect(sent.every((n) => n.type === 'MATCH_CANCELLED')).toBe(true);
  });

  it('saves who cancelled and why, and tells the others', async () => {
    await service.updateStatus('m1', 'ali', 'CANCELLED', 'Rain');
    expect(update).toHaveBeenCalledWith({
      where: { id: 'm1', status: 'CONFIRMED' },
      data: {
        status: 'CANCELLED',
        cancelReason: 'Rain',
        cancelledByTeamId: 'ali',
      },
    });
    expect(notify.mock.calls[0][0][0].body).toMatch(/Reason: Rain$/);
  });

  it('tells nobody again when the match was already cancelled a moment ago', async () => {
    update.mockResolvedValueOnce({ count: 0 });
    await expect(
      service.updateStatus('m1', 'ali', 'CANCELLED'),
    ).rejects.toThrow('has just changed');
    expect(notify).not.toHaveBeenCalled();
  });

  it('does not let a squad player cancel the match', async () => {
    await expect(
      service.updateStatus('m1', 'bilal', 'CANCELLED'),
    ).rejects.toThrow('You are not part of this match');
    expect(update).not.toHaveBeenCalled();
    expect(notify).not.toHaveBeenCalled();
  });
});
