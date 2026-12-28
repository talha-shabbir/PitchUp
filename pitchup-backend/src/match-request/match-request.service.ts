import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { NotificationService } from '../notification/notification.service';
import { requirePhone } from '../phone/phone';
import { PrismaService } from '../prisma/prisma.service';
import { CreateMatchRequestDto } from './dto/create-match-request.dto';
import { UpdateMatchRequestDto } from './dto/update-match-request.dto';
import { FilterMatchRequestDto } from './dto/filter-match-request.dto';

@Injectable()
export class MatchRequestService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationService,
  ) { }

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
    await requirePhone(this.prisma, userId);
    // 4. otherwise create the MatchRequest
    const matchRequest = await this.prisma.matchRequest.create({
      data: {
        teamId: teamId,
        ...dto,
      },
    });
    return matchRequest;
  }

  /** Changes an open request. Teams that already challenged it are told. */
  async update(id: string, dto: UpdateMatchRequestDto, userId: string) {
    const request = await this.loadOwn(id, userId);
    if (new Date(dto.matchDateTime) <= new Date()) {
      throw new BadRequestException(
        'Please choose a date and time in the future',
      );
    }
    const { count } = await this.prisma.matchRequest.updateMany({
      where: { id, status: 'OPEN' },
      data: {
        ...dto,
        // left out of the form = emptied
        preferredFormat: dto.preferredFormat ?? null,
        skillLevel: dto.skillLevel ?? null,
        mapsLink: dto.mapsLink ?? null,
      },
    });
    if (count === 0) throw this.notOpen();
    await this.tellChallengers(
      request,
      'REQUEST_CHANGED',
      'Match details changed',
      `${request.team.name} changed the match you challenged, now at ${dto.ground}. Check the new details.`,
    );
    return { updated: true };
  }

  /** Takes an open request off the board and turns down its challenges. */
  async cancel(id: string, userId: string) {
    const request = await this.loadOwn(id, userId);
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.matchRequest.updateMany({
        where: { id, status: 'OPEN' },
        data: { status: 'CLOSED' },
      });
      if (count === 0) throw this.notOpen();
      await tx.challenge.updateMany({
        where: { matchRequestId: id, status: 'PENDING' },
        data: { status: 'REJECTED' },
      });
    });
    await this.tellChallengers(
      request,
      'REQUEST_CANCELLED',
      'Match request cancelled',
      `${request.team.name} cancelled the match request at ${request.ground}.`,
    );
    return { cancelled: true };
  }

  private async loadOwn(id: string, userId: string) {
    const request = await this.prisma.matchRequest.findUnique({
      where: { id },
      include: {
        team: { select: { name: true, captainId: true, status: true } },
        challenges: {
          where: { status: 'PENDING' },
          select: { challengingTeam: { select: { captainId: true } } },
        },
      },
    });
    if (!request) throw new NotFoundException('Match request not found');
    if (request.team.captainId !== userId) {
      throw new ForbiddenException('This is not your match request');
    }
    if (request.team.status === 'SUSPENDED') {
      throw new ForbiddenException('This team has been suspended');
    }
    if (request.status !== 'OPEN') throw this.notOpen();
    return request;
  }

  private notOpen() {
    return new ConflictException(
      'This request is closed. If a challenge was accepted, cancel the match instead.',
    );
  }

  private tellChallengers(
    request: { challenges: { challengingTeam: { captainId: string } }[] },
    type: 'REQUEST_CHANGED' | 'REQUEST_CANCELLED',
    title: string,
    body: string,
  ) {
    return this.notifications.notify(
      request.challenges.map((c) => ({
        userId: c.challengingTeam.captainId,
        type,
        title,
        body,
      })),
    );
  }

  async findAll(filters: FilterMatchRequestDto, userId: string) {
    const requests = await this.prisma.matchRequest.findMany({
      where: {
        status: 'OPEN',
        // requests from suspended teams are hidden from the public board, and my
        // own are in findMine(): I can't challenge myself
        team: { status: 'ACTIVE', captainId: { not: userId } },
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
      orderBy: { matchDateTime: 'asc' }, // the next match first
    });

    return requests.map(({ challenges, ...request }) => ({
      ...request,
      myChallengeStatus: challenges[0]?.status ?? null,
    }));
  }

  /** My own requests that are still waiting for an opponent. */
  async findMine(userId: string) {
    return this.prisma.matchRequest.findMany({
      where: {
        status: 'OPEN',
        team: { status: 'ACTIVE', captainId: userId },
        matchDateTime: { gt: new Date() },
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