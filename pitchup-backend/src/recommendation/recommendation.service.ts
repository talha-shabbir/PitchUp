import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  matchDay,
  rankRecommendations,
  scoreRequest,
} from './recommendation.engine';

@Injectable()
export class RecommendationService {
  constructor(private prisma: PrismaService) {}

  async matchRequests(userId: string) {
    // 1. the caller's team; no team (or a suspended one) means nothing to recommend
    const team = await this.prisma.team.findFirst({
      where: { captainId: userId },
      select: {
        id: true,
        status: true,
        city: true,
        skillLevel: true,
        preferredFormat: true,
      },
    });
    if (!team || team.status !== 'ACTIVE') return [];

    // 2. candidates: the same rules as the public board, minus requests the
    //    team can't or shouldn't challenge (its own, past ones, already challenged)
    const now = new Date();
    const open = await this.prisma.matchRequest.findMany({
      where: {
        status: 'OPEN',
        team: { status: 'ACTIVE' },
        teamId: { not: team.id },
        matchDateTime: { gt: now },
        challenges: { none: { challengingTeamId: team.id } },
      },
      include: {
        team: { include: { captain: { select: { name: true } } } },
      },
    });
    if (open.length === 0) return [];

    // 3. leave out the days the team already plays on
    const myMatches = await this.prisma.match.findMany({
      where: {
        status: { not: 'CANCELLED' },
        // a day back, so a match earlier today still counts
        matchDateTime: { gt: new Date(now.getTime() - 24 * 60 * 60 * 1000) },
        OR: [
          { matchRequest: { teamId: team.id } },
          { challenge: { challengingTeamId: team.id } },
        ],
      },
      select: { matchDateTime: true },
    });
    const busyDays = new Set(myMatches.map((m) => matchDay(m.matchDateTime)));
    const candidates = open.filter(
      (r) => !busyDays.has(matchDay(r.matchDateTime)),
    );
    if (candidates.length === 0) return [];

    // 4. how many completed matches each host team has played (home or away)
    const hostIds = [...new Set(candidates.map((r) => r.teamId))];
    const completed = await this.prisma.match.findMany({
      where: {
        status: 'COMPLETED',
        OR: [
          { matchRequest: { teamId: { in: hostIds } } },
          { challenge: { challengingTeamId: { in: hostIds } } },
        ],
      },
      select: {
        matchRequest: { select: { teamId: true } },
        challenge: { select: { challengingTeamId: true } },
      },
    });
    const playedCount = new Map<string, number>();
    for (const m of completed) {
      for (const id of [m.matchRequest.teamId, m.challenge.challengingTeamId]) {
        playedCount.set(id, (playedCount.get(id) ?? 0) + 1);
      }
    }

    // 5. score each one with the pure engine, keep the top 5
    const scored = candidates.map((request) => ({
      item: request,
      matchDateTime: request.matchDateTime,
      ...scoreRequest(
        team,
        {
          // a request without a city is played in the host team's city
          city: request.city ?? request.team.city,
          skillLevel: request.skillLevel,
          preferredFormat: request.preferredFormat,
          matchDateTime: request.matchDateTime,
        },
        { now, hostCompletedMatches: playedCount.get(request.teamId) ?? 0 },
      ),
    }));

    // same shape as GET /match-request so the app can reuse its card and mapper
    return rankRecommendations(scored).map(({ score, reasons, item }) => ({
      score,
      reasons,
      matchRequest: { ...item, myChallengeStatus: null },
    }));
  }
}
