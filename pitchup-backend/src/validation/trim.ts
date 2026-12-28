import { Transform } from 'class-transformer';

/** Removes spaces at both ends, so "   " counts as empty. */
export function Trim() {
  return Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  );
}
