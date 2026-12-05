import { lessonTexts } from '../images';
import type { LearningStyle, LessonBlock, LessonContent } from '../model';

/** Odhad času lekce (zadání v3, sekce 6.3). */

export const STYLE_PACE: Record<LearningStyle, { wordsPerMinute: number; block: number; step: number }> = {
  porozumeni: { wordsPerMinute: 150, block: 1.5, step: 0.5 },
  pamet: { wordsPerMinute: 200, block: 0.5, step: 0.3 },
  mix: { wordsPerMinute: 175, block: 1, step: 0.4 },
};

const INTERACTIVE: ReadonlySet<LessonBlock['type']> = new Set(['estimate', 'why', 'check', 'ownWords', 'steps', 'task']);

export function isInteractiveBlock(block: LessonBlock): boolean {
  return INTERACTIVE.has(block.type);
}

/** Počet slov v Markdownu (bez obrázků, odkazů v závorkách a vzorců). */
export function countWords(markdown: string): number {
  const text = markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\$\$[\s\S]*?\$\$/g, ' x ')
    .replace(/\$[^$\n]+\$/g, ' x ')
    .replace(/\]\([^)]*\)/g, ' ')
    .replace(/[#*_`>|[\]()-]/g, ' ');
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Odhad v minutách: `minutes` z lekce, jinak slova / rychlost + bloky; nahoru na celé minuty, nejméně 2. */
export function estimateMinutes(lesson: Pick<LessonContent, 'minutes' | 'goals' | 'reason' | 'pages'>, style: LearningStyle): number {
  if (lesson.minutes !== undefined) return lesson.minutes;
  const pace = STYLE_PACE[style];
  const words = lessonTexts(lesson).reduce((n, t) => n + countWords(t), 0);
  let minutes = words / pace.wordsPerMinute;
  for (const page of lesson.pages) {
    for (const block of page.blocks) {
      if (isInteractiveBlock(block)) minutes += pace.block;
      if (block.type === 'steps') minutes += block.steps.length * pace.step;
    }
  }
  return Math.max(2, Math.ceil(minutes - 1e-9));
}

/**
 * Zbývající minuty lekce: dokončená 0, rozečtená poměrně podle zbývajících stránek obsahu
 * (`pageIndex` = index stránky, kde uživatel je), nepřečtená celý odhad.
 */
export function remainingLessonMinutes(estimate: number, pageCount: number, status: 'unread' | 'reading' | 'done', pageIndex = 0): number {
  if (status === 'done') return 0;
  if (status === 'unread' || pageCount <= 0) return estimate;
  const left = Math.max(0, pageCount - Math.max(0, pageIndex));
  return Math.ceil((estimate * left) / pageCount);
}

/** „12 min“, „1 h 40 min“, „2 h“. */
export function formatMinutes(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (h === 0) return `${rest} min`;
  return rest === 0 ? `${h} h` : `${h} h ${rest} min`;
}
