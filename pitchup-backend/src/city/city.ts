import { applyDecorators } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsIn } from 'class-validator';

/**
 * Where PitchUp is available. To open a new city, add it here and in the app's
 * src/constants/cities.ts.
 */
export const CITIES = ['Rawalpindi', 'Islamabad'] as const;
export type City = (typeof CITIES)[number];

/** Short forms people use, and the city they mean. */
const SHORT_FORMS: Record<string, City> = {
  pindi: 'Rawalpindi',
  rwp: 'Rawalpindi',
  isb: 'Islamabad',
};

/**
 * One spelling for each city, because the leaderboards group people by it:
 * " islamabad" -> "Islamabad", "Pindi" -> "Rawalpindi". An empty name becomes
 * undefined, which saves nothing. Any other name comes back as it was, for the
 * validation to refuse.
 */
export function tidyCity(raw: string): string | undefined {
  const name = raw.trim();
  if (!name) return undefined;
  const key = name.toLowerCase();
  return (
    SHORT_FORMS[key] ?? CITIES.find((c) => c.toLowerCase() === key) ?? name
  );
}

/** For a city field in a request: tidies it, then accepts only CITIES. */
export const IsCity = () =>
  applyDecorators(
    Transform(({ value }: { value: unknown }) =>
      typeof value === 'string' ? tidyCity(value) : value,
    ),
    IsIn(CITIES, { message: `city must be ${CITIES.join(' or ')}` }),
  );
