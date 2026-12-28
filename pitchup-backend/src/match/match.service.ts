import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationService } from '../notification/notification.service';
import { squadUserIds } from '../notification/squad-user-ids';
import { mySide } from './my-side';
import { isOverdue, presentResult } from './match-result';
import { MatchStatus } from '../../generated/prisma/enums';


const ALLOWED_TRANSITIONS: Record<MatchStatus, MatchStatus[]> = {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    // a match becomes COMPLETED through live scoring (/scoring), or when a
    // result entered by one captain is accepted (match-result.service.ts)
    CONFIRMED: ['CANCELLED'],
    // a match in progress can still be abandoned
    IN_PROGRESS: ['CANCELLED'],
    COMPLETED: [],
    CANCELLED: [],
};

// teams the user captains or plays in
const inTeam = (userId: string) => ({
  OR: [{ captainId: userId }, { members: { some: { userId } } }],
});

// the innings the user batted or bowled in: proof that they played
const myInnings = (userId: string) => ({
  where: {
    OR: [
      { battingFigures: { some: { userId } } },
      { bowlingFigures: { some: { userId } } },
    ],
  },
  select: { id: true },
});

// the user's place in the saved playing XI, and whether an XI was saved at all
const myPlace = (userId: string) => ({
  players: { where: { userId }, select: { teamId: true } },
  _count: { select: { players: true } },
});

// what updateStatus needs to know about each team
const statusTeamSelect = {
  id: true,
  captainId: true,
  status: true,
  name: true,
  members: { select: { userId: true } },
} as const;

@Injectable()
export class MatchService {
    constructor(
      private prisma: PrismaService,
      private notifications: NotificationService,
    ) { }

  // Every match of a team the user captains or plays in. Players get a
  // view-only version: myRole tells the app to hide the captain's buttons, and
  // the captains' contact details are left out of the response.
  async findMine(userId: string) {
    const team = {
      include: {
        captain: { select: { name: true, email: true, phone: true } },
        members: { where: { userId }, select: { createdAt: true } },
      },
    };
    const matches = await this.prisma.match.findMany({
      where: {
        OR: [
          { matchRequest: { team: inTeam(userId) } },
          { challenge: { challengingTeam: inTeam(userId) } },
        ],
      },
      include: {
        matchRequest: { include: { team } },
        challenge: { include: { challengingTeam: team } },
        innings: myInnings(userId),
        ...myPlace(userId),
        result: true,
      },
      orderBy: { matchDateTime: 'asc' },
    });

    return matches.flatMap(({ innings, players, _count, ...match }) => {
      const host = match.matchRequest.team;
      const away = match.challenge.challengingTeam;
      const myTeam = mySide(
        { ...match, innings, players, _count },
        [host, away],
        userId,
      );
      if (!myTeam) return []; // finished, and they didn't play in it
      const isCaptain = myTeam.captainId === userId;

      const present = ({ members: _members, ...t }: typeof host) => ({
        ...t,
        captain: isCaptain
          ? t.captain
          : { name: t.captain.name, email: null, phone: null },
      });

      return {
        ...match,
        // its time has passed, but nobody has scored it or agreed a result
        needsResult: isOverdue(match),
        result: presentResult(match, host, away),
        myTeamId: myTeam.id,
        myRole: isCaptain ? ('CAPTAIN' as const) : ('PLAYER' as const),
        matchRequest: { ...match.matchRequest, team: present(host) },
        challenge: { ...match.challenge, challengingTeam: present(away) },
      };
    });
  }

      async updateStatus(
    id: string,
    userId: string,
    newStatus: MatchStatus,
    reason?: string,
  ) {
    const match = await this.prisma.match.findUnique({
      where: { id },
      include: {
        matchRequest: { include: { team: { select: statusTeamSelect } } },
        challenge: { include: { challengingTeam: { select: statusTeamSelect } } },
        result: { select: { acceptedAt: true } },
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

    // otherwise a losing captain could cancel instead of answering
    if (match.status === 'CONFIRMED' && match.result) {
      throw new BadRequestException(
        'A result has been added. Confirm it or mark it as wrong first.',
      );
    }

    const cancelled = newStatus === 'CANCELLED';
    const actor = isHostCaptain
      ? match.matchRequest.team
      : match.challenge.challengingTeam;
    // only from the status we checked, so a double tap can't do it (and tell
    // both squads) twice
    const { count } = await this.prisma.match.updateMany({
      where: { id, status: match.status },
      data: {
        status: newStatus,
        ...(cancelled && {
          cancelReason: reason ?? null,
          cancelledByTeamId: actor.id,
        }),
      },
    });
    if (count === 0) {
      throw new ConflictException(
        'This match has just changed. Open it again to see it.',
      );
    }

    // tell everyone in both squads, except the captain who pressed the button
    if (newStatus === 'CONFIRMED' || newStatus === 'CANCELLED') {
      const host = match.matchRequest.team;
      const away = match.challenge.challengingTeam;
      const confirmed = newStatus === 'CONFIRMED';
      await this.notifications.notify(
        squadUserIds([host, away], userId).map((id) => ({
          userId: id,
          type: confirmed
            ? ('MATCH_CONFIRMED' as const)
            : ('MATCH_CANCELLED' as const),
          title: confirmed ? 'Match confirmed' : 'Match cancelled',
          body: `${actor.name} ${confirmed ? 'confirmed' : 'cancelled'} the match at ${match.ground}.${
            cancelled && reason ? ` Reason: ${reason}` : ''
          }`,
          matchId: match.id,
        })),
      );
    }

    return { status: newStatus };
  }

  // The user's matches for the profile page, newest first. Same rule as findMine().
  async findHistory(userId: string) {
    const matches = await this.prisma.match.findMany({
      where: {
        OR: [
          { matchRequest: { team: inTeam(userId) } },
          { challenge: { challengingTeam: inTeam(userId) } },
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
                members: { where: { userId }, select: { createdAt: true } },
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
                members: { where: { userId }, select: { createdAt: true } },
              },
            },
          },
        },
        innings: myInnings(userId),
        ...myPlace(userId),
      },
      orderBy: { matchDateTime: 'desc' },
    });

    return matches.flatMap((m) => {
      const host = m.matchRequest.team;
      const challenger = m.challenge.challengingTeam;
      const myTeam = mySide(m, [host, challenger], userId);
      if (!myTeam) return []; // finished, and they didn't play in it
      const opponent = myTeam === host ? challenger : host;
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
