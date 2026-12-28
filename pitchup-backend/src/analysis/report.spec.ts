import type { Fact, PlayerFacts } from './facts.engine';
import { answerSchema, buildPrompt, checkAnswer, type Answer } from './report';

const fact = (id: string, value: string): Fact => ({
  id,
  area: 'batting',
  label: `Label of ${id}`,
  value,
  note: '40 balls',
});
const data: PlayerFacts = {
  matches: 4,
  facts: [fact('bat_dots', '48%'), fact('bat_late', '150.5')],
  trend: 'STEADY',
};
const point = (factId: string, text = 'Some advice.') => ({
  title: 'A title',
  text,
  factId,
});
const answer = (over: Partial<Answer> = {}): Answer => ({
  summary: 'You finish an innings well.',
  strengths: [point('bat_late')],
  weaknesses: [point('bat_dots')],
  tips: [point('bat_dots', 'Bowl 24 balls at one stump.')],
  ...over,
});

describe('buildPrompt', () => {
  it('sends the facts and the role', () => {
    const prompt = buildPrompt(data, 'ALL_ROUNDER');
    expect(prompt).toContain('Playing role: all-rounder');
    expect(prompt).toContain('Trend: steady');
    expect(prompt).toContain('bat_dots | batting | Label of bat_dots: 48%');
    expect(buildPrompt(data, null)).toContain('Playing role: not given');
  });
});

describe('answerSchema', () => {
  it('refuses a fact we did not send', () => {
    const schema = answerSchema(data.facts);
    expect(schema.safeParse(answer()).success).toBe(true);
    const wrong = answer({ strengths: [point('bat_cover_drive')] });
    expect(schema.safeParse(wrong).success).toBe(false);
  });
});

describe('checkAnswer', () => {
  it('puts our own number next to each point', () => {
    const report = checkAnswer(answer(), data);
    expect(report?.weaknesses[0].fact.value).toBe('48%');
    expect(report).toMatchObject({ trend: 'STEADY', matches: 4 });
  });

  it('leaves out unknown facts, invented numbers and repeats', () => {
    const report = checkAnswer(
      answer({
        strengths: [
          point('bat_unknown'),
          point('bat_dots', 'You score off 70% of balls.'),
          point('bat_late', 'Your rate of 150.5 is great.'),
        ],
        weaknesses: [point('bat_late'), point('bat_dots')],
      }),
      data,
    );
    expect(report?.strengths.map((p) => p.fact.id)).toEqual(['bat_late']);
    expect(report?.weaknesses.map((p) => p.fact.id)).toEqual(['bat_dots']);
  });

  it('keeps at most three points, and lets tips use numbers', () => {
    const tips = Array.from({ length: 5 }, () => point('bat_dots', 'Do 50.'));
    expect(checkAnswer(answer({ tips }), data)?.tips).toHaveLength(3);
  });

  it('is unusable without a summary, points or tips', () => {
    const bad: Partial<Answer>[] = [
      { summary: ' ' },
      { summary: 'You average 99.' },
      { strengths: [], weaknesses: [] },
      { tips: [] },
    ];
    for (const b of bad) expect(checkAnswer(answer(b), data)).toBeNull();
  });
});
