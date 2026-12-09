import { Injectable, NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ChallengeService {
  constructor(private prisma: PrismaService) { }

  async create(matchRequestId: string, challengingTeamId: string, userId: string) {
    // 1. does the match request exist?
    const matchRequest = await this.prisma.matchRequest.findUnique({
      where: { id: matchRequestId },
      include: { team: { select: { status: true } } },
    });
    if (!matchRequest) {
      throw new NotFoundException('Match request not found');
    }

    // 1b. is it still open?
    if (matchRequest.status !== 'OPEN') {
      throw new ForbiddenException('This match request is no longer open');
    }

    // 2. does the challenging team exist?
    const challengingTeam = await this.prisma.team.findUnique({
      where: { id: challengingTeamId },
    });
    if (!challengingTeam) {
      throw new NotFoundException('Challenging team not found');
    }

    // 3. is the logged-in user actually captain of this team?
    if (challengingTeam.captainId !== userId) {
      throw new ForbiddenException('You are not the captain of this team');
    }

    // 4. is the team challenging its own match request?
    if (matchRequest.teamId === challengingTeamId) {
      throw new ForbiddenException('You cannot challenge your own match request');
    }

    // 5. suspended teams can neither challenge nor be challenged
    if (challengingTeam.status === 'SUSPENDED') {
      throw new ForbiddenException('Your team has been suspended');
    }
    if (matchRequest.team.status === 'SUSPENDED') {
      throw new ForbiddenException('This match request is no longer available');
    }

    // 6. one challenge per team per match request — no spamming the host
    const existing = await this.prisma.challenge.findFirst({
      where: { matchRequestId, challengingTeamId },
      select: { status: true },
    });
    if (existing) {
      throw new ConflictException(
        existing.status === 'REJECTED'
          ? 'This team already declined your challenge'
          : 'You have already challenged this team for this match',
      );
    }

    // all checks passed — create the challenge
    return this.prisma.challenge.create({
      data: {
        matchRequestId,
        challengingTeamId,
      },
    });
  }

  async accept(challengeId: string, userId: string) {
    // 1. find the challenge, including its match request and that request's team
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      include: {
        matchRequest: { include: { team: true } },
        challengingTeam: { select: { status: true } },
      },
    });
    if (!challenge) {
      throw new NotFoundException('Challenge not found');
    }

    // 2. is the logged-in user captain of the team that OWNS the match request?
    if (challenge.matchRequest.team.captainId !== userId) {
      throw new ForbiddenException('You are not authorized to accept this challenge');
    }

    // 2b. a match cannot be created when either team is suspended
    if (challenge.matchRequest.team.status === 'SUSPENDED') {
      throw new ForbiddenException('Your team has been suspended');
    }
    if (challenge.challengingTeam.status === 'SUSPENDED') {
      throw new ForbiddenException('The challenging team has been suspended');
    }

    // 3. is this challenge still actually pending?
    if (challenge.status !== 'PENDING') {
      throw new ForbiddenException('This challenge has already been resolved');
    }

    // 4. defensive check — match request should still be open
    if (challenge.matchRequest.status !== 'OPEN') {
      throw new ForbiddenException('This match request is no longer open');
    }

    // 5. all checks passed — cascade in one transaction
    const [, , , match] = await this.prisma.$transaction([
      this.prisma.challenge.update({
        where: { id: challengeId },
        data: { status: 'ACCEPTED' },
      }),
      this.prisma.matchRequest.update({
        where: { id: challenge.matchRequestId },
        data: { status: 'CLOSED' },
      }),
      this.prisma.challenge.updateMany({
        where: {
          matchRequestId: challenge.matchRequestId,
          id: { not: challengeId },
          status: 'PENDING',
        },
        data: { status: 'REJECTED' },
      }),
      this.prisma.match.create({
        data: {
          matchRequestId: challenge.matchRequestId,
          challengeId: challenge.id,
          ground: challenge.matchRequest.ground,
          matchDateTime: challenge.matchRequest.matchDateTime,
          format: challenge.matchRequest.preferredFormat,
          // the challenging captain still has to confirm (accepted by both sides)
          status: 'PENDING',
        },
      }),
    ]);

    return match;
  }

  async reject(challengeId: string, userId: string) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      include: { matchRequest: { include: { team: true } } },
    });
    if (!challenge) {
      throw new NotFoundException('Challenge not found');
    }
    if (challenge.matchRequest.team.captainId !== userId) {
      throw new ForbiddenException('You are not authorized to reject this challenge');
    }
    if (challenge.status !== 'PENDING') {
      throw new ForbiddenException('This challenge has already been resolved');
    }

    return this.prisma.challenge.update({
      where: { id: challengeId },
      data: { status: 'REJECTED' },
    });
  }

  async findIncoming(userId: string) {
    return this.prisma.challenge.findMany({
      where: {
        status: 'PENDING',
        matchRequest: {
          team: { captainId: userId },
        },
      },
      include: {
        matchRequest: true,
        challengingTeam: {
          include: { captain: { select: { name: true } } },
        },
      },
    });
  }

}
