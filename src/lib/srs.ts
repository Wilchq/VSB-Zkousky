import type { Rating, ReviewState, StudyDay } from './model';
import { addDays, diffDays } from './studyDay';

/**
 * SM-2 se čtyřmi tlačítky (Znovu / Těžké / Dobré / Snadné). Čisté funkce – čas a dnešní
 * studijní den se předávají parametrem.
 */

export const INITIAL_EASE = 2.5;
export const MIN_EASE = 1.3;
export const MAX_INTERVAL = 365;

export const RATING_LABELS: Record<Rating, string> = { 1: 'Znovu', 2: 'Těžké', 3: 'Dobré', 4: 'Snadné' };

const EASE_DELTA: Record<Rating, number> = { 1: -0.2, 2: -0.15, 3: 0, 4: 0.15 };

export interface ScheduleInput {
  cardId: string;
  /** Předchozí stav; undefined = nová karta. */
  prev: ReviewState | undefined;
  rating: Rating;
  now: number;
  today: StudyDay;
  /** Datum zkoušky předmětu (YYYY-MM-DD), pokud je. */
  examDate?: StudyDay;
}

export interface ScheduleResult {
  state: ReviewState;
  /** Karta se má vrátit ještě do tohoto sezení (Znovu). */
  again: boolean;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function newReviewState(cardId: string, today: StudyDay): ReviewState {
  return { cardId, ease: INITIAL_EASE, intervalDays: 0, reps: 0, lapses: 0, dueDay: today, state: 'new' };
}

/** Vypočítaný (nezkrácený) interval po úspěšné odpovědi. */
export function nextInterval(reps: number, prevInterval: number, ease: number, rating: Exclude<Rating, 1>): number {
  let days: number;
  if (reps === 0) {
    days = rating === 4 ? 4 : 1;
  } else if (reps === 1) {
    days = rating === 2 ? 3 : rating === 3 ? 6 : 8;
  } else {
    const I = prevInterval;
    const factor = rating === 2 ? 1.2 : rating === 3 ? ease : ease * 1.3;
    days = Math.max(I + 1, Math.round(I * factor));
  }
  return Math.min(days, MAX_INTERVAL);
}

/**
 * Den příštího opakování: dnes + interval, ale když má předmět budoucí zkoušku,
 * nejpozději den před zkouškou (minimálně zítra).
 */
export function dueDayFor(today: StudyDay, intervalDays: number, examDate?: StudyDay): StudyDay {
  const due = addDays(today, intervalDays);
  if (!examDate || examDate <= today || intervalDays === 0) return due;
  const latest = addDays(examDate, -1);
  const cap = latest > today ? latest : addDays(today, 1);
  return due < cap ? due : cap;
}

export function schedule({ cardId, prev, rating, now, today, examDate }: ScheduleInput): ScheduleResult {
  const p = prev ?? newReviewState(cardId, today);

  if (rating === 1) {
    if (p.reps === 0) {
      // Nová karta / karta po chybě: znovu v tomto sezení, bez další penalizace.
      return { state: { ...p, intervalDays: 0, dueDay: today, lastReviewedAt: now, state: 'learning' }, again: true };
    }
    // Chyba u opakované karty.
    return {
      state: {
        ...p,
        ease: round2(Math.max(MIN_EASE, p.ease + EASE_DELTA[1])),
        intervalDays: 0,
        reps: 0,
        lapses: p.lapses + 1,
        dueDay: today,
        lastReviewedAt: now,
        state: 'learning',
      },
      again: true,
    };
  }

  const intervalDays = nextInterval(p.reps, p.intervalDays, p.ease, rating);
  return {
    state: {
      ...p,
      ease: round2(Math.max(MIN_EASE, p.ease + EASE_DELTA[rating])),
      intervalDays,
      reps: p.reps + 1,
      dueDay: dueDayFor(today, intervalDays, examDate),
      lastReviewedAt: now,
      state: 'review',
    },
    again: false,
  };
}

/** Text intervalu: „dnes“, „1 d“ … „13 d“, „3 týd.“, „2 měs.“, „1 r.“ */
export function formatInterval(days: number): string {
  if (days <= 0) return 'dnes';
  if (days < 14) return `${days} d`;
  if (days < 60) return `${Math.round(days / 7)} týd.`;
  if (days < 365) return `${Math.round(days / 30)} měs.`;
  return `${Math.round(days / 365)} r.`;
}

/** Náhled pod hodnoticími tlačítky – počítá stejná funkce jako skutečné hodnocení. */
export function previewIntervals(
  cardId: string,
  prev: ReviewState | undefined,
  now: number,
  today: StudyDay,
  examDate?: StudyDay,
): Record<Rating, string> {
  const result = {} as Record<Rating, string>;
  for (const rating of [1, 2, 3, 4] as Rating[]) {
    const { state } = schedule({ cardId, prev, rating, now, today, examDate });
    result[rating] = formatInterval(diffDays(today, state.dueDay));
  }
  return result;
}
