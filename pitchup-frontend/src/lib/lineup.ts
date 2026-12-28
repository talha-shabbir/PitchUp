import type { Player } from '../api/scoring';

// The server checks the same limits (scoring/lineup.ts).
export const MIN_PLAYERS = 2;
export const MAX_PLAYERS = 11;

/** A squad of 11 or fewer usually all play, so tick everyone; a bigger one has to be picked. */
export const defaultLineup = (squad: Player[]) => (squad.length <= MAX_PLAYERS ? squad.map((p) => p.id) : []);

export const validLineup = (ids: string[]) => ids.length >= MIN_PLAYERS && ids.length <= MAX_PLAYERS;
