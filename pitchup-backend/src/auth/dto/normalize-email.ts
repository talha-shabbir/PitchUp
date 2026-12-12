import { Transform } from 'class-transformer';

/**
 * Trims and lowercases an email before validation runs, so "Ali@Gmail.com "
 * and "ali@gmail.com" are treated as the same account everywhere.
 * (Works because main.ts uses ValidationPipe with transform: true.)
 */
export function NormalizeEmail() {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  );
}
