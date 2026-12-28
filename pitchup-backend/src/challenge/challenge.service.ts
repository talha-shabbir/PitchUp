import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { requirePhone } from '../phone/phone';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class ChallengeService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationService,
  ) {}

  async create(
    matchRequestId: string,
    challengingTeamId: string,
    userId: string,
  ) {
    // 1. does the match request exist?
    const matchRequest = await this.prisma.matchRequest.findUnique({
      where: { id: matchRequestId },
      include: { team: { select: { status: true, captainId: true } } },
    });
    if (!matchRequest) {
      throw new NotFoundException('Match request not found');
    }

    // 1b. is it still open?
    if (matchRequest.status !== 'OPEN') {
      throw new ForbiddenException('This match request is no longer open');
    }

    // 1c. has its date passed?
    if (matchRequest.matchDateTime <= new Date()) {
      throw new ForbiddenException('This match date has passed');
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
      throw new ForbiddenException(
        'You cannot challenge your own match request',
      );
    }

    // 5. suspended teams can neither challenge nor be challenged
    if (challengingTeam.status === 'SUSPENDED') {
      throw new ForbiddenException('Your team has been suspended');
    }
    if (matchRequest.team.status === 'SUSPENDED') {
      throw new ForbiddenException('This match request is no longer available');
    }

    // 6. the host must be able to reach the challenger
    await requirePhone(this.prisma, userId);

    const challenge = await this.prisma.$transaction(async (tx) => {
      // locks the request, so two quick taps are handled one after the other
      const [request] = await tx.$queryRaw<{ status: string }[]>`
        SELECT status FROM "MatchRequest" WHERE id = ${matchRequestId} FOR UPDATE`;
      if (request?.status !== 'OPEN') {
        throw new ForbiddenException('This match request is no longer open');
      }

      // 7. one challenge per team per match request — no spamming the host
      const existing = await tx.challenge.findFirst({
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
      return tx.challenge.create({
        data: { matchRequestId, challengingTeamId },
      });
    });

    // tell the host captain someone wants to play them
    await this.notifications.notify({
      userId: matchRequest.team.captainId,
      type: 'CHALLENGE_RECEIVED',
      title: 'New challenge',
      body: `${challengingTeam.name} challenged you for your match at ${matchRequest.ground}.`,
    });

    return challenge;
  }

  async accept(challengeId: string, userId: string) {
    // 1. find the challenge, including its match request and that request's team
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      include: {
        matchRequest: { include: { team: true } },
        challengingTeam: { select: { status: true, captainId: true } },
      },
    });
    if (!challenge) {
      throw new NotFoundException('Challenge not found');
    }

    // 2. is the logged-in user captain of the team that OWNS the match request?
    if (challenge.matchRequest.team.captainId !== userId) {
      throw new ForbiddenException(
        'You are not authorized to accept this challenge',
      );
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

    // 4b. a match cannot be created in the past
    if (challenge.matchRequest.matchDateTime <= new Date()) {
      throw new ForbiddenException('This match date has passed');
    }

    // 4c. the challenger must be able to reach the host
    await requirePhone(this.prisma, userId);

    // the other pending challengers are declined below; remember who they are
    const declined = await this.prisma.challenge.findMany({
      where: {
        matchRequestId: challenge.matchRequestId,
        id: { not: challengeId },
        status: 'PENDING',
      },
      select: { challengingTeam: { select: { captainId: true } } },
    });

    // 5. all checks passed — cascade in one transaction. The updates only touch
    // rows that are still waiting, so a second tap can't make a second match.
    const match = await this.prisma.$transaction(async (tx) => {
      const request = await tx.matchRequest.updateMany({
        where: { id: challenge.matchRequestId, status: 'OPEN' },
        data: { status: 'CLOSED' },
      });
      if (request.count === 0) {
        throw new ConflictException('This match request is no longer open');
      }
      const accepted = await tx.challenge.updateMany({
        where: { id: challengeId, status: 'PENDING' },
        data: { status: 'ACCEPTED' },
      });
      // taken back in the meantime: throwing undoes the update above
      if (accepted.count === 0) {
        throw new ConflictException('This challenge was taken back');
      }
      await tx.challenge.updateMany({
        where: {
          matchRequestId: challenge.matchRequestId,
          id: { not: challengeId },
          status: 'PENDING',
        },
        data: { status: 'REJECTED' },
      });
      return tx.match.create({
        data: {
          matchRequestId: challenge.matchRequestId,
          challengeId: challenge.id,
          ground: challenge.matchRequest.ground,
          matchDateTime: challenge.matchRequest.matchDateTime,
          format: challenge.matchRequest.preferredFormat,
          // the challenging captain still has to confirm (accepted by both sides)
          status: 'PENDING',
        },
      });
    });

    const host = challenge.matchRequest.team.name;
    const ground = challenge.matchRequest.ground;
    await this.notifications.notify([
      {
        userId: challenge.challengingTeam.captainId,
        type: 'CHALLENGE_ACCEPTED',
        title: 'Challenge accepted',
        body: `${host} accepted your challenge at ${ground}. Confirm the match to lock it in.`,
        matchId: match.id,
      },
      ...declined.map((d) => ({
        userId: d.challengingTeam.captainId,
        type: 'CHALLENGE_REJECTED' as const,
        title: 'Challenge declined',
        body: `${host} picked another opponent for the match at ${ground}.`,
      })),
    ]);

    return match;
  }

  async reject(challengeId: string, userId: string) {
    const challenge = await this.prisma.challenge.findUnique({
      where: { id: challengeId },
      include: {
        matchRequest: { include: { team: true } },
        challengingTeam: { select: { captainId: true } },
      },
    });
    if (!challenge) {
      throw new NotFoundException('Challenge not found');
    }
    if (challenge.matchRequest.team.captainId !== userId) {
      throw new ForbiddenException(
        'You are not authorized to reject this challenge',
      );
    }
    if (challenge.status !== 'PENDING') {
      throw new ForbiddenException('This challenge has already been resolved');
    }

    const { count } = await this.prisma.challenge.updateMany({
      where: { id: challengeId, status: 'PENDING' },
      data: { status: 'REJECTED' },
    });
    if (count === 0) {
      throw new ConflictException('This challenge has already been resolved');
    }

    await this.notifications.notify({
      userId: challenge.challengingTeam.captainId,
      type: 'CHALLENGE_REJECTED',
      title: 'Challenge declined',
      body: `${challenge.matchRequest.team.name} declined your challenge for the match at ${challenge.matchRequest.ground}.`,
    });

    return { rejected: true };
  }

  async findIncoming(userId: string) {
    return this.prisma.challenge.findMany({
      where: {
        status: 'PENDING',
        matchRequest: {
          team: { captainId: userId },
          matchDateTime: { gt: new Date() }, // expired ones can't be accepted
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

  /** Challenges the user's team sent for matches still ahead. An accepted one
   *  has become a match, so it is listed there instead. */
  findSent(userId: string) {
    return this.prisma.challenge.findMany({
      where: {
        status: { in: ['PENDING', 'REJECTED'] },
        challengingTeam: { captainId: userId },
        matchRequest: { matchDateTime: { gt: new Date() } },
      },
      include: {
        matchRequest: {
          include: {
            team: {
              select: {
                id: true,
                name: true,
                city: true,
                captain: { select: { name: true } },
              },
            },
          },
        },
      },
      orderBy: { matchRequest: { matchDateTime: 'asc' } },
    });
  }

  /** Takes back a challenge nobody has answered yet. */
  async withdraw(challengeId: string, userId: string) {
    const { count } = await this.prisma.challenge.deleteMany({
      where: {
        id: challengeId,
        status: 'PENDING',
        challengingTeam: { captainId: userId },
      },
    });
    if (count === 0) {
      throw new ConflictException('This challenge has already been answered');
    }
    return { withdrawn: true };
  }
}
