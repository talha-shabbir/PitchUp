import type { ScoringState } from '../api/scoring';

/** Same rule as the server: only before the match is played. */
export const needsPlayersOpen = ({ status, matchDateTime }: ScoringState) =>
  (status === 'PENDING' || status === 'CONFIRMED') && new Date(matchDateTime) > new Date();
