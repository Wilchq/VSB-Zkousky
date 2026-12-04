/**
 * Skripta: všechny poznámky předmětu jako jeden souvislý text. Okruh = kapitola, poznámka = podkapitola,
 * nadpisy ## a ### z Markdownu pod tím. Čisté funkce bez Reactu a Dexie.
 */
import { extractHeadings, headingId } from './toc';

export interface ScriptNoteInput {
  id: string;
  title: string;
  content: string;
  sourceKey?: string;
}

export interface ScriptTopicInput {
  id: string;
  name: string;
  order: number;
}

/** Položka obsahu: 0 = okruh, 1 = poznámka, 2 a 3 = nadpisy v poznámce. */
export interface ScriptTocEntry {
  /** Id kotvy v dokumentu (stejné ve vykreslení i v obsahu). */
  id: string;
  text: string;
  level: 0 | 1 | 2 | 3;
  topicId: string;
  /** Poznámka, do které položka patří (u okruhu chybí). */
  noteId?: string;
}

export interface ScriptSection<N extends ScriptNoteInput = ScriptNoteInput> {
  note: N;
  /** Kotva nadpisu poznámky. */
  anchor: string;
  /** Prefix kotev nadpisů v Markdownu poznámky. */
  headingPrefix: string;
  headings: ScriptTocEntry[];
}

export interface ScriptChapter<N extends ScriptNoteInput = ScriptNoteInput> {
  topic: ScriptTopicInput;
  anchor: string;
  sections: ScriptSection<N>[];
}

export const topicAnchor = (topicId: string) => `t-${topicId}`;
export const noteAnchor = (noteId: string) => `note-${noteId}`;
export const noteHeadingPrefix = (noteId: string) => `n-${noteId}`;

/**
 * Pořadí poznámek v okruhu: importované podle svého id (`zgeo-p03-2` před `zgeo-p03-10`, tedy
 * v pořadí, v jakém je AI napsala), ručně psané (bez id) za nimi podle názvu.
 */
export function compareScriptNotes(a: ScriptNoteInput, b: ScriptNoteInput): number {
  if (a.sourceKey && b.sourceKey) {
    const byKey = a.sourceKey.localeCompare(b.sourceKey, 'cs', { numeric: true });
    if (byKey !== 0) return byKey;
  } else if (a.sourceKey || b.sourceKey) {
    return a.sourceKey ? -1 : 1;
  }
  return a.title.localeCompare(b.title, 'cs', { numeric: true });
}

/** Kapitoly skript: okruhy podle `order`, poznámky podle `compareScriptNotes`, okruhy bez poznámek vynechá. */
export function buildScript<N extends ScriptNoteInput>(topics: readonly ScriptTopicInput[], notes: ReadonlyMap<string, readonly N[]>): ScriptChapter<N>[] {
  return [...topics]
    .sort((a, b) => a.order - b.order)
    .flatMap((topic) => {
      const list = [...(notes.get(topic.id) ?? [])].sort(compareScriptNotes);
      if (list.length === 0) return [];
      const sections = list.map((note) => {
        const prefix = noteHeadingPrefix(note.id);
        return {
          note,
          anchor: noteAnchor(note.id),
          headingPrefix: prefix,
          headings: extractHeadings(note.content).map((h) => ({
            id: headingId(prefix, h.line),
            text: h.text,
            level: h.level,
            topicId: topic.id,
            noteId: note.id,
          })),
        };
      });
      return [{ topic, anchor: topicAnchor(topic.id), sections }];
    });
}

/** Celý obsah skript v pořadí dokumentu (okruh, jeho poznámky a jejich nadpisy). */
export function scriptToc(chapters: readonly ScriptChapter[]): ScriptTocEntry[] {
  return chapters.flatMap((ch) => [
    { id: ch.anchor, text: ch.topic.name, level: 0 as const, topicId: ch.topic.id },
    ...ch.sections.flatMap((s) => [{ id: s.anchor, text: s.note.title, level: 1 as const, topicId: ch.topic.id, noteId: s.note.id }, ...s.headings]),
  ]);
}

/**
 * Uložená pozice čtení → existující položka obsahu. Když nadpis po úpravě poznámky zmizel (kotvy nadpisů
 * jsou podle řádku), vrátí aspoň jeho poznámku; když zmizela i ta, vrátí null.
 */
export function resolveScriptPosition(position: string | undefined, toc: readonly ScriptTocEntry[]): ScriptTocEntry | null {
  if (!position) return null;
  const exact = toc.find((e) => e.id === position);
  if (exact) return exact;
  const m = position.match(/^n-(.+)-l\d+$/);
  return m ? (toc.find((e) => e.id === noteAnchor(m[1])) ?? null) : null;
}

/** Kam vede „Pokračovat ve čtení“ – null, když čtení ještě nezačalo (pozice chybí nebo je na úplném začátku). */
export function continueTarget(position: string | undefined, toc: readonly ScriptTocEntry[]): ScriptTocEntry | null {
  const entry = resolveScriptPosition(position, toc);
  if (!entry) return null;
  const index = toc.indexOf(entry);
  // První okruh a jeho první poznámka = začátek skript, není kam pokračovat.
  return index <= 1 ? null : entry;
}

/** Popis místa pro tlačítko „Pokračovat“: „Okruh › Poznámka › Nadpis“. */
export function positionLabel(entry: ScriptTocEntry, toc: readonly ScriptTocEntry[]): string {
  const topic = toc.find((e) => e.level === 0 && e.topicId === entry.topicId);
  const note = entry.noteId ? toc.find((e) => e.level === 1 && e.noteId === entry.noteId) : undefined;
  const parts = [topic?.text, note?.text, entry.level >= 2 ? entry.text : undefined].filter((p): p is string => !!p);
  return [...new Set(parts)].join(' › ');
}

/**
 * Odhad výšky nevykreslené poznámky v px (aby posuvník neskákal): řádky textu, tabulky a obrázky.
 * Nemusí být přesný – poznámka se vykreslí s velkým předstihem, než na ni čtenář dojede.
 */
export function estimateSectionHeight(content: string, charsPerLine = 72, lineHeight = 29, imageHeight = 420): number {
  const images = content.match(/!\[[^\]]*\]\([^)]*\)/g)?.length ?? 0;
  const text = content.replace(/!\[[^\]]*\]\([^)]*\)/g, '');
  const lines = text.split('\n').reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / charsPerLine)), 0);
  return Math.max(lineHeight * 2, Math.round(lines * lineHeight * 0.85) + images * imageHeight);
}
