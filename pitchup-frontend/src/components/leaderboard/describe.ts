import type { BatterRow, BowlerRow, Leaderboard, TeamRow } from '../../api/leaderboard';
import { oversText } from '../../lib/stats';

export type Row = BatterRow | BowlerRow | TeamRow;
type List = Leaderboard['list'];

/** What a row's main number counts, e.g. "runs". */
export const unitOf = (list: List, n: number) =>
  list === 'batters' ? (n === 1 ? 'run' : 'runs') : list === 'bowlers' ? (n === 1 ? 'wicket' : 'wickets') : n === 1 ? 'win' : 'wins';

/** The numbers of one row, worded for its list. */
export function describe(list: List, row: Row): { value: number; short: string; facts: [string, string] } {
  if (list === 'batters') {
    const r = row as BatterRow;
    const rate = r.balls ? ((r.runs / r.balls) * 100).toFixed(1) : '—';
    return { value: r.runs, short: `SR ${rate}`, facts: [`${r.innings} innings`, `Strike rate ${rate}`] };
  }
  if (list === 'bowlers') {
    const r = row as BowlerRow;
    const economy = r.balls ? (r.runs / (r.balls / 6)).toFixed(1) : '—';
    return { value: r.wickets, short: `Econ ${economy}`, facts: [`${oversText(r.balls)} overs`, `Economy ${economy}`] };
  }
  const r = row as TeamRow;
  const percent = `${Math.round((r.won / r.played) * 100)}%`;
  return { value: r.won, short: `${r.played} played · ${percent}`, facts: [r.played === 1 ? '1 match' : `${r.played} matches`, `${percent} won`] };
}

/** 1 -> "1st", 22 -> "22nd", 113 -> "113th" */
export function ordinal(n: number) {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  return `${n}${teen ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th')}`;
}
