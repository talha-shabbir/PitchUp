import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiUnavailable, GeminiService } from './gemini.service';
import {
  MATCHES_NEEDED,
  playerFacts,
  type PlayerFacts,
  type PlayerInnings,
} from './facts.engine';
import { checkAnswer, type Report } from './report';

/** Only the latest matches: they say most about how someone plays now. */
const MAX_MATCHES = 20;
const REPORTS_PER_DAY = 3;
const DAY_MS = 24 * 60 * 60 * 1000;
/** After this a report that is still "being written" was lost, e.g. in a restart. */
const WRITING_MS = 2 * 60 * 1000;

const SELECT_INNINGS = {
  id: true,
  match: {
    select: {
      id: true,
      matchDateTime: true,
      oversPerInnings: true,
    },
  },
};

@Injectable()
export class AnalysisService {
  constructor(
    private prisma: PrismaService,
    private ai: GeminiService,
  ) {}

  /** The player's facts and their latest report. Never asks the AI. */
  async get(userId: string) {
    const data = playerFacts(await this.innings(userId));
    const [latest, today] = await Promise.all([
      this.prisma.playerAnalysis.findFirst({
        where: { userId, report: { not: Prisma.AnyNull } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.playerAnalysis.count({ where: this.lastDay(userId) }),
    ]);
    return {
      matches: data.matches,
      matchesNeeded: Math.max(0, MATCHES_NEEDED - data.matches),
      facts: data.facts,
      trend: data.trend,
      aiAvailable: this.ai.available,
      reportsLeftToday: Math.max(0, REPORTS_PER_DAY - today),
      report: latest && {
        ...(latest.report as unknown as Report),
        createdAt: latest.createdAt,
        // false once the player's match data has changed
        upToDate: latest.dataHash === this.hash(data),
      },
    };
  }

  /** Asks the AI for a new report, unless the saved one is still up to date. */
  async create(userId: string) {
    const data = playerFacts(await this.innings(userId));
    if (data.matches < MATCHES_NEEDED) {
      throw new BadRequestException(
        `You need ${MATCHES_NEEDED} matches scored ball by ball first`,
      );
    }
    if (!this.ai.available) {
      throw new ServiceUnavailableException('AI reports are not available yet');
    }

    const id = await this.reserve(userId, this.hash(data));
    if (id) await this.write(id, userId, data);
    return this.get(userId);
  }

  /**
   * Books one of today's reports before the AI is asked, so tapping twice
   * doesn't use two. Null = the saved report is still up to date.
   */
  private reserve(userId: string, dataHash: string) {
    return this.prisma.$transaction(async (tx) => {
      // one request per player at a time gets past this line
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;

      const ready = await tx.playerAnalysis.findFirst({
        where: { userId, report: { not: Prisma.AnyNull } },
        orderBy: { createdAt: 'desc' },
        select: { dataHash: true },
      });
      if (ready?.dataHash === dataHash) return null;

      const writing = await tx.playerAnalysis.count({
        where: {
          userId,
          failed: false,
          report: { equals: Prisma.AnyNull },
          createdAt: { gt: new Date(Date.now() - WRITING_MS) },
        },
      });
      if (writing > 0) {
        throw new ConflictException('Your report is already being written');
      }

      const today = await tx.playerAnalysis.count({
        where: this.lastDay(userId),
      });
      if (today >= REPORTS_PER_DAY) {
        throw new HttpException(
          `You can make ${REPORTS_PER_DAY} reports a day. Please try again tomorrow.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const row = await tx.playerAnalysis.create({
        data: { userId, dataHash, model: this.ai.model },
        select: { id: true },
      });
      return row.id;
    });
  }

  private async write(id: string, userId: string, data: PlayerFacts) {
    try {
      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { role: true },
      });
      const { answer, model } = await this.ai.write(data, user.role);
      const report = answer && checkAnswer(answer, data);
      // an unusable answer used up a request, so it still counts for today
      await this.prisma.playerAnalysis.update({
        where: { id },
        data: report
          ? { model, report: report as unknown as Prisma.InputJsonValue }
          : { model, failed: true },
      });
      if (!report) {
        throw new BadGatewayException(
          'The report did not come out right. Please try again.',
        );
      }
    } catch (err) {
      if (err instanceof HttpException) throw err;
      // nothing was written, so it doesn't count for today
      await this.prisma.playerAnalysis.deleteMany({ where: { id } });
      if (err instanceof AiUnavailable) {
        throw new ServiceUnavailableException(
          'The AI coach is not available right now. Please try again later.',
        );
      }
      throw err;
    }
  }

  private lastDay(userId: string) {
    return { userId, createdAt: { gt: new Date(Date.now() - DAY_MS) } };
  }

  private hash(data: PlayerFacts) {
    return createHash('sha256').update(JSON.stringify(data)).digest('hex');
  }

  /** The player's innings in their latest finished matches, oldest first. */
  private async innings(userId: string): Promise<PlayerInnings[]> {
    const where = {
      userId,
      innings: { match: { status: 'COMPLETED' as const } },
    };
    const [batted, bowled] = await Promise.all([
      this.prisma.battingFigure.findMany({
        where,
        select: {
          memberId: true,
          isOut: true,
          innings: { select: SELECT_INNINGS },
        },
      }),
      this.prisma.bowlingFigure.findMany({
        where,
        select: { memberId: true, innings: { select: SELECT_INNINGS } },
      }),
    ]);

    const rows = [
      ...batted.map((r) => ({ ...r, did: 'batted' as const })),
      ...bowled.map((r) => ({ ...r, did: 'bowled' as const, isOut: false })),
    ].sort(
      (a, b) =>
        a.innings.match.matchDateTime.getTime() -
          b.innings.match.matchDateTime.getTime() ||
        a.innings.match.id.localeCompare(b.innings.match.id) ||
        a.did.localeCompare(b.did),
    );
    const latest = new Set(
      [...new Set(rows.map((r) => r.innings.match.id))].slice(-MAX_MATCHES),
    );
    const mine = rows.filter((r) => latest.has(r.innings.match.id));
    if (mine.length === 0) return [];

    const balls = await this.prisma.ball.findMany({
      where: {
        OR: mine.map((r) =>
          r.did === 'bowled'
            ? { inningsId: r.innings.id, bowlerId: r.memberId }
            : {
                inningsId: r.innings.id,
                OR: [{ batsmanId: r.memberId }, { dismissedId: r.memberId }],
              },
        ),
      },
      orderBy: { sequence: 'asc' },
    });

    return mine.map((r) => ({
      matchId: r.innings.match.id,
      oversPerInnings: r.innings.match.oversPerInnings,
      did: r.did,
      memberId: r.memberId,
      isOut: r.isOut,
      // a player bats and bowls in different innings, so these never mix
      balls: balls.filter((b) => b.inningsId === r.innings.id),
    }));
  }
}
