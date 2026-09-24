import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ChallengeService {
    constructor(private prisma: PrismaService) {}

    async create(matchRequestId: string, challengingTeamId: string, userId: string) {
  // 1. does the match request exist?
  const matchRequest = await this.prisma.matchRequest.findUnique({
    where: { id: matchRequestId },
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

  // all checks passed — create the challenge
  return this.prisma.challenge.create({
    data: {
      matchRequestId,
      challengingTeamId,
    },
  });
}
}
