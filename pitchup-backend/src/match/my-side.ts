import type { MatchStatus } from '../../generated/prisma/enums';

interface MatchInfo {
  status: MatchStatus;
  matchDateTime: Date;
  startedAt: Date | null;
  /** only the innings this user batted or bowled in */
  innings: unknown[];
  /** only this user's own place in the saved playing XI, if they have one */
  players: { teamId: string }[];
  /** how many players the match has saved; 0 for old matches without an XI */
  _count: { players: number };
}

interface Side {
  id: string;
  captainId: string;
  /** only this user's own squad entry, if they have one */
  members: { createdAt: Date }[];
}

const isOver = (status: MatchStatus) =>
  status === 'COMPLETED' || status === 'CANCELLED';

// Which side of a match belongs to this user? Returns null when the match is
// not theirs: joining a squad must not give a player the matches it finished
// before they arrived.
//
// - A captain gets every match of their team.
// - A player gets every match still to be finished. A finished one counts only
//   if they were in the playing XI.
// - Old matches have no saved XI. There it counts if they were in the squad when
//   it started, or have batting or bowling figures in it (e.g. they were
//   removed and added again later).
export function mySide<T extends Side>(
  match: MatchInfo,
  sides: [host: T, away: T],
  userId: string,
): T | null {
  const captained = sides.find((side) => side.captainId === userId);
  if (captained) return captained;

  if (isOver(match.status) && match._count.players > 0) {
    return sides.find((side) => side.id === match.players[0]?.teamId) ?? null;
  }

  const start = match.startedAt ?? match.matchDateTime;
  return (
    sides.find((side) =>
      side.members.some(
        (me) =>
          !isOver(match.status) ||
          match.innings.length > 0 ||
          me.createdAt <= start,
      ),
    ) ?? null
  );
}
