import { Test, TestingModule } from '@nestjs/testing';
import { TeamService } from './team.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TeamService', () => {
  let service: TeamService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TeamService,
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    service = module.get<TeamService>(TeamService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('gives a captain only one team, even on a double tap', async () => {
    const create = jest.fn();
    const db: any = {
      user: { findUnique: jest.fn().mockResolvedValue({ id: 'ali', name: 'Ali' }) },
      team: { findFirst: jest.fn().mockResolvedValue({ id: 't1' }), create },
      $queryRaw: jest.fn(),
      $transaction: (run: any) => run(db),
    };
    await expect(
      new TeamService(db).create({ name: 'Second' }, 'ali'),
    ).rejects.toThrow('You already have a team');
    expect(create).not.toHaveBeenCalled();
  });

  describe('teams I play in', () => {
    it('looks for teams with me in the squad that someone else captains', async () => {
      const findMany = jest.fn().mockResolvedValue([
        {
          id: 't1',
          captainId: 'ali',
          members: [
            {
              id: 'm1',
              name: 'Bilal',
              userId: 'bilal',
              role: null,
              user: { role: 'BOWLER', photo: 'b.jpg' },
            },
          ],
        },
      ]);
      const teams = await new TeamService({
        team: { findMany },
      } as any).findPlayingIn('bilal');

      expect(findMany.mock.calls[0][0].where).toEqual({
        members: { some: { userId: 'bilal' } },
        captainId: { not: 'bilal' },
      });
      expect(teams[0].members[0]).toMatchObject({
        role: 'BOWLER',
        photo: 'b.jpg',
      });
      expect(teams[0].members[0]).not.toHaveProperty('user');
    });
  });

  describe('squad roles', () => {
    const member = (over: object) => ({
      id: 'm1',
      name: 'Ali',
      userId: 'u1',
      createdAt: new Date(),
      role: null,
      user: null,
      ...over,
    });
    const roleShownFor = async (over: object) => {
      const prisma = {
        team: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 't1', members: [member(over)] }),
        },
      };
      const team = await new TeamService(prisma as any).findMine('u1');
      expect(team!.members[0]).not.toHaveProperty('user');
      return team!.members[0].role;
    };

    it("shows a player's current profile role, not the old copy", async () => {
      await expect(
        roleShownFor({ role: 'BOWLER', user: { role: 'ALL_ROUNDER' } }),
      ).resolves.toBe('ALL_ROUNDER');
    });

    it('shows the profile role when the squad entry has none', async () => {
      await expect(
        roleShownFor({ role: null, user: { role: 'ALL_ROUNDER' } }),
      ).resolves.toBe('ALL_ROUNDER');
    });

    it("falls back to the captain's choice until the player picks a role", async () => {
      await expect(
        roleShownFor({ role: 'BOWLER', user: { role: null } }),
      ).resolves.toBe('BOWLER');
    });

    it('keeps the role given to a guest', async () => {
      await expect(
        roleShownFor({ userId: null, role: 'BATSMAN', user: null }),
      ).resolves.toBe('BATSMAN');
    });
  });
});
