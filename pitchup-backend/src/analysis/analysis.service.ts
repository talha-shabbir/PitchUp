import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AiUnavailable, GeminiService } from './gemini.service';
import {
  MATCHES_NEEDED,
  playerFacts,
  type FactSet,
  type PlayerInnings,
} from './facts.engine';
import {
  checkAnswer,
  playerRequest,
  teamRequest,
  type AiRequest,
  type Report,
} from './report';
import { teamFacts, type TeamMatch } from './team-facts.engine';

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

/** Whose report it is. */
type Owner = { userId: string } | { teamId: string };

@Injectable()
export class AnalysisService {
  constructor(
    private prisma: PrismaService,
    private ai: GeminiService,
  ) {}

  /** The player's facts and their latest report. */
  async get(userId: string) {
    return this.show({ userId }, playerFacts(await this.innings(userId)));
  }

  async create(userId: string) {
    const owner = { userId };
    const data = playerFacts(await this.innings(userId));
    await this.renew(owner, data, async () => {
      const user = await this.prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { role: true },
      });
      return playerRequest(data, user.role);
    });
    return this.show(owner, data);
  }

  /** The team's facts and latest report, for everyone in the squad. */
  async getTeam(teamId: string, userId: string) {
    const isCaptain = await this.assertInTeam(teamId, userId);
    const data = teamFacts(await this.teamMatches(teamId));
    return { ...(await this.show({ teamId }, data)), canCreate: isCaptain };
  }

  /** Only the captain, so the players can't use up the team's reports. */
  async createTeam(teamId: string, userId: string) {
    if (!(await this.assertInTeam(teamId, userId))) {
      throw new ForbiddenException('Only the captain can make a team report');
    }
    const owner = { teamId };
    const data = teamFacts(await this.teamMatches(teamId));
    await this.renew(owner, data, () => Promise.resolve(teamRequest(data)));
    return { ...(await this.show(owner, data)), canCreate: true };
  }

  /** Refuses people outside the squad. True = this is the captain. */
  private async assertInTeam(teamId: string, userId: string) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: {
        captainId: true,
        members: { where: { userId }, select: { id: true } },
      },
    });
    if (!team) throw new NotFoundException('Team not found');
    const isCaptain = team.captainId === userId;
    if (!isCaptain && team.members.length === 0) {
      throw new ForbiddenException('Only the team can see its analysis');
    }
    return isCaptain;
  }

  /** Never asks the AI. */
  private async show(owner: Owner, data: FactSet) {
    const [latest, today] = await Promise.all([
      this.prisma.analysis.findFirst({
        where: { ...owner, report: { not: Prisma.AnyNull } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.analysis.count({ where: this.lastDay(owner) }),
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
        // false once the match data has changed
        upToDate: latest.dataHash === this.hash(data),
      },
    };
  }

  /** Asks the AI for a new report, unless the saved one is still up to date. */
  private async renew(
    owner: Owner,
    data: FactSet,
    request: () => Promise<AiRequest>,
  ) {
    if (data.matches < MATCHES_NEEDED) {
      throw new BadRequestException(
        `You need ${MATCHES_NEEDED} matches scored ball by ball first`,
      );
    }
    if (!this.ai.available) {
      throw new ServiceUnavailableException('AI reports are not available yet');
    }
    const id = await this.reserve(owner, this.hash(data));
    if (id) await this.write(id, data, request);
  }

  /**
   * Books one of today's reports before the AI is asked, so tapping twice
   * doesn't use two. Null = the saved report is still up to date.
   */
  private reserve(owner: Owner, dataHash: string) {
    return this.prisma.$transaction(async (tx) => {
      // one request per player or team at a time gets past this line
      await ('userId' in owner
        ? tx.$queryRaw`SELECT id FROM "User" WHERE id = ${owner.userId} FOR UPDATE`
        : tx.$queryRaw`SELECT id FROM "Team" WHERE id = ${owner.teamId} FOR UPDATE`);

      const ready = await tx.analysis.findFirst({
        where: { ...owner, report: { not: Prisma.AnyNull } },
        orderBy: { createdAt: 'desc' },
        select: { dataHash: true },
      });
      if (ready?.dataHash === dataHash) return null;

      const writing = await tx.analysis.count({
        where: {
          ...owner,
          failed: false,
          report: { equals: Prisma.AnyNull },
          createdAt: { gt: new Date(Date.now() - WRITING_MS) },
        },
      });
      if (writing > 0) {
        throw new ConflictException('Your report is already being written');
      }

      const today = await tx.analysis.count({
        where: this.lastDay(owner),
      });
      if (today >= REPORTS_PER_DAY) {
        throw new HttpException(
          `You can make ${REPORTS_PER_DAY} reports a day. Please try again tomorrow.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      const row = await tx.analysis.create({
        data: { ...owner, dataHash, model: this.ai.model },
        select: { id: true },
      });
      return row.id;
    });
  }

  private async write(
    id: string,
    data: FactSet,
    request: () => Promise<AiRequest>,
  ) {
    try {
      const { answer, model } = await this.ai.write(await request());
      const report = answer && checkAnswer(answer, data);
      // an unusable answer used up a request, so it still counts for today
      await this.prisma.analysis.update({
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
      await this.prisma.analysis.deleteMany({ where: { id } });
      if (err instanceof AiUnavailable) {
        throw new ServiceUnavailableException(
          'The AI coach is not available right now. Please try again later.',
        );
      }
      throw err;
    }
  }

  private lastDay(owner: Owner) {
    return { ...owner, createdAt: { gt: new Date(Date.now() - DAY_MS) } };
  }

  private hash(data: FactSet) {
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

  /** The team's latest finished matches that were scored, oldest first. */
  private async teamMatches(teamId: string): Promise<TeamMatch[]> {
    const matches = await this.prisma.match.findMany({
      where: {
        status: 'COMPLETED',
        // results typed in by a captain have no balls to learn from
        innings: { some: { balls: { some: {} } } },
        OR: [
          { matchRequest: { teamId } },
          { challenge: { challengingTeamId: teamId } },
        ],
      },
      orderBy: [{ matchDateTime: 'desc' }, { id: 'desc' }],
      take: MAX_MATCHES,
      select: {
        oversPerInnings: true,
        winnerTeamId: true,
        innings: {
          orderBy: { number: 'asc' },
          select: {
            battingTeamId: true,
            balls: { orderBy: { sequence: 'asc' } },
          },
        },
      },
    });
    return matches.reverse().map((m) => {
      const ours = (i: { battingTeamId: string }) => i.battingTeamId === teamId;
      return {
        oversPerInnings: m.oversPerInnings,
        battedFirst: ours(m.innings[0]),
        result: !m.winnerTeamId
          ? 'TIED'
          : m.winnerTeamId === teamId
            ? 'WON'
            : 'LOST',
        batted: m.innings.filter(ours).flatMap((i) => i.balls),
        bowled: m.innings.filter((i) => !ours(i)).flatMap((i) => i.balls),
      };
    });
  }
}
