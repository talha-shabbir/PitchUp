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
