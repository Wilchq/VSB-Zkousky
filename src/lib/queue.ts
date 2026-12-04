import type { ReviewLog, ReviewState, StudyDay } from './model';

export interface QueueCard {
  id: string;
  topicId: string;
  createdAt: number;
  lessonId?: string;
}

export interface QueueInput {
  cards: readonly QueueCard[];
  /** Pořadí okruhu (napříč předměty) – menší dřív. */
  topicRank: ReadonlyMap<string, number>;
  states: ReadonlyMap<string, ReviewState>;
  today: StudyDay;
  newCardsPerDay: number;
  maxReviewsPerDay: number;
  /** Počet nových karet, které uživatel dnes už začal (ze všech předmětů). */
  newStartedToday: number;
  /** Lekce, jejichž karty ještě nejsou uvolněné do opakování (zadání v3, sekce 7.1). */
  heldLessons?: ReadonlySet<string>;
}

export interface DailyQueue {
  reviews: string[];
  news: string[];
  /** Kolik karet k opakování je celkem po termínu (bez limitu). */
  dueTotal: number;
}

/** Nová karta = ještě nemá stav opakování. */
export function isNewCard(state: ReviewState | undefined): boolean {
  return state === undefined;
}

/** Nová karta navázaná na lekci čeká, dokud uživatel karty lekce neuvolní. */
export function isHeldByLesson(card: Pick<QueueCard, 'lessonId'>, heldLessons: ReadonlySet<string> | undefined): boolean {
  return !!card.lessonId && !!heldLessons?.has(card.lessonId);
}

/**
 * Denní fronta: nejdřív karty k opakování (dueDay ≤ dnes) podle dueDay, nejvýše maxReviewsPerDay;
 * potom nové karty (limit newCardsPerDay − dnes už začaté) podle pořadí okruhů a data vytvoření.
 * Nové karty neuvolněných lekcí se přeskočí; karty, které už stav opakování mají, se opakují vždy.
 */
export function buildDailyQueue(input: QueueInput): DailyQueue {
  const due: { id: string; dueDay: string; rank: number; createdAt: number }[] = [];
  const fresh: QueueCard[] = [];
  for (const card of input.cards) {
    const state = input.states.get(card.id);
    if (isNewCard(state)) {
      if (!isHeldByLesson(card, input.heldLessons)) fresh.push(card);
    }
    else if (state && state.dueDay <= input.today) {
      due.push({ id: card.id, dueDay: state.dueDay, rank: input.topicRank.get(card.topicId) ?? 0, createdAt: card.createdAt });
    }
  }
  due.sort((a, b) => a.dueDay.localeCompare(b.dueDay) || a.rank - b.rank || a.createdAt - b.createdAt);
  const rank = (c: QueueCard) => input.topicRank.get(c.topicId) ?? Number.MAX_SAFE_INTEGER;
  fresh.sort((a, b) => rank(a) - rank(b) || a.createdAt - b.createdAt);

  const newLimit = Math.max(0, input.newCardsPerDay - input.newStartedToday);
  return {
    reviews: due.slice(0, Math.max(0, input.maxReviewsPerDay)).map((d) => d.id),
    news: fresh.slice(0, newLimit).map((c) => c.id),
    dueTotal: due.length,
  };
}

/** Počet různých nových karet, které byly dnes v opakování začaty. */
export function countNewStartedToday(logs: readonly Pick<ReviewLog, 'cardId' | 'studyDay' | 'mode' | 'wasNew'>[], today: StudyDay): number {
  return new Set(logs.filter((l) => l.mode === 'srs' && l.wasNew && l.studyDay === today).map((l) => l.cardId)).size;
}

/** Karta ohodnocená „Znovu“ se vrátí do sezení – asi o 3 karty dál, případně na konec. */
export function reinsertAgain(queue: readonly string[], position: number, cardId: string, gap = 3): string[] {
  const next = [...queue];
  const at = Math.min(position + 1 + gap, next.length);
  next.splice(at, 0, cardId);
  return next;
}
