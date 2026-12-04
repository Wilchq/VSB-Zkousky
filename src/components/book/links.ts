import type { LearningStyle } from '../../lib/model';

/** Texty a odkazy Učebnice sdílené mezi komponentami. */

export const LEARNING_STYLE_HINTS: Record<LearningStyle, string> = {
  porozumeni: 'Výklad od logiky a odvození, hodně otázek na porozumění, méně karet.',
  pamet: 'Krátký výklad, pomůcky a hlavní práce v kartách a opakování.',
  mix: 'Podle povahy jednotlivých částí látky.',
};

export function lessonUrl(subjectId: string, lessonId: string, page?: number): string {
  return `/book/${subjectId}/lessons/${lessonId}${page ? `?page=${page}` : ''}`;
}
