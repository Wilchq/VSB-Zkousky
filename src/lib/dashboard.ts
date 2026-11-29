import type { StudyDay } from './model';

/**
 * Předměty podle data zkoušky: nejdřív nadcházející (nejbližší první), pak proběhlé
 * (nejčerstvější první), nakonec předměty bez data (podle názvu).
 */
export function sortByExamDate<T extends { name: string; examDate?: string }>(subjects: readonly T[], today: StudyDay): T[] {
  const group = (s: T) => (!s.examDate ? 2 : s.examDate < today ? 1 : 0);
  return [...subjects].sort((a, b) => {
    const ga = group(a);
    const gb = group(b);
    if (ga !== gb) return ga - gb;
    if (ga === 0) return a.examDate!.localeCompare(b.examDate!) || a.name.localeCompare(b.name, 'cs');
    if (ga === 1) return b.examDate!.localeCompare(a.examDate!) || a.name.localeCompare(b.name, 'cs');
    return a.name.localeCompare(b.name, 'cs');
  });
}
