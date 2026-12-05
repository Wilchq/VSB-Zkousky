import type { LessonBlock, LessonContent } from '../model';
import { findCycle } from './graph';

/**
 * Kontrola lekce v editoru stejnými pravidly jako import (zadání v3, sekce 4.4–4.5).
 * Čistá funkce – vrací chyby s cestou k poli, aby je editor ukázal u pole.
 */

export const LESSON_EDIT_LIMITS = { pagesPerLesson: 30, blocksPerPage: 20, goals: 6, steps: [2, 15], options: [2, 6], points: 10, terms: 30, minutes: [3, 60] } as const;
const ID = /^[a-z0-9-]+$/;

export interface LessonIssue {
  /** Cesta k poli: `title`, `goals`, `pages.2.id`, `pages.0.blocks.1.question` … */
  path: string;
  message: string;
}

const blank = (s: string | undefined) => !s?.trim();

function blockIssues(block: LessonBlock, pageIds: ReadonlySet<string>, add: (field: string, message: string) => void) {
  const need = (field: string, value: string | undefined, label: string) => {
    if (blank(value)) add(field, `Vyplň ${label}.`);
  };
  const [minOpt, maxOpt] = LESSON_EDIT_LIMITS.options;
  const checkOptions = (options: string[]) => {
    if (options.length < minOpt || options.length > maxOpt) add('options', `Možností musí být ${minOpt}–${maxOpt} (je ${options.length}).`);
    if (options.some((o) => blank(o))) add('options', 'Možnosti nesmí být prázdné.');
    const trimmed = options.map((o) => o.trim());
    if (new Set(trimmed).size !== trimmed.length) add('options', 'Možnosti se nesmí opakovat.');
  };
  switch (block.type) {
    case 'text':
    case 'mnemonic':
    case 'hook':
      need('content', block.content, 'text');
      break;
    case 'estimate':
      need('question', block.question, 'otázku');
      need('reveal', block.reveal, 'odhalení');
      if (block.options) {
        if (block.options.length < minOpt || block.options.length > maxOpt) add('options', `Možností musí být ${minOpt}–${maxOpt} (je ${block.options.length}).`);
        if (block.options.some((o) => blank(o))) add('options', 'Možnosti nesmí být prázdné.');
      }
      break;
    case 'why':
      need('question', block.question, 'otázku');
      need('answer', block.answer, 'odpověď');
      break;
    case 'check':
      need('question', block.question, 'otázku');
      need('explanation', block.explanation, 'vysvětlení');
      if (block.kind === 'mcq') {
        checkOptions(block.options);
        if (!Number.isInteger(block.correctIndex) || block.correctIndex < 0 || block.correctIndex >= block.options.length) add('correctIndex', 'Vyber správnou možnost.');
      }
      if (block.kind === 'open') need('answer', block.answer, 'vzorovou odpověď');
      break;
    case 'ownWords':
      need('prompt', block.prompt, 'zadání');
      need('model', block.model, 'vzor');
      break;
    case 'task':
      need('prompt', block.prompt, 'zadání');
      need('solution', block.solution, 'řešení');
      break;
    case 'steps': {
      const [min, max] = LESSON_EDIT_LIMITS.steps;
      if (block.steps.length < min || block.steps.length > max) add('steps', `Kroků musí být ${min}–${max} (je ${block.steps.length}).`);
      if (block.steps.some((s) => blank(s.content) || blank(s.why))) add('steps', 'Každý krok potřebuje obsah i zdůvodnění.');
      break;
    }
    case 'expand':
      need('title', block.title, 'nadpis');
      need('content', block.content, 'obsah');
      break;
    case 'summary':
      if (block.points.length < 1 || block.points.length > LESSON_EDIT_LIMITS.points) add('points', `Bodů musí být 1–${LESSON_EDIT_LIMITS.points} (je ${block.points.length}).`);
      if (block.points.some((p) => blank(p))) add('points', 'Body nesmí být prázdné.');
      break;
    case 'terms':
      if (block.terms.length < 1 || block.terms.length > LESSON_EDIT_LIMITS.terms) add('terms', `Pojmů musí být 1–${LESSON_EDIT_LIMITS.terms} (je ${block.terms.length}).`);
      if (block.terms.some((t) => blank(t.term) || blank(t.meaning))) add('terms', 'Každý pojem potřebuje název i význam.');
      for (const t of block.terms) if (t.pageId && !pageIds.has(t.pageId)) add('terms', `Stránka „${t.pageId}“ u pojmu „${t.term}“ v lekci není.`);
      break;
  }
}

export function validateLessonContent(lesson: LessonContent): LessonIssue[] {
  const issues: LessonIssue[] = [];
  const add = (path: string, message: string) => issues.push({ path, message });
  if (blank(lesson.title)) add('title', 'Vyplň název lekce.');
  if (lesson.goals.length < 1 || lesson.goals.length > LESSON_EDIT_LIMITS.goals) add('goals', `Cílů musí být 1–${LESSON_EDIT_LIMITS.goals} (je ${lesson.goals.length}).`);
  else if (lesson.goals.some((g) => blank(g))) add('goals', 'Cíle nesmí být prázdné.');
  const [minMin, maxMin] = LESSON_EDIT_LIMITS.minutes;
  if (lesson.minutes !== undefined && (!Number.isInteger(lesson.minutes) || lesson.minutes < minMin || lesson.minutes > maxMin)) {
    add('minutes', `Minuty musí být celé číslo ${minMin}–${maxMin}.`);
  }
  if (lesson.pages.length < 1) add('pages', 'Lekce potřebuje aspoň jednu stránku.');
  if (lesson.pages.length > LESSON_EDIT_LIMITS.pagesPerLesson) add('pages', `Lekce má ${lesson.pages.length} stránek – nejvýš ${LESSON_EDIT_LIMITS.pagesPerLesson}, rozděl ji na víc lekcí.`);

  const pageIds = new Set<string>();
  const blockIds = new Set<string>();
  lesson.pages.forEach((page, i) => {
    if (!ID.test(page.id)) add(`pages.${i}.id`, 'Id stránky smí mít jen malá písmena bez diakritiky, číslice a pomlčky.');
    else if (pageIds.has(page.id)) add(`pages.${i}.id`, `Id stránky „${page.id}“ je v lekci dvakrát.`);
    pageIds.add(page.id);
  });
  lesson.pages.forEach((page, i) => {
    if (page.blocks.length < 1) add(`pages.${i}.blocks`, 'Stránka potřebuje aspoň jeden blok.');
    if (page.blocks.length > LESSON_EDIT_LIMITS.blocksPerPage) add(`pages.${i}.blocks`, `Stránka má ${page.blocks.length} bloků – nejvýš ${LESSON_EDIT_LIMITS.blocksPerPage}, rozděl ji.`);
    page.blocks.forEach((block, j) => {
      const base = `pages.${i}.blocks.${j}`;
      if (block.id !== undefined) {
        if (!ID.test(block.id)) add(`${base}.id`, 'Id bloku smí mít jen malá písmena bez diakritiky, číslice a pomlčky.');
        else if (blockIds.has(block.id)) add(`${base}.id`, `Id bloku „${block.id}“ je v lekci dvakrát.`);
        blockIds.add(block.id);
      }
      blockIssues(block, pageIds, (field, message) => add(`${base}.${field}`, message));
    });
  });
  return issues;
}

/** Chyby na dané cestě nebo pod ní (např. všechny chyby stránky 2). */
export function issuesAt(issues: readonly LessonIssue[], prefix: string): LessonIssue[] {
  return issues.filter((i) => i.path === prefix || i.path.startsWith(`${prefix}.`));
}

/**
 * Lekce, které jde zvolit jako předpoklad, aniž by vznikl kruh: vynechá samotnou lekci
 * a lekce, které (i nepřímo) mají tuhle lekci jako předpoklad.
 */
export function allowedPrerequisites(lessonId: string, lessons: readonly { id: string; prerequisites: readonly string[] }[]): Set<string> {
  const allowed = new Set<string>();
  for (const candidate of lessons) {
    if (candidate.id === lessonId) continue;
    const edges = new Map(lessons.map((l) => [l.id, [...l.prerequisites]]));
    edges.set(lessonId, [...(edges.get(lessonId) ?? []).filter((p) => p !== candidate.id), candidate.id]);
    if (!findCycle(edges)) allowed.add(candidate.id);
  }
  return allowed;
}
