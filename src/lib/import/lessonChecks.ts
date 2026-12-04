import { findCycle } from '../lesson/graph';
import type { ImportFile, ImportLesson } from './format';

/**
 * Kontroly lekcí napříč souborem (zadání v3, sekce 4.5): odkazy, cykly v předpokladech,
 * pořadí v cestě a stránky u karet. Unikátnost id řeší duplicateIdErrors v parse.ts.
 */
export interface LessonIssues {
  errors: string[];
  warnings: string[];
}

interface LessonEntry {
  lesson: ImportLesson;
  where: string;
  /** Pořadí v cestě učení (okruhy a lekce v pořadí souboru). */
  index: number;
}

export const MISSING_LESSON_HINT = 'pokud lekce v aplikaci je, vazba se zachová, jinak se vynechá';
export const missingLessonMessage = (what: string, id: string) => `${what} "${id}" v balíčku není – ${MISSING_LESSON_HINT}`;

/** Varování o chybějící lekci z kontroly souboru – v aplikaci ho nahradí přesné varování plánu sloučení. */
export const isMissingLessonWarning = (warning: string) => warning.includes(MISSING_LESSON_HINT);

export function lessonFileIssues(file: ImportFile): LessonIssues {
  const errors: string[] = [];
  const warnings: string[] = [];
  const lessons = new Map<string, LessonEntry>();
  let index = 0;
  file.okruhy.forEach((topic, i) => {
    (topic.lekce ?? []).forEach((lesson, j) => {
      if (!lessons.has(lesson.id)) lessons.set(lesson.id, { lesson, where: `Okruh ${i + 1} („${topic.nazev}“), lekce ${j + 1} („${lesson.nazev}“)`, index: index++ });
    });
  });

  for (const { lesson, where, index: at } of lessons.values()) {
    for (const pre of lesson.predpoklady ?? []) {
      const target = lessons.get(pre);
      if (!target) warnings.push(`${where}: ${missingLessonMessage('předpoklad', pre)}.`);
      else if (target.index > at) warnings.push(`${where}: lekce "${lesson.id}" je v cestě před svým předpokladem "${pre}".`);
    }
    for (const next of lesson.navaznosti ?? []) {
      if (!lessons.has(next)) warnings.push(`${where}: ${missingLessonMessage('návaznost', next)}.`);
    }
  }

  const edges = new Map([...lessons.values()].map(({ lesson }) => [lesson.id, (lesson.predpoklady ?? []).filter((p) => lessons.has(p))]));
  const cycle = findCycle(edges);
  if (cycle) errors.push(`Předpoklady tvoří kruh: ${cycle.join(' → ')}.`);

  file.okruhy.forEach((topic, i) => {
    (topic.karty ?? []).forEach((card, j) => {
      if (!card.lekce) return;
      const where = `Okruh ${i + 1} („${topic.nazev}“), karta ${j + 1}`;
      const target = lessons.get(card.lekce);
      if (!target) {
        warnings.push(`${where}: ${missingLessonMessage('lekce', card.lekce)}.`);
        return;
      }
      if (card.stranka && !target.lesson.stranky.some((p) => p.id === card.stranka)) {
        errors.push(`${where}: stránka "${card.stranka}" v lekci "${card.lekce}" není.`);
      }
    });
  });
  return { errors, warnings };
}
