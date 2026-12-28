import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { NotificationService } from '../notification/notification.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlayerPostDto } from './dto/create-player-post.dto';
import { isUpcoming, spotsLeft } from './player-post';

const teamSelect = {
  id: true,
  name: true,
  status: true,
  captainId: true,
  members: { select: { userId: true } },
};
const matchInclude = {
  matchRequest: { include: { team: { select: teamSelect } } },
  challenge: { include: { challengingTeam: { select: teamSelect } } },
};
const postInclude = {
  team: { select: teamSelect },
  match: { include: matchInclude },
  offers: true,
};
type LoadedMatch = Prisma.MatchGetPayload<{ include: typeof matchInclude }>;
type LoadedPost = Prisma.PlayerPostGetPayload<{ include: typeof postInclude }>;

// Captains who are short of players ask for some; other players offer to play.
@Injectable()
export class PlayerPostService {
  constructor(
    private prisma: PrismaService,
    private notifications: NotificationService,
  ) {}

  /** Asks for players for one match. Asking again changes or reopens the post. */
  async create(userId: string, dto: CreatePlayerPostDto) {
    const match = await this.prisma.match.findUnique({
      where: { id: dto.matchId },
      include: matchInclude,
    });
    if (!match) throw new NotFoundException('Match not found');
    const team = this.teams(match).find((t) => t.captainId === userId);
    if (!team) {
      throw new ForbiddenException(
        'Only the captains of this match can ask for players',
      );
    }
    if (team.status === 'SUSPENDED') {
      throw new ForbiddenException('Your team has been suspended');
    }
    if (!isUpcoming(match)) {
      throw new BadRequestException(
        'You can only ask for players before a match is played',
      );
    }

    const key = { teamId: team.id, matchId: match.id };
    // players already found keep their places
    const accepted = await this.prisma.playerOffer.count({
      where: { post: key, status: 'ACCEPTED' },
    });
    const data = {
      playersNeeded: dto.playersNeeded + accepted,
      role: dto.role ?? null,
      note: dto.note ?? null,
      status: 'OPEN' as const,
    };
    await this.prisma.playerPost.upsert({
      where: { teamId_matchId: key },
      create: { ...key, ...data },
      update: data,
    });
    return this.forMatch(userId, match.id);
  }

  /** The captain's own post for a match, with everyone who offered. Null if none. */
  async forMatch(userId: string, matchId: string) {
    const post = await this.prisma.playerPost.findFirst({
      where: { matchId, team: { captainId: userId } },
      include: {
        offers: {
          orderBy: { createdAt: 'asc' },
          include: {
            user: {
              select: {
                id: true,
                name: true,
                photo: true,
                role: true,
                skillLevel: true,
                phone: true,
              },
            },
          },
        },
      },
    });
    if (!post) return null;
    return {
      id: post.id,
      matchId,
      open: post.status === 'OPEN',
      spotsLeft: spotsLeft(post),
      role: post.role,
      note: post.note,
      offers: post.offers.map(({ id, status, user }) => ({
        id,
        status,
        player: user,
      })),
    };
  }

  async close(userId: string, postId: string) {
    const post = await this.load(postId);
    this.assertCaptain(post, userId);
    await this.prisma.playerPost.update({
      where: { id: postId },
      data: { status: 'CLOSED' },
    });
    return { closed: true };
  }

  /** Teams that need players, soonest match first, with my own offer if any. */
  async findOpen(userId: string) {
    const notMine = {
      captainId: { not: userId },
      members: { none: { userId } },
    };
    const posts = await this.prisma.playerPost.findMany({
      where: {
        match: {
          status: { in: ['PENDING', 'CONFIRMED'] },
          matchDateTime: { gt: new Date() },
          // someone playing for the opponents can't help this side
          matchRequest: { team: notMine },
          challenge: { challengingTeam: notMine },
        },
        team: { status: 'ACTIVE' },
        OR: [{ status: 'OPEN' }, { offers: { some: { userId } } }],
      },
      include: postInclude,
      orderBy: { match: { matchDateTime: 'asc' } },
    });

    return posts.flatMap((post) => {
      const mine = post.offers.find((o) => o.userId === userId);
      const left = spotsLeft(post);
      const open = post.status === 'OPEN' && left > 0;
      if (!open && !mine) return [];
      const { match } = post;
      const opponent = this.teams(match).find((t) => t.id !== post.teamId)!;
      return {
        id: post.id,
        matchId: post.matchId,
        team: { id: post.team.id, name: post.team.name },
        opponent: opponent.name,
        matchDateTime: match.matchDateTime,
        format: match.format,
        ground: match.ground,
        city: match.matchRequest.city,
        area: match.matchRequest.area,
        mapsLink: match.matchRequest.mapsLink,
        role: post.role,
        note: post.note,
        open,
        spotsLeft: left,
        myOffer: mine?.status ?? null,
      };
    });
  }

  async offer(userId: string, postId: string) {
    const post = await this.load(postId);
    const inMatch = this.teams(post.match).some(
      (t) =>
        t.captainId === userId || t.members.some((m) => m.userId === userId),
    );
    if (inMatch) {
      throw new ForbiddenException('You already play for a team in this match');
    }
    this.assertOpen(post);
    try {
      await this.prisma.playerOffer.create({ data: { postId, userId } });
    } catch (err) {
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException('You have already offered to play');
      }
      throw err;
    }
    const player = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { name: true },
    });
    await this.notifications.notify({
      userId: post.team.captainId,
      type: 'PLAYER_OFFER',
      title: 'A player wants to join',
      body: `${player.name} offered to play for ${post.team.name} at ${post.match.ground}.`,
      matchId: post.matchId,
    });
    return { offered: true };
  }

  /** Takes back an offer the captain has not answered yet. */
  async withdraw(userId: string, postId: string) {
    const { count } = await this.prisma.playerOffer.deleteMany({
      where: { postId, userId, status: 'PENDING' },
    });
    if (count === 0) {
      throw new BadRequestException('There is no waiting offer to take back');
    }
    return { withdrawn: true };
  }

  /** Yes or no to a player. Yes also adds them to the squad. */
  async answer(userId: string, offerId: string, accept: boolean) {
    const offer = await this.prisma.playerOffer.findUnique({
      where: { id: offerId },
      include: {
        post: { include: postInclude },
        user: { select: { id: true, name: true, role: true, status: true } },
      },
    });
    if (!offer) throw new NotFoundException('Offer not found');
    const { post, user } = offer;
    this.assertCaptain(post, userId);
    if (offer.status !== 'PENDING') {
      throw new ConflictException('This offer has already been answered');
    }
    if (accept) {
      this.assertOpen(post);
      if (user.status === 'SUSPENDED') {
        throw new ForbiddenException('This player has been suspended');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      // locks the post, so two quick taps can't give away the same place twice
      await tx.$queryRaw`SELECT id FROM "PlayerPost" WHERE id = ${post.id} FOR UPDATE`;
      if (accept) {
        const taken = await tx.playerOffer.count({
          where: { postId: post.id, status: 'ACCEPTED' },
        });
        if (taken >= post.playersNeeded) {
          throw new ConflictException('All places are already filled');
        }
      }
      const { count } = await tx.playerOffer.updateMany({
        where: { id: offerId, status: 'PENDING' },
        data: { status: accept ? 'ACCEPTED' : 'REJECTED' },
      });
      if (count === 0) {
        throw new ConflictException('This offer has already been answered');
      }
      if (!accept) return;
      // in the squad they can be picked in the XI and their stats are kept
      const key = { teamId: post.teamId, userId: user.id };
      await tx.teamMember.upsert({
        where: { teamId_userId: key },
        create: { ...key, name: user.name, role: user.role },
        update: {},
      });
    });

    await this.notifications.notify({
      userId: user.id,
      type: accept ? 'PLAYER_ACCEPTED' : 'PLAYER_DECLINED',
      title: accept ? "You're in the team" : 'Not needed this time',
      body: accept
        ? `${post.team.name} accepted you for the match at ${post.match.ground}. You are now in their squad.`
        : `${post.team.name} won't need you for the match at ${post.match.ground}.`,
      matchId: accept ? post.matchId : null,
    });
    return this.forMatch(userId, post.matchId);
  }

  private teams(match: LoadedMatch) {
    return [match.matchRequest.team, match.challenge.challengingTeam];
  }

  private async load(postId: string) {
    const post = await this.prisma.playerPost.findUnique({
      where: { id: postId },
      include: postInclude,
    });
    if (!post) throw new NotFoundException('Post not found');
    return post;
  }

  private assertCaptain(post: LoadedPost, userId: string) {
    if (post.team.captainId !== userId) {
      throw new ForbiddenException('Only the captain can do this');
    }
    if (post.team.status === 'SUSPENDED') {
      throw new ForbiddenException('Your team has been suspended');
    }
  }

  private assertOpen(post: LoadedPost) {
    if (
      post.status !== 'OPEN' ||
      post.team.status === 'SUSPENDED' ||
      !isUpcoming(post.match) ||
      spotsLeft(post) === 0
    ) {
      throw new BadRequestException('This team no longer needs players');
    }
  }
}
