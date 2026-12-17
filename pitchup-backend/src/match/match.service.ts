import { Injectable, BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { MatchStatus } from '../../generated/prisma/enums';


const ALLOWED_TRANSITIONS: Record<MatchStatus, MatchStatus[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    // a match goes IN_PROGRESS -> COMPLETED through live scoring (/scoring)
    CONFIRMED: ['CANCELLED'],
    // a match in progress can still be abandoned
    IN_PROGRESS: ['CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
};


@Injectable()
export class MatchService {
    constructor(
      private prisma: PrismaService,
      private notifications: NotificationService,
    ) { }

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
                            include: { captain: { select: { name: true, email: true, phone: true } } },
                        },
                    },
                },
                challenge: {
                    include: {
                        challengingTeam: {
                            include: { captain: { select: { name: true, email: true, phone: true } } },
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
        matchRequest: { include: { team: { select: { captainId: true, status: true, name: true } } } },
        challenge: { include: { challengingTeam: { select: { captainId: true, status: true, name: true } } } },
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

    // The host already agreed by accepting the challenge, so only the
    // challenging captain can confirm a pending match.
    if (match.status === 'PENDING' && newStatus === 'CONFIRMED' && !isChallengerCaptain) {
      throw new ForbiddenException(
        'Waiting for the challenging captain to confirm this match',
      );
    }

    const updated = await this.prisma.match.update({
      where: { id },
      data: { status: newStatus },
    });

    // tell the OTHER captain (the one who didn't press the button)
    if (newStatus === 'CONFIRMED' || newStatus === 'CANCELLED') {
      const host = match.matchRequest.team;
      const away = match.challenge.challengingTeam;
      const [actor, other] = isHostCaptain ? [host, away] : [away, host];
      const confirmed = newStatus === 'CONFIRMED';
      await this.notifications.notify({
        userId: other.captainId,
        type: confirmed ? 'MATCH_CONFIRMED' : 'MATCH_CANCELLED',
        title: confirmed ? 'Match confirmed' : 'Match cancelled',
        body: `${actor.name} ${confirmed ? 'confirmed' : 'cancelled'} the match at ${match.ground}.`,
        matchId: match.id,
      });
    }

    return updated;
  }

  // Every match the user is part of: as captain, or as a squad member of either team.
  async findHistory(userId: string) {
    const inTeam = {
      OR: [{ captainId: userId }, { members: { some: { userId } } }],
    };

    const matches = await this.prisma.match.findMany({
      where: {
        OR: [
          { matchRequest: { team: inTeam } },
          { challenge: { challengingTeam: inTeam } },
        ],
      },
      include: {
        matchRequest: {
          include: {
            team: {
              select: {
                id: true,
                name: true,
                captainId: true,
                members: { where: { userId }, select: { id: true } },
              },
            },
          },
        },
        challenge: {
          include: {
            challengingTeam: {
              select: {
                id: true,
                name: true,
                captainId: true,
                members: { where: { userId }, select: { id: true } },
              },
            },
          },
        },
      },
      orderBy: { matchDateTime: 'desc' },
    });

    return matches.map((m) => {
      const host = m.matchRequest.team;
      const challenger = m.challenge.challengingTeam;
      const playedForHost = host.captainId === userId || host.members.length > 0;
      const myTeam = playedForHost ? host : challenger;
      const opponent = playedForHost ? challenger : host;
      return {
        id: m.id,
        matchDateTime: m.matchDateTime,
        ground: m.ground,
        format: m.format,
        status: m.status,
        myTeam: { id: myTeam.id, name: myTeam.name },
        opponent: { id: opponent.id, name: opponent.name },
      };
    });
  }
}
