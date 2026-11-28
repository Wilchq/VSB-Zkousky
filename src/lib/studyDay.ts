import type { StudyDay } from './model';

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** Lokální kalendářní datum (YYYY-MM-DD) pro Date. */
export function formatLocalDate(date: Date): StudyDay {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Studijní den pro časovou značku: den začíná v `dayStartHour` místního času,
 * takže učení ve 2:00 se počítá ještě do předchozího dne.
 */
export function toStudyDay(timestamp: number, dayStartHour: number): StudyDay {
  const d = new Date(timestamp);
  if (d.getHours() < dayStartHour) d.setDate(d.getDate() - 1);
  return formatLocalDate(d);
}

/** Převede YYYY-MM-DD na Date v poledne UTC (bezpečné pro počítání dnů). */
function parseDay(day: StudyDay): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

/** Přičte k dni n dní. */
export function addDays(day: StudyDay, n: number): StudyDay {
  const d = parseDay(day);
  d.setUTCDate(d.getUTCDate() + n);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Počet dní z `from` do `to` (kladné, když je `to` později). */
export function diffDays(from: StudyDay, to: StudyDay): number {
  return Math.round((parseDay(to).getTime() - parseDay(from).getTime()) / 86_400_000);
}

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Ověří tvar YYYY-MM-DD a platnost data. */
export function isValidDay(value: string): boolean {
  if (!DAY_RE.test(value)) return false;
  return addDays(value, 0) === value;
}
