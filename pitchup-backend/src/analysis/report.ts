// What we ask the AI, and how we check its answer. No network or database here.
import { z } from 'zod';
import type { Fact, PlayerFacts, Trend } from './facts.engine';

const MAX_POINTS = 3;

/** One strength, weak point or tip, with the number it is based on. */
export interface ReportPoint {
  title: string;
  text: string;
  fact: Fact;
}

export interface Report {
  summary: string;
  strengths: ReportPoint[];
  weaknesses: ReportPoint[];
  tips: ReportPoint[];
  trend: Trend | null;
  /** how many matches it was made from */
  matches: number;
}

export const SYSTEM_PROMPT = `You are a friendly cricket coach. You write a short report about one amateur player in Pakistan, who plays tape-ball and club cricket. The player reads it on a phone.

You get facts that were worked out from balls scored in real matches. Each fact has an id.

How to write:
- Speak to the player as "you", in short, simple English. Many readers speak English as a second language.
- summary: two or three sentences on what kind of player the facts show.
- strengths and weaknesses: at most ${MAX_POINTS} each, the most useful first. Fewer is fine, and an empty list is fine when the facts don't support one. Use a fact only once.
- tips: two or three things to practise, each one helping with a weakness, or building on a strength when there is no weakness. Describe one real exercise the player can do with a friend and a tape ball: what to set up, what to do and how many times. "Try to score more" is not an exercise.
- title: at most six words, a plain name for the point. text: one or two sentences that add something the title doesn't say, such as why it matters in a match.

Rules:
- Use only the given facts. We don't record the type of shot, where the ball pitched, the bowling style, the pitch or the fielding, so never write about those as if you knew them.
- Every point must be shown directly by its own fact. If you write about starting slowly, pick the fact about the first balls, not the overall strike rate.
- Compare facts with each other to find what stands out: first balls with later balls, early overs with last overs. A high strike rate is good for a batter; a low economy (runs per over) is good for a bowler. In short matches an economy under 8 is good and over 12 is expensive.
- Give the factId of the fact each point is based on. The app shows that fact's number next to your text, so don't write any numbers in the summary, strengths and weaknesses, not as digits and not as words. Tips may use numbers for practice, such as how many balls to bowl.
- Facts based on few balls are weak evidence. Prefer facts with more balls, and say "so far" when the evidence is thin.
- If a trend is given, don't contradict it. If it is not given, don't write about getting better or worse.
- Be honest about weak points, but kind.`;

const ROLES: Record<string, string> = {
  BATSMAN: 'batter',
  BOWLER: 'bowler',
  ALL_ROUNDER: 'all-rounder',
  WICKET_KEEPER: 'wicket keeper',
};

/** Only numbers and the playing role: never the name, contacts or city. */
export function buildPrompt(data: PlayerFacts, role: string | null) {
  const lines = data.facts.map(
    (f) => `${f.id} | ${f.area} | ${f.label}: ${f.value} (${f.note})`,
  );
  return [
    `Playing role: ${(role && ROLES[role]) || 'not given'}`,
    `Matches: ${data.matches}`,
    `Trend: ${data.trend ? data.trend.toLowerCase() : 'not given'}`,
    '',
    'Facts (id | area | fact):',
    ...lines,
  ].join('\n');
}

/** The shape the AI must answer in. It can only pick ids of facts we sent. */
export function answerSchema(facts: Fact[]) {
  const point = z.object({
    title: z.string(),
    text: z.string(),
    factId: z.enum(facts.map((f) => f.id)),
  });
  return z.object({
    summary: z.string(),
    strengths: z.array(point),
    weaknesses: z.array(point),
    tips: z.array(point),
  });
}

export type Answer = z.infer<ReturnType<typeof answerSchema>>;

const numbersIn = (text: string) => text.match(/\d+(?:\.\d+)?/g) ?? [];

/** A number is only allowed when our own fact says the same. */
const inventsNumber = (text: string, facts: Fact[]) => {
  const known = new Set(
    facts.flatMap((f) => numbersIn(`${f.label} ${f.value} ${f.note}`)),
  );
  return numbersIn(text).some((n) => !known.has(n));
};

/**
 * Turns the answer into a report. Points about unknown facts, with invented
 * numbers, or that use a fact twice are left out. Null = nothing usable.
 */
export function checkAnswer(answer: Answer, data: PlayerFacts): Report | null {
  const summary = answer.summary.trim();
  if (!summary || inventsNumber(summary, data.facts)) return null;

  const used = new Set<string>();
  const pick = (points: Answer['tips'], isTip = false) => {
    const kept: ReportPoint[] = [];
    for (const p of points) {
      const fact = data.facts.find((f) => f.id === p.factId);
      const title = p.title.trim();
      const text = p.text.trim();
      if (!fact || !title || !text || kept.length === MAX_POINTS) continue;
      if (!isTip) {
        if (used.has(fact.id)) continue;
        if (inventsNumber(`${title} ${text}`, [fact])) continue;
        used.add(fact.id);
      }
      kept.push({ title, text, fact });
    }
    return kept;
  };

  const strengths = pick(answer.strengths);
  const weaknesses = pick(answer.weaknesses);
  const tips = pick(answer.tips, true);
  if (strengths.length + weaknesses.length === 0 || tips.length === 0) {
    return null;
  }
  return {
    summary,
    strengths,
    weaknesses,
    tips,
    trend: data.trend,
    matches: data.matches,
  };
}
