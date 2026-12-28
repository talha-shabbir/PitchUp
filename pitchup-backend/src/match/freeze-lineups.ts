import { Prisma } from '../../generated/prisma/client';

/**
 * Matches scored before playing XIs were saved read the players' names from the
 * squads. Before someone leaves a squad, save those XIs, so the old scorecards
 * keep their names. Uses the same rule as my-side.ts: whoever was in the squad
 * when the match started, or is on the scorecard.
 */
export async function freezeLineups(
  tx: Prisma.TransactionClient,
  teamId: string,
) {
  const team = {
    select: {
      id: true,
      members: {
        select: { id: true, userId: true, name: true, createdAt: true },
      },
    },
  };
  const matches = await tx.match.findMany({
    where: {
      startedAt: { not: null },
      players: { none: {} },
      OR: [
        { matchRequest: { teamId } },
        { challenge: { challengingTeamId: teamId } },
      ],
    },
    select: {
      id: true,
      status: true,
      startedAt: true,
      matchRequest: { select: { team } },
      challenge: { select: { challengingTeam: team } },
      innings: {
        select: {
          battingFigures: { select: { memberId: true } },
          bowlingFigures: { select: { memberId: true } },
        },
      },
    },
  });

  for (const match of matches) {
    const onScorecard = new Set(
      match.innings.flatMap((i) =>
        [...i.battingFigures, ...i.bowlingFigures].map((f) => f.memberId),
      ),
    );
    await tx.matchPlayer.createMany({
      data: [match.matchRequest.team, match.challenge.challengingTeam].flatMap(
        (side) =>
          side.members
            .filter(
              (m) =>
                match.status === 'IN_PROGRESS' ||
                m.createdAt <= match.startedAt! ||
                onScorecard.has(m.id),
            )
            .map((m) => ({
              matchId: match.id,
              teamId: side.id,
              memberId: m.id,
              userId: m.userId,
              name: m.name,
            })),
      ),
    });
  }
}
