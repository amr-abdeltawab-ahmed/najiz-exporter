import { toAsciiDigits } from './text';

/**
 * Converts a Gregorian date to YYYY-MM-DD when there is only one way to read it.
 * Everything else is returned unchanged: Hijri dates, dates with extra text, and
 * day/month orders that could be read both ways.
 */
export function normalizeDate(value: string | null): string | null {
  if (value === null) return null;
  const text = toAsciiDigits(value)
    .replace(/[\u200e\u200f]/g, '')
    .replace(/\s*م$/, '')
    .trim();

  const yearFirst = /^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/.exec(text);
  if (yearFirst) return toIso(+yearFirst[1]!, +yearFirst[2]!, +yearFirst[3]!) ?? value;

  const yearLast = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  if (yearLast) {
    const [a, b, year] = [+yearLast[1]!, +yearLast[2]!, +yearLast[3]!];
    if (a > 12 || a === b) return toIso(year, b, a) ?? value;
    if (b > 12) return toIso(year, a, b) ?? value;
  }
  return value;
}

function toIso(year: number, month: number, day: number): string | null {
  // Years around 1300-1500 are Hijri; writing them as ISO would make them look Gregorian.
  if (year < 1900 || year > 2100) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString().slice(0, 10);
}
