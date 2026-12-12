// Display helpers for statistics: null means "can't be calculated yet" and shows as a dash.

export const statText = (n: number | null | undefined, decimals = 2) =>
  n === null || n === undefined ? '—' : Number.isInteger(n) ? String(n) : n.toFixed(decimals);

/** 54 not out → "54*" */
export const highestText = (h: { runs: number; notOut: boolean } | null) => (h ? `${h.runs}${h.notOut ? '*' : ''}` : '—');

/** 4 wickets for 18 runs → "4/18" */
export const figuresText = (f: { wickets: number; runs: number } | null) => (f ? `${f.wickets}/${f.runs}` : '—');

/** balls → cricket overs, e.g. 39 → "6.3" */
export const oversText = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;
