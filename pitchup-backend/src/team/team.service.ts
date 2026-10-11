import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeamDto } from './dto/create-team.dto';
import { UpdateTeamDto } from './dto/update-team.dto';

@Injectable()
export class TeamService {
  constructor(private prisma: PrismaService) { }

  async create(createTeamDto: CreateTeamDto, captainId: string) {
    const team = await this.prisma.team.create({
      data: {
        ...createTeamDto,
        captainId: captainId,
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
    });
    return team; // null if they don't have one — that's fine, frontend checks for null
  }
}
