import type { MatchStatus } from '../../generated/prisma/enums';

interface MatchInfo {
  status: MatchStatus;
  matchDateTime: Date;
  startedAt: Date | null;
  /** only the innings this user batted or bowled in */
  innings: unknown[];
}

interface Side {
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
//   if they were in the squad when it started, or have batting or bowling
//   figures in it (e.g. they were removed and added again later).
export function mySide<T extends Side>(
  match: MatchInfo,
  sides: [host: T, away: T],
  userId: string,
): T | null {
  const captained = sides.find((side) => side.captainId === userId);
  if (captained) return captained;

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
