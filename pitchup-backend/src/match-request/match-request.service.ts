import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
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
    // 4. otherwise create the MatchRequest
    const matchRequest = await this.prisma.matchRequest.create({
      data: {
        teamId: teamId,
        ...dto,
      },
    });
    return matchRequest;
  }

  async findAll(filters: FilterMatchRequestDto) {
    return this.prisma.matchRequest.findMany({
      where: {
        status: 'OPEN',
        ...(filters.city && { city: filters.city }),
        ...(filters.preferredFormat && { preferredFormat: filters.preferredFormat }),
        ...(filters.skillLevel && { skillLevel: filters.skillLevel }),
        ...((filters.dateFrom || filters.dateTo) && {
          matchDateTime: {
            ...(filters.dateFrom && { gte: new Date(filters.dateFrom) }),
            ...(filters.dateTo && { lt: new Date(filters.dateTo) }),
          },
        }),
      },
      include: {
        team: {
          include: {
            captain: {
              select: { name: true },
            },
          },
        },
      },
    });
  }
}