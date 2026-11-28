import type { StudyDay } from './model';
import { plural, WORDS } from './plural';
import { diffDays } from './studyDay';

/** Odpočet do zkoušky: „Zkouška za 12 dní“, „Zkouška zítra“, „Zkouška dnes“, „Zkouška proběhla“. */
export function examCountdown(examDate: StudyDay, today: StudyDay): string {
  const days = diffDays(today, examDate);
  if (days < 0) return 'Zkouška proběhla';
  if (days === 0) return 'Zkouška dnes';
  if (days === 1) return 'Zkouška zítra';
  return `Zkouška za ${plural(days, WORDS.day)}`;
}

const dateFormat = new Intl.DateTimeFormat('cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric' });
const dateLongFormat = new Intl.DateTimeFormat('cs-CZ', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
const dateTimeFormat = new Intl.DateTimeFormat('cs-CZ', { dateStyle: 'short', timeStyle: 'short' });
const numberFormat = new Intl.NumberFormat('cs-CZ');

/** YYYY-MM-DD → „12. 3. 2026“ */
export function formatDay(day: StudyDay, long = false): string {
  const [y, m, d] = day.split('-').map(Number);
  return (long ? dateLongFormat : dateFormat).format(new Date(y, m - 1, d));
}

export function formatDateTime(timestamp: number): string {
  return dateTimeFormat.format(new Date(timestamp));
}

export function formatNumber(n: number): string {
  return numberFormat.format(n);
}
