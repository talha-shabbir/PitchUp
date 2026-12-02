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

const MEMBER_SELECT = {
  id: true,
  name: true,
  role: true,
  userId: true,
  createdAt: true,
} as const;

@Injectable()
export class TeamService {
  constructor(private prisma: PrismaService) { }

  async create(createTeamDto: CreateTeamDto, captainId: string) {
    const captain = await this.prisma.user.findUnique({
      where: { id: captainId },
    });
    if (!captain) throw new NotFoundException('User not found');

    // the captain is automatically the first member of the squad
    const team = await this.prisma.team.create({
      data: {
        ...createTeamDto,
        captainId: captainId,
        members: {
          create: { userId: captain.id, name: captain.name, role: captain.role },
        },
      },
    });

    return team;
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
        members: { select: MEMBER_SELECT, orderBy: { createdAt: 'asc' } },
      },
    });
    return team; // null if they don't have one — that's fine, frontend checks for null
  }

  // Any logged-in user can view a squad (opponents need it for scoring).
  async getMembers(teamId: string) {
    const team = await this.prisma.team.findUnique({ where: { id: teamId } });
    if (!team) throw new NotFoundException('Team not found');

    return this.prisma.teamMember.findMany({
      where: { teamId },
      select: MEMBER_SELECT,
      orderBy: { createdAt: 'asc' },
    });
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

      return this.prisma.teamMember.create({
        data: {
          teamId,
          userId: player.id,
          name: player.name,
          role: dto.role ?? player.role,
        },
        select: MEMBER_SELECT,
      });
    }

    const name = dto.name?.trim();
    if (!name) {
      throw new BadRequestException('Provide either a player email or a name');
    }

    return this.prisma.teamMember.create({
      data: { teamId, name, role: dto.role },
      select: MEMBER_SELECT,
    });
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

    await this.prisma.teamMember.delete({ where: { id: memberId } });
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
