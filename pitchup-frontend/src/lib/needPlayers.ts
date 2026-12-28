import type { ScoringState } from '../api/scoring';
import { roleLabels, type PlayerRole } from '../constants/roles';

/** Same rule as the server: only before the match is played. */
export const needsPlayersOpen = ({ status, matchDateTime }: ScoringState) =>
  (status === 'PENDING' || status === 'CONFIRMED') && new Date(matchDateTime) > new Date();

/** "1 bowler", "3 players" */
export const playersWanted = ({ role, spotsLeft }: { role: PlayerRole | null; spotsLeft: number }) =>
  `${spotsLeft} ${role ? roleLabels[role].toLowerCase() : 'player'}${spotsLeft === 1 ? '' : 's'}`;
