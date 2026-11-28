import type { ReviewState } from './model';

/** Hranice „naučené“ karty ve dnech. */
export const LEARNED_INTERVAL_DAYS = 7;

/** nová = nikdy neopakovaná, rozpracovaná = interval < 7 d, naučená = interval ≥ 7 d */
export type CardStatus = 'new' | 'learning' | 'learned';

export const CARD_STATUS_LABELS: Record<CardStatus, string> = {
  new: 'nová',
  learning: 'rozpracovaná',
  learned: 'naučená',
};

export function cardStatus(state: ReviewState | undefined): CardStatus {
  if (!state || (state.reps === 0 && state.lapses === 0 && !state.lastReviewedAt)) return 'new';
  return state.intervalDays >= LEARNED_INTERVAL_DAYS ? 'learned' : 'learning';
}

export interface StatusBreakdown {
  total: number;
  new: number;
  learning: number;
  learned: number;
}

/** Spočítá rozpad stavů pro seznam karet (stavy podle cardId). */
export function statusBreakdown(cardIds: readonly string[], states: ReadonlyMap<string, ReviewState>): StatusBreakdown {
  const result: StatusBreakdown = { total: cardIds.length, new: 0, learning: 0, learned: 0 };
  for (const id of cardIds) result[cardStatus(states.get(id))]++;
  return result;
}

/** Připravenost = naučené / všechny × 100, zaokrouhleno. Bez karet 0 %. */
export function readinessPercent(b: Pick<StatusBreakdown, 'total' | 'learned'>): number {
  if (b.total === 0) return 0;
  return Math.round((b.learned / b.total) * 100);
}
