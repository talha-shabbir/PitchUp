import { Injectable } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service';
import type { LeaderboardDto } from './dto/leaderboard.dto';
import {
  byRuns,
  byWickets,
  byWins,
  rankRows,
  startOfYear,
  type BatterTotals,
  type BowlerTotals,
  type TeamTotals,
} from './leaderboard';

type Player = { photo: string | null; city: string | null };
type BatterRow = BatterTotals & Player & { innings: number };
type BowlerRow = BowlerTotals & Player & { innings: number };
type TeamRow = TeamTotals & { city: string | null };

@Injectable()
export class LeaderboardService {
  constructor(private prisma: PrismaService) {}

  /** Without filters: everyone in the app, all time. */
  async get(userId: string, query: LeaderboardDto) {
    const city = query.city ?? null;
    const period = query.period ?? 'all';
    const about = { list: query.list, period, city };

    const since = period === 'year' ? startOfYear(new Date()) : null;
    if (query.list === 'batters') {
      return {
        ...about,
        ...rankRows(await this.batters(city, since), byRuns, (r) => r.runs, [
          userId,
        ]),
      };
    }
    if (query.list === 'bowlers') {
      return {
        ...about,
        ...rankRows(
          await this.bowlers(city, since),
          byWickets,
          (r) => r.wickets,
          [userId],
        ),
      };
    }
    const [teams, mine] = await Promise.all([
      this.teams(city, since),
      this.prisma.team.findMany({
        where: {
          OR: [{ captainId: userId }, { members: { some: { userId } } }],
        },
        select: { id: true },
      }),
    ]);
    return {
      ...about,
      ...rankRows(
        teams,
        byWins,
        (t) => t.won,
        mine.map((t) => t.id),
      ),
    };
  }

  // Written as SQL because the saved figures hold only a user id, with no
  // Prisma relation to join on. Guests have no user id, so the join leaves
  // them out. Every value is passed as a parameter, never pasted into the text.

  private batters(city: string | null, since: Date | null) {
    return this.prisma.$queryRaw<BatterRow[]>`
      SELECT u.id, u.name, u.photo, u.city,
             SUM(f.runs)::int AS runs,
             SUM(f.balls)::int AS balls,
             COUNT(*)::int AS innings
      FROM "BattingFigure" f
      JOIN "Innings" i ON i.id = f."inningsId"
      JOIN "Match" m ON m.id = i."matchId"
      JOIN "User" u ON u.id = f."userId"
      WHERE ${finished(since)} AND u.status = 'ACTIVE' ${inCity('u', city)}
      GROUP BY u.id
      HAVING SUM(f.runs) > 0`;
  }

  private bowlers(city: string | null, since: Date | null) {
    return this.prisma.$queryRaw<BowlerRow[]>`
      SELECT u.id, u.name, u.photo, u.city,
             SUM(f.wickets)::int AS wickets,
             SUM(f.runs)::int AS runs,
             SUM(f.balls)::int AS balls,
             COUNT(*)::int AS innings
      FROM "BowlingFigure" f
      JOIN "Innings" i ON i.id = f."inningsId"
      JOIN "Match" m ON m.id = i."matchId"
      JOIN "User" u ON u.id = f."userId"
      WHERE ${finished(since)} AND u.status = 'ACTIVE' ${inCity('u', city)}
      GROUP BY u.id
      HAVING SUM(f.wickets) > 0`;
  }

  /** Results typed in by captains count here: they finish the match too. */
  private teams(city: string | null, since: Date | null) {
    return this.prisma.$queryRaw<TeamRow[]>`
      SELECT t.id, t.name, t.city,
             COUNT(*)::int AS played,
             (COUNT(*) FILTER (WHERE m."winnerTeamId" = t.id))::int AS won
      FROM "Match" m
      JOIN "MatchRequest" r ON r.id = m."matchRequestId"
      JOIN "Challenge" c ON c.id = m."challengeId"
      JOIN "Team" t ON t.id IN (r."teamId", c."challengingTeamId")
      WHERE ${finished(since)} AND t.status = 'ACTIVE' ${inCity('t', city)}
      GROUP BY t.id
      HAVING COUNT(*) FILTER (WHERE m."winnerTeamId" = t.id) > 0`;
  }
}

/** Finished matches, optionally only those played since a date. */
const finished = (since: Date | null) =>
  since
    ? Prisma.sql`m.status = 'COMPLETED' AND m."matchDateTime" >= ${since.toISOString()}::timestamp`
    : Prisma.sql`m.status = 'COMPLETED'`;

const inCity = (table: 'u' | 't', city: string | null) =>
  city === null
    ? Prisma.empty
    : Prisma.sql`AND ${Prisma.raw(table)}.city = ${city}`;
