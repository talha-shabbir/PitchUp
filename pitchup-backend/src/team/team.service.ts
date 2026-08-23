import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTeamDto } from './dto/create-team.dto';

@Injectable()
export class TeamService {
  constructor(private prisma: PrismaService) {}

  async create(createTeamDto: CreateTeamDto, captainId: string) {
    const team = await this.prisma.team.create({
      data: {
        name: createTeamDto.name,
        captainId: captainId,
      },
    });

    return team;
  }
}