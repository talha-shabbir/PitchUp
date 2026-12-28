// Rules for choosing the playing XI. Pure functions, so they are easy to test.

export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 11;

/** Checks a chosen XI. `allowed` = who may be picked. Returns an error message or null. */
export function lineupError(
  teamName: string,
  chosen: string[],
  allowed: Iterable<string>,
): string | null {
  if (new Set(chosen).size !== chosen.length) {
    return `A player is picked twice for ${teamName}`;
  }
  if (chosen.length < MIN_PLAYERS || chosen.length > MAX_PLAYERS) {
    return `${teamName} need ${MIN_PLAYERS} to ${MAX_PLAYERS} players`;
  }
  const squad = new Set(allowed);
  if (chosen.some((id) => !squad.has(id))) {
    return `Every player must be in ${teamName}'s squad`;
  }
  return null;
}

interface InningsUse {
  strikerId: string | null;
  nonStrikerId: string | null;
  bowlerId: string | null;
  balls: {
    batsmanId: string;
    nonStrikerId: string | null;
    bowlerId: string;
    dismissedId: string | null;
    fielderId: string | null;
  }[];
  retirements: { memberId: string }[];
}

/**
 * Players the scorecard already mentions: at the crease, or have batted,
 * bowled, fielded a dismissal or retired. Removing one would leave their runs
 * or wickets belonging to nobody, so they can't leave the XI any more.
 */
export function lockedPlayers(innings: InningsUse[]): Set<string> {
  const ids = innings.flatMap((inn) => [
    inn.strikerId,
    inn.nonStrikerId,
    inn.bowlerId,
    ...inn.retirements.map((r) => r.memberId),
    ...inn.balls.flatMap((b) => [
      b.batsmanId,
      b.nonStrikerId,
      b.bowlerId,
      b.dismissedId,
      b.fielderId,
    ]),
  ]);
  return new Set(ids.filter((id): id is string => !!id));
}
