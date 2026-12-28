import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client';
import { NotificationService } from '../notification/notification.service';
import { squadUserIds } from '../notification/squad-user-ids';
import { PrismaService } from '../prisma/prisma.service';
import { EnterResultDto } from './dto/enter-result.dto';
import {
  ACCEPT_AFTER_DAYS,
  acceptsAt,
  isOverdue,
  oversToBalls,
  resultError,
  resultText,
} from './match-result';

const CHECK_EVERY_MS = 10 * 60 * 1000;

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
  result: true,
};
type LoadedMatch = Prisma.MatchGetPayload<{ include: typeof matchInclude }>;

// Results for matches nobody scored: one captain enters it, the other confirms.
@Injectable()
export class MatchResultService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(MatchResultService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationService,
  ) {}

  // Checks at every start as well, so results that fell due while the server
  // was off are not missed.
  onModuleInit() {
    const check = () =>
      this.acceptUnanswered().catch((err) =>
        this.logger.error('Could not accept unanswered results', err as Error),
      );
    void check();
    this.timer = setInterval(() => void check(), CHECK_EVERY_MS);
    this.timer.unref(); // never keeps the process alive on its own
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async enter(matchId: string, userId: string, dto: EnterResultDto) {
    const match = await this.load(matchId);
    const { host, away, mine, other } = this.sides(match, userId);
    this.assertNotSuspended(mine, other);
    if (match.status !== 'CONFIRMED') {
      throw new BadRequestException(
        'A result can only be added to a confirmed match that was not scored',
      );
    }
    if (!isOverdue(match)) {
      throw new BadRequestException(
        'You can add the result once the match time has passed',
      );
    }
    const error = resultError(dto, host, away);
    if (error) throw new BadRequestException(error);

    const scoreOf = (teamId: string) => {
      const s = dto.scores?.find((x) => x.teamId === teamId);
      return s ? { ...s, balls: oversToBalls(s.overs) } : null;
    };
    const hostScore = scoreOf(host.id);
    const awayScore = scoreOf(away.id);
    try {
      await this.prisma.matchResult.create({
        data: {
          matchId,
          enteredByTeamId: mine.id,
          winnerTeamId: dto.winnerTeamId,
          margin: dto.margin,
          marginType: dto.marginType,
          hostRuns: hostScore?.runs,
          hostWickets: hostScore?.wickets,
          hostBalls: hostScore?.balls,
          awayRuns: awayScore?.runs,
          awayWickets: awayScore?.wickets,
          awayBalls: awayScore?.balls,
        },
      });
    } catch (err) {
      // one result per match: both captains may press save at the same moment
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'A result was already added. Open the match again to see it.',
        );
      }
      throw err;
    }

    const text = resultText(
      {
        winnerTeamId: dto.winnerTeamId,
        margin: dto.margin ?? null,
        marginType: dto.marginType ?? null,
      },
      host,
      away,
    );
    await this.notifications.notify({
      userId: other.captainId,
      type: 'RESULT_ENTERED',
      title: 'Confirm the result',
      body: `${mine.name} added a result: ${text}. Confirm it or say it's wrong within ${ACCEPT_AFTER_DAYS} days.`,
      matchId,
    });
    return { entered: true };
  }

  /** The other captain agrees: the match is finished. */
  async confirm(matchId: string, userId: string, resultId: string) {
    const match = await this.load(matchId);
    const { mine, other } = this.sides(match, userId);
    this.assertNotSuspended(mine);
    const result = this.waiting(match, resultId);
    if (result.enteredByTeamId === mine.id) {
      throw new ForbiddenException(
        `Waiting for ${other.name}'s captain to confirm this result`,
      );
    }
    if (!(await this.accept(match, userId))) throw this.changed();
    return { accepted: true };
  }

  /** "Wrong result" from the other captain, or taking back your own. */
  async remove(matchId: string, userId: string, resultId: string) {
    const match = await this.load(matchId);
    const { mine, other } = this.sides(match, userId);
    this.assertNotSuspended(mine);
    const result = this.waiting(match, resultId);

    const { count } = await this.prisma.matchResult.deleteMany({
      where: { id: resultId, acceptedAt: null },
    });
    if (count === 0) throw this.changed();

    if (result.enteredByTeamId !== mine.id) {
      await this.notifications.notify({
        userId: other.captainId,
        type: 'RESULT_REJECTED',
        title: 'Result not confirmed',
        body: `${mine.name} said your result is wrong. Agree on it with them, then add it again.`,
        matchId,
      });
    }
    return { removed: true };
  }

  /** Accept every result the other captain left unanswered for too long. */
  async acceptUnanswered() {
    const waiting = await this.prisma.match.findMany({
      where: { status: 'CONFIRMED', result: { acceptedAt: null } },
      include: matchInclude,
    });
    for (const match of waiting) {
      if (match.result && acceptsAt(match.result.createdAt) <= new Date()) {
        await this.accept(match);
      }
    }
  }

  // Finishes the match with its entered result. Both updates only touch rows
  // that are still waiting, so pressing twice, or a confirm at the same moment
  // as the timer, can't finish it twice. Returns false if someone was first.
  private async accept(match: LoadedMatch, confirmedBy?: string) {
    const result = match.result!;
    const host = match.matchRequest.team;
    const away = match.challenge.challengingTeam;
    const text = resultText(result, host, away);
    const now = new Date();

    const accepted = await this.prisma.$transaction(async (tx) => {
      const finished = await tx.match.updateMany({
        where: {
          id: match.id,
          status: 'CONFIRMED',
          result: { id: result.id, acceptedAt: null },
        },
        data: {
          status: 'COMPLETED',
          winnerTeamId: result.winnerTeamId,
          resultText: text,
          completedAt: now,
        },
      });
      if (finished.count === 0) return false;
      const marked = await tx.matchResult.updateMany({
        where: { id: result.id, acceptedAt: null },
        data: { acceptedAt: now },
      });
      // removed in between: throwing undoes the update above
      if (marked.count === 0) throw this.changed();
      return true;
    });
    if (!accepted) return false;

    await this.notifications.notify(
      squadUserIds([host, away], confirmedBy).map((userId) => ({
        userId,
        type: 'MATCH_COMPLETED' as const,
        title: 'Result confirmed',
        body: `${host.name} vs ${away.name}: ${text}.`,
        matchId: match.id,
      })),
    );
    return true;
  }

  private async load(matchId: string) {
    const match = await this.prisma.match.findUnique({
      where: { id: matchId },
      include: matchInclude,
    });
    if (!match) throw new NotFoundException('Match not found');
    return match;
  }

  /** The caller's team and the opponent. Only the two captains get past this. */
  private sides(match: LoadedMatch, userId: string) {
    const host = match.matchRequest.team;
    const away = match.challenge.challengingTeam;
    if (host.captainId === userId)
      return { host, away, mine: host, other: away };
    if (away.captainId === userId)
      return { host, away, mine: away, other: host };
    throw new ForbiddenException(
      'Only the captains of this match can add or confirm a result',
    );
  }

  private assertNotSuspended(...teams: { name: string; status: string }[]) {
    const suspended = teams.find((t) => t.status === 'SUSPENDED');
    if (suspended) {
      throw new ForbiddenException(`${suspended.name} has been suspended`);
    }
  }

  private waiting(match: LoadedMatch, resultId: string) {
    const { result } = match;
    if (
      match.status !== 'CONFIRMED' ||
      !result ||
      result.acceptedAt ||
      result.id !== resultId
    ) {
      throw this.changed();
    }
    return result;
  }

  private changed() {
    return new ConflictException(
      'This result has changed. Open the match again to see it.',
    );
  }
}
