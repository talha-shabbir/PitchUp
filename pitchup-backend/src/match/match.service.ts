import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MatchStatus } from '../../generated/prisma/enums';


const ALLOWED_TRANSITIONS: Record<MatchStatus, MatchStatus[]> = {
    PENDING: [],
    CONFIRMED: ['IN_PROGRESS', 'CANCELLED'],
    IN_PROGRESS: ['COMPLETED'],
    COMPLETED: [],
    CANCELLED: [],
};


@Injectable()
export class MatchService {
    constructor(private prisma: PrismaService) { }

    async findMine(userId: string) {
        return this.prisma.match.findMany({
            where: {
                OR: [
                    // I'm the captain of the team that posted the match request
                    { matchRequest: { team: { captainId: userId } } },
                    // I'm the captain of the team that challenged and got accepted
                    { challenge: { challengingTeam: { captainId: userId } } },
                ],
            },
            include: {
                matchRequest: {
                    include: {
                        team: {
                            include: { captain: { select: { name: true, email: true } } },
                        },
                    },
                },
                challenge: {
                    include: {
                        challengingTeam: {
                            include: { captain: { select: { name: true, email: true } } },
                        },
                    },
                },
            },
            orderBy: { matchDateTime: 'asc' },
        });
    }

      async updateStatus(id: string, userId: string, newStatus: MatchStatus) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        matchRequest: { include: { team: { select: { captainId: true, status: true } } } },
        challenge: { include: { challengingTeam: { select: { captainId: true, status: true } } } },
      },
    });

    if (!match) throw new NotFoundException('Match not found');

    const isHostCaptain = match.matchRequest.team.captainId === userId;
    const isChallengerCaptain = match.challenge.challengingTeam.captainId === userId;
    if (!isHostCaptain && !isChallengerCaptain) {
      throw new ForbiddenException('You are not part of this match');
    }

    // Suspension rules:
    //  - a captain whose own team is suspended cannot change the match;
    //  - if only the OTHER team is suspended, the active team may still
    //    cancel (so it is not stuck with a dead match) but nothing else.
    const hostSuspended = match.matchRequest.team.status === 'SUSPENDED';
    const challengerSuspended =
      match.challenge.challengingTeam.status === 'SUSPENDED';
    const actingTeamSuspended =
      (isHostCaptain && hostSuspended) ||
      (isChallengerCaptain && challengerSuspended);
    if (actingTeamSuspended) {
      throw new ForbiddenException('Your team has been suspended');
    }
    if ((hostSuspended || challengerSuspended) && newStatus !== 'CANCELLED') {
      throw new ForbiddenException(
        'The other team has been suspended; you can only cancel this match',
      );
    }

    if (!ALLOWED_TRANSITIONS[match.status].includes(newStatus)) {
      throw new BadRequestException(
        `Cannot change status from ${match.status} to ${newStatus}`,
      );
    }

    return this.prisma.match.update({
      where: { id },
      data: { status: newStatus },
    });
  }
}