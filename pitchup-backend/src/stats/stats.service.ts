import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { enteredTotals } from '../match/match-result';
import {
  battingSummary,
  bowlingSummary,
  matchesPlayed,
  teamRecord,
  type BatInput,
  type BowlInput,
} from './stats.engine';

/** Only finished matches count; an innings reopened by undo is never counted. */
const COMPLETED = { match: { status: 'COMPLETED' as const } };

/** The two sides of a match, as stored: host (match request) and challenger. */
const MATCH_SIDES = {
  id: true,
  matchDateTime: true,
  matchRequest: { select: { team: { select: { id: true, name: true } } } },
  challenge: {
    select: { challengingTeam: { select: { id: true, name: true } } },
  },
};

type MatchSides = {
  matchRequest: { team: { id: string; name: string } };
  challenge: { challengingTeam: { id: string; name: string } };
};

const otherTeam = (m: MatchSides, teamId: string) =>
  m.matchRequest.team.id === teamId
    ? m.challenge.challengingTeam
    : m.matchRequest.team;

@Injectable()
export class StatsService {
  constructor(private prisma: PrismaService) {}

  /** Career stats for a registered player, built from every completed innings. */
  async player(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        role: true,
        city: true,
        skillLevel: true,
        photo: true,
      },
    });
    if (!user) throw new NotFoundException('Player not found');

    const inningsSelect = {
      select: {
        matchId: true,
        battingTeamId: true,
        bowlingTeamId: true,
        match: { select: MATCH_SIDES },
      },
    };
    const joined = {
      members: { where: { userId }, select: { createdAt: true } },
    };
    const [batRows, bowlRows, xiRows, unscored] = await Promise.all([
      this.prisma.battingFigure.findMany({
        where: { userId, innings: COMPLETED },
        include: { innings: inningsSelect },
      }),
      this.prisma.bowlingFigure.findMany({
        where: { userId, innings: COMPLETED },
        include: { innings: inningsSelect },
      }),
      this.prisma.matchPlayer.findMany({
        where: { userId, ...COMPLETED },
        select: { matchId: true },
      }),
      // results typed in by the captains: no XI was saved, so everyone in the
      // squad on match day played (the same rule as my-side.ts)
      this.prisma.match.findMany({
        where: {
          status: 'COMPLETED',
          result: { acceptedAt: { not: null } },
          OR: [
            { matchRequest: { team: { members: { some: { userId } } } } },
            {
              challenge: { challengingTeam: { members: { some: { userId } } } },
            },
          ],
        },
        select: {
          id: true,
          matchDateTime: true,
          matchRequest: { select: { team: { select: joined } } },
          challenge: { select: { challengingTeam: { select: joined } } },
        },
      }),
    ]);

    const bat: BatInput[] = batRows.map((r) => ({
      ...r,
      matchId: r.innings.matchId,
    }));
    const bowl: BowlInput[] = bowlRows.map((r) => ({
      ...r,
      matchId: r.innings.matchId,
    }));

    const squadMatches = unscored
      .filter((m) =>
        [
          ...m.matchRequest.team.members,
          ...m.challenge.challengingTeam.members,
        ].some((me) => me.createdAt <= m.matchDateTime),
      )
      .map((m) => ({ matchId: m.id }));

    // one entry per match: what the player did with bat and ball
    type FormEntry = {
      matchId: string;
      date: Date;
      team: string;
      opponent: string;
      batting: { runs: number; balls: number; isOut: boolean } | null;
      bowling: { wickets: number; runs: number; balls: number } | null;
    };
    const form = new Map<string, FormEntry>();
    const entry = (
      inn: (typeof batRows)[number]['innings'],
      myTeamId: string,
    ): FormEntry => {
      let e = form.get(inn.matchId);
      if (!e) {
        const m = inn.match;
        const mine =
          m.matchRequest.team.id === myTeamId
            ? m.matchRequest.team
            : m.challenge.challengingTeam;
        e = {
          matchId: inn.matchId,
          date: m.matchDateTime,
          team: mine.name,
          opponent: otherTeam(m, myTeamId).name,
          batting: null,
          bowling: null,
        };
        form.set(inn.matchId, e);
      }
      return e;
    };
    for (const r of batRows) {
      entry(r.innings, r.innings.battingTeamId).batting = {
        runs: r.runs,
        balls: r.balls,
        isOut: r.isOut,
      };
    }
    for (const r of bowlRows) {
      entry(r.innings, r.innings.bowlingTeamId).bowling = {
        wickets: r.wickets,
        runs: r.runs,
        balls: r.balls,
      };
    }

    return {
      player: user,
      matches: matchesPlayed(bat, bowl, [...xiRows, ...squadMatches]),
      batting: battingSummary(bat),
      bowling: bowlingSummary(bowl),
      recentForm: [...form.values()]
        .sort((a, b) => b.date.getTime() - a.date.getTime())
        .slice(0, 5),
    };
  }

  /** Team record plus its leading run scorers and wicket takers. */
  async team(teamId: string) {
    const team = await this.prisma.team.findUnique({
      where: { id: teamId },
      select: { id: true, name: true },
    });
    if (!team) throw new NotFoundException('Team not found');

    const matches = await this.prisma.match.findMany({
      where: {
        status: 'COMPLETED',
        OR: [
          { matchRequest: { teamId } },
          { challenge: { challengingTeamId: teamId } },
        ],
      },
      select: {
        ...MATCH_SIDES,
        winnerTeamId: true,
        resultText: true,
        innings: {
          where: { battingTeamId: teamId },
          select: { number: true, runs: true, wickets: true, legalBalls: true },
        },
        result: true,
      },
    });

    const record = teamRecord(
      teamId,
      matches.map((m) => ({
        matchId: m.id,
        date: m.matchDateTime,
        opponent: otherTeam(m, teamId).name,
        winnerTeamId: m.winnerTeamId,
        resultText: m.resultText,
        // scored matches have innings, the others only what was typed in
        totals: m.result?.acceptedAt
          ? enteredTotals(
              m.result,
              m.matchRequest.team.id,
              m.challenge.challengingTeam.id,
            ).filter((t) => t.teamId === teamId)
          : m.innings,
        wonChase:
          m.winnerTeamId === teamId &&
          (m.result?.acceptedAt
            ? m.result.marginType === 'WICKETS'
            : m.innings.some((i) => i.number === 2)),
      })),
    );

    const [topBat, topBowl] = await Promise.all([
      this.prisma.battingFigure.groupBy({
        by: ['memberId'],
        where: { innings: { battingTeamId: teamId, ...COMPLETED } },
        _sum: { runs: true, balls: true },
        _count: { _all: true },
        orderBy: { _sum: { runs: 'desc' } },
        take: 3,
      }),
      this.prisma.bowlingFigure.groupBy({
        by: ['memberId'],
        where: { innings: { bowlingTeamId: teamId, ...COMPLETED } },
        _sum: { wickets: true, runs: true, balls: true },
        orderBy: [{ _sum: { wickets: 'desc' } }, { _sum: { runs: 'asc' } }],
        take: 3,
      }),
    ]);

    // names come from the roster; a removed player keeps their numbers
    const members = await this.prisma.teamMember.findMany({
      where: { id: { in: [...topBat, ...topBowl].map((r) => r.memberId) } },
      select: {
        id: true,
        name: true,
        userId: true,
        user: { select: { photo: true } },
      },
    });
    const who = (memberId: string) => {
      const m = members.find((x) => x.id === memberId);
      return {
        memberId,
        name: m?.name ?? 'Former player',
        userId: m?.userId ?? null,
        photo: m?.user?.photo ?? null,
      };
    };

    return {
      team,
      record,
      topRunScorers: topBat.map((r) => ({
        ...who(r.memberId),
        runs: r._sum.runs ?? 0,
        balls: r._sum.balls ?? 0,
        innings: r._count._all,
      })),
      topWicketTakers: topBowl
        .filter((r) => (r._sum.wickets ?? 0) > 0)
        .map((r) => ({
          ...who(r.memberId),
          wickets: r._sum.wickets ?? 0,
          runs: r._sum.runs ?? 0,
          balls: r._sum.balls ?? 0,
        })),
    };
  }
}
