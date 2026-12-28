interface Squad {
  captainId: string;
  members: { userId: string | null }[];
}

// Who to tell about a match: the captains and registered players of the given
// teams. A Set keeps each person once, even if they are in both squads. Guests
// have no account, so they are skipped. `exceptUserId` is whoever caused the
// alert, since they already know.
export function squadUserIds(teams: Squad[], exceptUserId?: string): string[] {
  const ids = new Set<string>();
  for (const team of teams) {
    ids.add(team.captainId);
    for (const { userId } of team.members) {
      if (userId) ids.add(userId);
    }
  }
  if (exceptUserId) ids.delete(exceptUserId);
  return [...ids];
}
