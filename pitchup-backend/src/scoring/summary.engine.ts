// Post-match summary (module 6.8): innings totals, toss, top performers and
// player of the match. Pure functions only — fed the finished scorecards.
import { oversText } from './scoring.engine';

export interface SummaryBatter {
  memberId: string;
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
}

export interface SummaryBowler {
  memberId: string;
  name: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
}

export interface SummaryInnings {
  battingTeamId: string;
  bowlingTeamId: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  batting: SummaryBatter[];
  bowling: SummaryBowler[];
}

export interface SummaryInput {
  teams: { id: string; name: string }[];
  /** memberId → userId, so the app can open a registered player's stats */
  userIds: Map<string, string | null>;
  innings: SummaryInnings[];
  winnerTeamId: string | null;
  resultText: string | null;
  toss: { winnerTeamId: string; decision: 'BAT' | 'BOWL' | null } | null;
}

/**
 * Player-of-the-match points. Simple on purpose, so it can be explained:
 * runs + fours + 2 × sixes + 25 × wickets + 10 × maidens,
 * +10 for strike rate over 150 (min 10 balls),
 * +10 for economy under 6 (min 2 overs).
 */
export function performancePoints(
  bat: Pick<SummaryBatter, 'runs' | 'balls' | 'fours' | 'sixes'> | null,
  bowl: Pick<SummaryBowler, 'balls' | 'runs' | 'wickets' | 'maidens'> | null,
) {
  let points = 0;
  if (bat) {
    points += bat.runs + bat.fours + 2 * bat.sixes;
    if (bat.balls >= 10 && (bat.runs / bat.balls) * 100 > 150) points += 10;
  }
  if (bowl) {
    points += 25 * bowl.wickets + 10 * bowl.maidens;
    if (bowl.balls >= 12 && bowl.runs / (bowl.balls / 6) < 6) points += 10;
  }
  return points;
}

const battingText = (b: SummaryBatter) =>
  `${b.runs}${b.isOut ? '' : '*'} (${b.balls})`;
const bowlingText = (b: SummaryBowler) => `${b.wickets}/${b.runs}`;

export function buildMatchSummary(input: SummaryInput) {
  const teamName = (id: string) =>
    input.teams.find((t) => t.id === id)?.name ?? 'Unknown';

  const toss = input.toss
    ? `${teamName(input.toss.winnerTeamId)} won the toss and chose to ${
        input.toss.decision === 'BOWL' ? 'bowl' : 'bat'
      }`
    : null;

  const innings = input.innings.map((inn) => ({
    teamId: inn.battingTeamId,
    team: teamName(inn.battingTeamId),
    score: `${inn.runs}/${inn.wickets}`,
    overs: oversText(inn.legalBalls),
  }));

  // ---- each player's whole match: batting in one innings, bowling in the other
  type Line = {
    memberId: string;
    name: string;
    teamId: string;
    bat: SummaryBatter | null;
    bowl: SummaryBowler | null;
  };
  const lines = new Map<string, Line>();
  const line = (memberId: string, name: string, teamId: string) => {
    let l = lines.get(memberId);
    if (!l) {
      l = { memberId, name, teamId, bat: null, bowl: null };
      lines.set(memberId, l);
    }
    return l;
  };
  for (const inn of input.innings) {
    for (const b of inn.batting)
      line(b.memberId, b.name, inn.battingTeamId).bat = b;
    for (const b of inn.bowling)
      line(b.memberId, b.name, inn.bowlingTeamId).bowl = b;
  }

  let best: (Line & { points: number }) | null = null;
  for (const l of lines.values()) {
    const points = performancePoints(l.bat, l.bowl);
    const beats =
      !best ||
      points > best.points ||
      // level on points: the player from the winning side gets it
      (points === best.points &&
        l.teamId === input.winnerTeamId &&
        best.teamId !== input.winnerTeamId);
    if (beats) best = { ...l, points };
  }

  const playerOfTheMatch =
    best && best.points > 0
      ? {
          memberId: best.memberId,
          userId: input.userIds.get(best.memberId) ?? null,
          name: best.name,
          teamId: best.teamId,
          team: teamName(best.teamId),
          points: best.points,
          reason: [
            best.bat ? battingText(best.bat) : null,
            best.bowl && best.bowl.balls > 0 ? bowlingText(best.bowl) : null,
          ]
            .filter(Boolean)
            .join(' & '),
        }
      : null;

  // ---- top 2 batters and bowlers for each side
  const sides = input.teams.map((t) => {
    const batters = input.innings
      .filter((i) => i.battingTeamId === t.id)
      .flatMap((i) => i.batting)
      .filter((b) => b.balls > 0 || b.runs > 0)
      .sort((a, b) => b.runs - a.runs || a.balls - b.balls)
      .slice(0, 2)
      .map((b) => ({
        memberId: b.memberId,
        name: b.name,
        text: battingText(b),
      }));
    const bowlers = input.innings
      .filter((i) => i.bowlingTeamId === t.id)
      .flatMap((i) => i.bowling)
      .filter((b) => b.balls > 0)
      .sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)
      .slice(0, 2)
      .map((b) => ({
        memberId: b.memberId,
        name: b.name,
        text: `${bowlingText(b)} (${oversText(b.balls)})`,
      }));
    return { teamId: t.id, team: t.name, batters, bowlers };
  });

  return {
    result: input.resultText,
    toss,
    innings,
    playerOfTheMatch,
    topPerformers: sides,
  };
}

export type MatchSummary = ReturnType<typeof buildMatchSummary>;

/** Plain-text scorecard for sharing (WhatsApp etc.). */
export function shareText(summary: MatchSummary, ground: string, date: Date) {
  const day = date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const lines = [
    `🏏 PitchUp scorecard — ${ground}, ${day}`,
    ...summary.innings.map((i) => `${i.team}: ${i.score} (${i.overs} ov)`),
    summary.result ?? '',
  ];
  if (summary.playerOfTheMatch) {
    const p = summary.playerOfTheMatch;
    lines.push(`Player of the match: ${p.name} (${p.team}) — ${p.reason}`);
  }
  const list = (ls: { name: string; text: string }[]) =>
    ls.map((l) => `${l.name} ${l.text}`).join(', ');
  for (const side of summary.topPerformers) {
    const parts = [
      side.batters.length ? `bat: ${list(side.batters)}` : null,
      side.bowlers.length ? `bowl: ${list(side.bowlers)}` : null,
    ].filter(Boolean);
    if (parts.length) lines.push(`${side.team} — ${parts.join(' | ')}`);
  }
  return lines.filter(Boolean).join('\n');
}
