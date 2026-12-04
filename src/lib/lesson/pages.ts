import { extractHeadings } from '../toc';
import type { LessonBlock, LessonPage } from '../model';

/**
 * Stránky čtečky: 1 = úvodní stránka, 2 … n+1 = stránky obsahu, n+2 = Konec lekce
 * (zadání v3, sekce 3.5). Číslo v URL (?page=N) je číslo stránky čtečky od 1.
 */

export type ReaderPage = { kind: 'intro' } | { kind: 'content'; index: number } | { kind: 'end' };

export function readerPageCount(contentPages: number): number {
  return contentPages + 2;
}

/** Stránka čtečky podle čísla od 1 (mimo rozsah se ořízne). */
export function readerPageAt(pageNumber: number, contentPages: number): ReaderPage {
  const n = clampPage(pageNumber, contentPages);
  if (n === 1) return { kind: 'intro' };
  if (n === contentPages + 2) return { kind: 'end' };
  return { kind: 'content', index: n - 2 };
}

export function clampPage(pageNumber: number, contentPages: number): number {
  if (!Number.isFinite(pageNumber)) return 1;
  return Math.min(Math.max(1, Math.trunc(pageNumber)), readerPageCount(contentPages));
}

/** Číslo stránky z parametru URL; neplatný nebo chybějící → null. */
export function parsePageParam(value: string | null): number | null {
  if (!value || !/^\d+$/.test(value)) return null;
  return Number(value);
}

/**
 * Kde pokračovat: stránka s `lastPageId`. Když stránka mezitím zmizela, nejbližší podle
 * původního pořadí (`lastPageIndex`), jinak úvod.
 */
export function resumePage(pages: readonly Pick<LessonPage, 'id'>[], lastPageId: string | undefined, lastPageIndex?: number): number {
  if (lastPageId === undefined) return 1;
  if (lastPageId === 'konec') return readerPageCount(pages.length);
  const index = pages.findIndex((p) => p.id === lastPageId);
  if (index >= 0) return index + 2;
  if (lastPageIndex !== undefined && pages.length > 0) return Math.min(lastPageIndex, pages.length - 1) + 2;
  return 1;
}

/** Id pro uložení místa: id stránky obsahu, „uvod“ nebo „konec“. */
export function pageIdForProgress(page: ReaderPage, pages: readonly Pick<LessonPage, 'id'>[]): string {
  if (page.kind === 'intro') return 'uvod';
  if (page.kind === 'end') return 'konec';
  return pages[page.index]?.id ?? 'uvod';
}

/** Nadpis stránky: vlastní, jinak první nadpis ## v textu, jinak „Stránka N“ (N = pořadí stránky obsahu od 1). */
export function pageTitle(page: LessonPage, index: number): string {
  if (page.title?.trim()) return page.title.trim();
  for (const block of page.blocks) {
    if (block.type !== 'text') continue;
    const heading = extractHeadings(block.content).find((h) => h.level === 2);
    if (heading) return heading.text;
  }
  return `Stránka ${index + 1}`;
}

/** Klíč odpovědi bloku: id bloku, jinak `<id stránky>-b<index>` (zadání v3, sekce 7.3). */
export function blockKey(page: Pick<LessonPage, 'id'>, blockIndex: number, block: Pick<LessonBlock, 'id'>): string {
  return block.id ?? `${page.id}-b${blockIndex}`;
}
