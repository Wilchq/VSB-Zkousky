/**
 * Vymezení látky na zkoušku: sekce poznámky (celá poznámka + každý nadpis ## a ###), ukotvení priorit
 * podle nadpisu, dědění priority do podsekcí a souhrn. Čisté funkce bez Reactu a Dexie.
 */
import { normalizeMath } from './markdown';
import type { SectionMark, SectionPriority } from './model';
import { noteAnchor, noteHeadingPrefix } from './script';
import { extractHeadings, headingId } from './toc';

export const SECTION_PRIORITIES: readonly { priority: SectionPriority; label: string; hint: string }[] = [
  { priority: 'exam', label: 'Na zkoušku', hint: 'Výrazně označit, počítá se do přípravy' },
  { priority: 'minor', label: 'Okrajově', hint: 'Bez označení' },
  { priority: 'skip', label: 'Nepotřebuju', hint: 'Ztlumit a sbalit' },
];

export function priorityLabel(priority: SectionPriority): string {
  return SECTION_PRIORITIES.find((p) => p.priority === priority)?.label ?? '';
}

/** Rychlost čtení při přípravě na zkoušku (slov za minutu) – jako výklad zaměřený na porozumění. */
export const EXAM_WORDS_PER_MINUTE = 150;

export interface NoteSectionInfo {
  /** Id kotvy v dokumentu – stejné jako v obsahu skript. */
  key: string;
  noteId: string;
  /** Slug nadpisu; '' = celá poznámka. */
  slug: string;
  /** Pořadí nadpisu v poznámce (od 0); -1 = celá poznámka. */
  index: number;
  level: 1 | 2 | 3;
  heading: string;
  /** Řádek nadpisu v (normalizovaném) Markdownu; 0 = celá poznámka. */
  line: number;
  /** Nadřazená sekce (### → předchozí ##, jinak poznámka). */
  parentKey: string | null;
  /** Počet slov vlastního textu sekce (bez podsekcí). */
  words: number;
}

/** Slug nadpisu: malá písmena bez diakritiky, slova spojená pomlčkou. */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function countWords(lines: readonly string[]): number {
  let words = 0;
  for (const line of lines) {
    const text = line.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/[#>*_`|~-]+/g, ' ');
    words += text.split(/\s+/).filter(Boolean).length;
  }
  return words;
}

/** Sekce jedné poznámky v pořadí čtení. */
export function noteSections(note: { id: string; title: string; content: string }): NoteSectionInfo[] {
  const lines = normalizeMath(note.content).split('\n');
  const headings = extractHeadings(note.content);
  const prefix = noteHeadingPrefix(note.id);
  const root = noteAnchor(note.id);
  const ownWords = (from: number, to: number) => countWords(lines.slice(from, to));
  const sections: NoteSectionInfo[] = [
    { key: root, noteId: note.id, slug: '', index: -1, level: 1, heading: note.title, line: 0, parentKey: null, words: ownWords(0, (headings[0]?.line ?? lines.length + 1) - 1) },
  ];
  let lastH2: string | null = null;
  headings.forEach((h, i) => {
    const key = headingId(prefix, h.line);
    const parentKey = h.level === 3 && lastH2 ? lastH2 : root;
    if (h.level === 2) lastH2 = key;
    const end = (headings[i + 1]?.line ?? lines.length + 1) - 1;
    sections.push({ key, noteId: note.id, slug: slugify(h.text), index: i, level: h.level, heading: h.text, line: h.line, parentKey, words: ownWords(h.line, end) });
  });
  return sections;
}

/** Změna priority sekce po ukotvení: nový nadpis / pořadí, nebo příznak „nenalezeno“. */
export interface SectionMarkUpdate {
  id: string;
  slug?: string;
  heading?: string;
  index?: number;
  lost: boolean;
}

/** Uložený řádek ukotvený k sekci podle nadpisu (priorita, stav vybavování). */
export interface AnchoredSectionRow {
  id: string;
  slug: string;
  heading: string;
  index: number;
  lost?: boolean;
}

/**
 * Přiřadí uložené řádky sekcím poznámky. Nadpis se hledá podle slugu (při více stejných nejbližší
 * k původnímu pořadí), přejmenovaný nadpis podle pořadí, pokud na jeho místě není jiný uložený nadpis.
 * Nenalezený řádek se nemaže, jen se označí jako ztracený (a vrátí se, když se nadpis vrátí).
 */
export function anchorSectionRows(sections: readonly NoteSectionInfo[], rows: readonly AnchoredSectionRow[]): { matched: Map<string, NoteSectionInfo>; updates: SectionMarkUpdate[] } {
  const updates: SectionMarkUpdate[] = [];
  const headings = sections.filter((s) => s.index >= 0);
  const claimed = new Set<string>();
  const matchedHeading = new Map<string, NoteSectionInfo>();
  const root = sections.find((s) => s.index < 0);

  const headingRows = rows.filter((m) => m.slug !== '');
  // 1) podle slugu
  for (const m of headingRows) {
    let best: NoteSectionInfo | undefined;
    for (const s of headings) {
      if (s.slug !== m.slug || claimed.has(s.key)) continue;
      if (!best || Math.abs(s.index - m.index) < Math.abs(best.index - m.index)) best = s;
    }
    if (best) {
      claimed.add(best.key);
      matchedHeading.set(m.id, best);
    }
  }
  // 2) přejmenovaný nadpis: stejné pořadí, pokud ho nezabral jiný řádek
  const slugsInUse = new Set(headingRows.map((m) => m.slug));
  for (const m of headingRows) {
    if (matchedHeading.has(m.id)) continue;
    const s = headings[m.index];
    if (s && !claimed.has(s.key) && !slugsInUse.has(s.slug)) {
      claimed.add(s.key);
      matchedHeading.set(m.id, s);
    }
  }

  const matched = new Map<string, NoteSectionInfo>();
  for (const m of rows) {
    const s = m.slug === '' ? root : matchedHeading.get(m.id);
    if (!s) {
      if (!m.lost) updates.push({ id: m.id, lost: true });
      continue;
    }
    matched.set(m.id, s);
    if (m.slug !== '' && (m.slug !== s.slug || m.heading !== s.heading || m.index !== s.index || m.lost)) {
      updates.push({ id: m.id, slug: s.slug, heading: s.heading, index: s.index, lost: false });
    } else if (m.lost) updates.push({ id: m.id, lost: false });
  }
  return { matched, updates };
}

/** Priority sekcí poznámky po ukotvení (anchorSectionRows) a změny k uložení. */
export function placeSectionMarks(
  sections: readonly NoteSectionInfo[],
  marks: readonly SectionMark[],
): { own: Map<string, SectionPriority>; updates: SectionMarkUpdate[] } {
  const { matched, updates } = anchorSectionRows(sections, marks);
  const own = new Map<string, SectionPriority>();
  for (const m of marks) {
    const s = matched.get(m.id);
    if (s) own.set(s.key, m.priority);
  }
  return { own, updates };
}

/** Výsledná priorita každé sekce: vlastní, jinak zděděná z nadřazené; bez priority = null („okrajově“). */
export function effectivePriorities(sections: readonly NoteSectionInfo[], own: ReadonlyMap<string, SectionPriority>): Map<string, SectionPriority | null> {
  const result = new Map<string, SectionPriority | null>();
  for (const s of sections) {
    const inherited = s.parentKey ? (result.get(s.parentKey) ?? null) : null;
    result.set(s.key, own.get(s.key) ?? inherited);
  }
  return result;
}

export interface ExamSummary {
  examSections: number;
  totalSections: number;
  examWords: number;
  /** Odhad čtení sekcí na zkoušku v minutách (zaokrouhleno nahoru). */
  examMinutes: number;
}

export function examSummary(sections: readonly NoteSectionInfo[], effective: ReadonlyMap<string, SectionPriority | null>): ExamSummary {
  let examSections = 0;
  let examWords = 0;
  for (const s of sections) {
    if (effective.get(s.key) !== 'exam') continue;
    examSections++;
    examWords += s.words;
  }
  return { examSections, totalSections: sections.length, examWords, examMinutes: Math.ceil(examWords / EXAM_WORDS_PER_MINUTE) };
}

/** Má poznámka něco na zkoušku (ona sama nebo některá její sekce)? */
export function noteHasExam(noteId: string, sections: readonly NoteSectionInfo[], effective: ReadonlyMap<string, SectionPriority | null>): boolean {
  return sections.some((s) => s.noteId === noteId && effective.get(s.key) === 'exam');
}
