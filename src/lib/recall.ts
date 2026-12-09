/**
 * Režim zakrytí (aktivní vybavování) ve skriptech: co se zakrývá, jednotky „Umím / Ještě ne“ a souhrn.
 * Čisté funkce bez Reactu a Dexie.
 */
import type { SectionPriority, SectionRecall, SectionState } from './model';
import { hasClozeMarks } from './markdownCloze';
import { anchorSectionRows, type NoteSectionInfo, type SectionMarkUpdate } from './sections';

/** Co se v textu zakrývá: místa `{{…}}`, nebo (u starého textu bez nich) tučné pojmy a tabulky kromě 1. sloupce. */
export type CoverStrategy = 'cloze' | 'fallback';

export function coverStrategy(markdown: string): CoverStrategy {
  return hasClozeMarks(markdown) ? 'cloze' : 'fallback';
}

/** CSS selektor zakrývaných prvků ve vykresleném Markdownu (vzorce a nadpisy boxů se nezakrývají). */
export const COVER_SELECTORS: Record<CoverStrategy, string> = {
  cloze: '.md-cloze',
  fallback: 'strong:not(.md-callout-title strong), td:not(:first-child)',
};

/**
 * Jednotky, u kterých se hodnotí „Umím / Ještě ne“: nadpisy ## (jsou-li), jinak ###, jinak celá poznámka.
 * Vstup = sekce jedné poznámky (noteSections).
 */
export function recallUnits(sections: readonly NoteSectionInfo[]): NoteSectionInfo[] {
  const h2 = sections.filter((s) => s.level === 2);
  if (h2.length) return h2;
  const h3 = sections.filter((s) => s.level === 3);
  if (h3.length) return h3;
  return sections.filter((s) => s.level === 1);
}

/** Stavy sekcí poznámky po ukotvení podle nadpisu (klíč sekce → stav) a změny k uložení. */
export function placeSectionStates(
  sections: readonly NoteSectionInfo[],
  states: readonly SectionState[],
): { status: Map<string, SectionRecall>; updates: SectionMarkUpdate[] } {
  const { matched, updates } = anchorSectionRows(sections, states);
  const status = new Map<string, SectionRecall>();
  // Při více řádcích na stejnou sekci platí nejnovější.
  for (const st of [...states].sort((a, b) => a.updatedAt - b.updatedAt)) {
    const s = matched.get(st.id);
    if (s) status.set(s.key, st.status);
  }
  return { status, updates };
}

export interface RecallSummary {
  known: number;
  notYet: number;
  total: number;
  /** Počítají se jen sekce na zkoušku (některá je označená), jinak všechny kromě „Nepotřebuju“. */
  examOnly: boolean;
}

/** Souhrn „Umím 40 z 106 sekcí na zkoušku“. */
export function recallSummary(
  units: readonly NoteSectionInfo[],
  status: ReadonlyMap<string, SectionRecall>,
  effective: ReadonlyMap<string, SectionPriority | null>,
): RecallSummary {
  const examOnly = units.some((u) => effective.get(u.key) === 'exam');
  const counted = units.filter((u) => (examOnly ? effective.get(u.key) === 'exam' : effective.get(u.key) !== 'skip'));
  let known = 0;
  let notYet = 0;
  for (const u of counted) {
    const s = status.get(u.key);
    if (s === 'known') known++;
    else if (s === 'notYet') notYet++;
  }
  return { known, notYet, total: counted.length, examOnly };
}
