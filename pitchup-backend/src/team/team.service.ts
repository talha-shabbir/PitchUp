import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';
import { AddMemberDto } from './dto/add-member.dto';
import { freezeLineups } from '../match/freeze-lineups';
import { memberRole } from './member-role';
import type { Role } from '../../generated/prisma/enums';

const MEMBER_SELECT = {
  id: true,
  name: true,
  role: true,
  userId: true,
  createdAt: true,
  user: { select: { role: true, photo: true } }, // from the player's profile
} as const;

// What the app receives: one `role` and `photo`, without the nested user.
function toMember<
  T extends {
    role: Role | null;
    user: { role: Role | null; photo: string | null } | null;
  },
>({ user, ...member }: T) {
  return {
    ...member,
    role: memberRole({ role: member.role, user }),
    photo: user?.photo ?? null,
  };
}

@Injectable()
export class TeamService {
  constructor(private prisma: PrismaService) { }

  async create(createTeamDto: CreateTeamDto, captainId: string) {
    const captain = await this.prisma.user.findUnique({
      where: { id: captainId },
    });
    if (!captain) throw new NotFoundException('User not found');

    // the captain is automatically the first member of the squad
    return this.prisma.$transaction(async (tx) => {
      // locks the captain, so two quick taps can't make two teams
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${captainId} FOR UPDATE`;
      // the app shows one own team, so a second one would be lost
      if (await tx.team.findFirst({ where: { captainId }, select: { id: true } })) {
        throw new ConflictException('You already have a team');
      }
      return tx.team.create({
        data: {
          ...createTeamDto,
          captainId: captainId,
          members: {
            create: { userId: captain.id, name: captain.name, role: captain.role },
          },
        },
      });
    });
  }

  async updateTeam(
    teamId: string,
    updateTeamDto: UpdateTeamDto,
    userId: string,
  ) {
    // 1. find the team
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
    });

    // 2. does it even exist?
    if (!team) {
      throw new NotFoundException('Team not found');
    }

    // 3. is this user actually the captain of this specific team?
    if (team.captainId !== userId) {
      throw new ForbiddenException('You are not the captain of this team');
    }

    // 3b. a suspended team cannot be edited
    if (team.status === 'SUSPENDED') {
      throw new ForbiddenException('This team has been suspended');
    }

    // 4. all checks passed — do the update
    const updatedTeam = await this.prisma.team.update({
      where: { id: teamId },
      data: updateTeamDto,
    });

    return updatedTeam;
  }

  async findMine(userId: string) {
    const team = await this.prisma.team.findFirst({
      where: { captainId: userId },
      include: {
        captain: { select: { phone: true } }, // needed to host or challenge
        members: { select: MEMBER_SELECT, orderBy: { createdAt: 'asc' } },
      },
    });
    if (!team) return null; // no team yet: that's fine, the app checks for null
    return { ...team, members: team.members.map(toMember) };
  }

  // Teams the user plays in but does not captain. Kept apart from findMine(),
  // because the app uses that one to decide who may host and challenge.
  async findPlayingIn(userId: string) {
    const teams = await this.prisma.team.findMany({
      where: {
        members: { some: { userId } },
        captainId: { not: userId },
      },
      include: {
        members: { select: MEMBER_SELECT, orderBy: { createdAt: 'asc' } },
      },
      orderBy: { name: 'asc' },
    });
    return teams.map((team) => ({
      ...team,
      members: team.members.map(toMember),
    }));
  }

  // Any logged-in user can view a squad (opponents need it for scoring).
  async getMembers(teamId: string) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Team not found');

    const members = await this.prisma.teamMember.findMany({
      where: { teamId },
      select: MEMBER_SELECT,
      orderBy: { createdAt: 'asc' },
    });
    return members.map(toMember);
  }

  async addMember(teamId: string, dto: AddMemberDto, userId: string) {
    await this.assertCaptain(teamId, userId);

    if (dto.email) {
      const player = await this.prisma.user.findFirst({
        where: { email: { equals: dto.email.trim(), mode: 'insensitive' } },
      });
      if (!player) {
        throw new NotFoundException(
          'No registered player with that email. Add them by name instead.',
        );
      }

      const existing = await this.prisma.teamMember.findUnique({
        where: { teamId_userId: { teamId, userId: player.id } },
      });
      if (existing) throw new ConflictException(`${player.name} is already in this team`);

      const added = await this.prisma.teamMember.create({
        data: {
          teamId,
          userId: player.id,
          name: player.name,
          role: dto.role ?? player.role,
        },
        select: MEMBER_SELECT,
      });
      return toMember(added);
    }

    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('Provide either a player email or a name');
    }

    const guest = await this.prisma.teamMember.create({
      data: { teamId, name, role: dto.role },
      select: MEMBER_SELECT,
    });
    return toMember(guest);
  }

  async removeMember(teamId: string, memberId: string, userId: string) {
    await this.assertCaptain(teamId, userId);

    const member = await this.prisma.teamMember.findUnique({
      where: { id: memberId },
    });
    if (!member || member.teamId !== teamId) {
      throw new NotFoundException('Player not found in this team');
    }
    if (member.userId === userId) {
      throw new BadRequestException('The captain cannot be removed from the team');
    }

    await this.prisma.$transaction(async (tx) => {
      await freezeLineups(tx, teamId); // keeps their name on old scorecards
      await tx.teamMember.delete({ where: { id: memberId } });
    });
    return { removed: true };
  }

  private async assertCaptain(teamId: string, userId: string) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Team not found');
    if (team.captainId !== userId) {
      throw new ForbiddenException('You are not the captain of this team');
    }
    if (team.status === 'SUSPENDED') {
      throw new ForbiddenException('This team has been suspended');
    }
    return team;
  }
}
