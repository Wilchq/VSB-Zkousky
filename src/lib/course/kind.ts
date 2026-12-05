import type { Subject } from '../model';

/**
 * Oddělení kurzů od předmětů (čisté funkce). Kurzy se neukazují v Předmětech, Učebnici,
 * nejbližších zkouškách ani ve výběru předmětu u testu.
 */

export function isCourse(subject: Pick<Subject, 'kind'>): boolean {
  return subject.kind === 'course';
}

/** Jen předměty (bez kurzů). */
export function onlySubjects<T extends Pick<Subject, 'kind'>>(subjects: readonly T[]): T[] {
  return subjects.filter((s) => !isCourse(s));
}

/** Jen kurzy. */
export function onlyCourses<T extends Pick<Subject, 'kind'>>(subjects: readonly T[]): T[] {
  return subjects.filter(isCourse);
}

/** Jdou karty předmětu / kurzu do denního opakování? Kurz jen se zapnutým přepínačem (výchozí ano). */
export function inDailyReview(subject: Pick<Subject, 'kind' | 'course'>): boolean {
  return !isCourse(subject) || subject.course?.inReview !== false;
}

export type SubjectScope = 'subjects' | 'courses' | 'all';

export const SUBJECT_SCOPE_LABELS: Record<SubjectScope, string> = { subjects: 'Předměty', courses: 'Kurzy', all: 'Vše' };

/** Filtr statistik Předměty / Kurzy / Vše. */
export function inScope(subject: Pick<Subject, 'kind'>, scope: SubjectScope): boolean {
  return scope === 'all' || (scope === 'courses') === isCourse(subject);
}
