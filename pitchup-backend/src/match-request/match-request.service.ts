import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMatchRequestDto } from './dto/create-match-request.dto';
import { FilterMatchRequestDto } from './dto/filter-match-request.dto';

@Injectable()
export class MatchRequestService {
  constructor(private prisma: PrismaService) { }

  async create(teamId: string, dto: CreateMatchRequestDto, userId: string) {
    // 1. fetch the team
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
    });
    // 2. if it doesn't exist -> NotFoundException
    if (!team) {
      throw new NotFoundException('Team not found');
    }
    // 3. if team.captainId !== userId -> ForbiddenException
    if (team.captainId !== userId) {
      throw new ForbiddenException('Only the team captain can create a match request');
    }
    // 3b. a suspended team cannot post match requests
    if (team.status === 'SUSPENDED') {
      throw new ForbiddenException('This team has been suspended');
    }
    // 3c. nobody can play a match in the past
    if (new Date(dto.matchDateTime) <= new Date()) {
      throw new BadRequestException(
        'Please choose a date and time in the future',
      );
    }
    // 4. otherwise create the MatchRequest
    const matchRequest = await this.prisma.matchRequest.create({
      data: {
        teamId: teamId,
        ...dto,
      },
    });
    return matchRequest;
  }

  async findAll(filters: FilterMatchRequestDto, userId: string) {
    const requests = await this.prisma.matchRequest.findMany({
      where: {
        status: 'OPEN',
        // requests from suspended teams are hidden from the public board
        team: { status: 'ACTIVE' },
        ...(filters.city && { city: filters.city }),
        ...(filters.preferredFormat && { preferredFormat: filters.preferredFormat }),
        ...(filters.skillLevel && { skillLevel: filters.skillLevel }),
        matchDateTime: {
          gt: new Date(), // expired requests stay in the database but are not shown
          ...(filters.dateFrom && { gte: new Date(filters.dateFrom) }),
          ...(filters.dateTo && { lt: new Date(filters.dateTo) }),
        },
      },
      include: {
        team: {
          include: {
            captain: {
              select: { name: true },
            },
          },
        },
        // only the caller's own challenge (if any), so the app can show "Challenge sent"
        challenges: {
          where: { challengingTeam: { captainId: userId } },
          select: { status: true },
          take: 1,
        },
      },
    });

    return requests.map(({ challenges, ...request }) => ({
      ...request,
      myChallengeStatus: challenges[0]?.status ?? null,
    }));
  }

  async findMine(userId: string) {
    return this.prisma.matchRequest.findMany({
      where: {
        status: 'OPEN',
        team: { captainId: userId },
      },
      include: {
        team: {
          include: {
            captain: { select: { name: true } },
          },
        },
      },
      orderBy: { matchDateTime: 'asc' },
    });
  }
}