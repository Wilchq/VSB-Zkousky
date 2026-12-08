/** Dotazy nad mapou (čisté funkce): sousedé, hledání, filtry, karty k uzlu, uzly „na zkoušku“, barvy skupin. */
import type { MapEdgeType, SectionMark, SectionPriority } from '../model';
import { effectivePriorities, noteSections, placeSectionMarks } from '../sections';
import { normalizeForSearch } from '../normalize';
import { PALETTE_KEYS, type PaletteKey } from '../palette';
import type { GraphEdge, GraphNode, MapGraph } from './graph';

export interface Neighbor {
  node: GraphNode;
  edge: GraphEdge;
  /** Vazba vede z vybraného uzlu (out), nebo do něj (in). */
  direction: 'out' | 'in';
}

/** Sousední uzly s typem vazby (nejdřív hierarchie, pak podle názvu). */
export function neighbors(graph: MapGraph, id: string): Neighbor[] {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const order: Record<MapEdgeType, number> = { contains: 0, prerequisite: 1, leadsTo: 2, example: 3, contrast: 4, related: 5 };
  const out: Neighbor[] = [];
  for (const edge of graph.edges) {
    if (edge.from === id && byId.has(edge.to)) out.push({ node: byId.get(edge.to)!, edge, direction: 'out' });
    else if (edge.to === id && byId.has(edge.from)) out.push({ node: byId.get(edge.from)!, edge, direction: 'in' });
  }
  return out.sort((a, b) => order[a.edge.type] - order[b.edge.type] || a.node.title.localeCompare(b.node.title, 'cs'));
}

/** Id uzlu a všech sousedů (zvýraznění při najetí). */
export function neighborhood(graph: MapGraph, id: string): Set<string> {
  const set = new Set([id]);
  for (const e of graph.edges) {
    if (e.from === id) set.add(e.to);
    if (e.to === id) set.add(e.from);
  }
  return set;
}

/** Hledání uzlu podle názvu (bez diakritiky); nejdřív začátek názvu, pak výskyt kdekoli, pak popis. */
export function searchNodes(nodes: readonly GraphNode[], query: string, limit = 12): GraphNode[] {
  const q = normalizeForSearch(query);
  if (!q) return [];
  const scored: { node: GraphNode; score: number }[] = [];
  for (const node of nodes) {
    const title = normalizeForSearch(node.title);
    const score = title.startsWith(q) ? 0 : title.includes(q) ? 1 : node.description && normalizeForSearch(node.description).includes(q) ? 2 : -1;
    if (score >= 0) scored.push({ node, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.node.title.length - b.node.title.length || a.node.title.localeCompare(b.node.title, 'cs'))
    .slice(0, limit)
    .map((s) => s.node);
}

/** Barva skupiny (okruhu) z palety podle pořadí okruhů. */
export function groupColors(topics: readonly { id: string; order: number }[], start: PaletteKey = 'indigo'): Map<string, PaletteKey> {
  const offset = Math.max(0, PALETTE_KEYS.indexOf(start));
  return new Map([...topics].sort((a, b) => a.order - b.order).map((t, i) => [t.id, PALETTE_KEYS[(offset + i + 1) % PALETTE_KEYS.length]]));
}

export interface CardText {
  id: string;
  question: string;
  answer?: string;
  lessonId?: string;
}

/**
 * Karty k uzlu: u lekce karty lekce, jinak karty, v jejichž otázce nebo odpovědi je název uzlu
 * (bez diakritiky, aspoň 3 znaky); u pojmu z lekce nejdřív karty té lekce.
 */
export function cardsForNode<C extends CardText>(node: GraphNode, cards: readonly C[], limit = 8): C[] {
  if (node.kind === 'subject' || node.kind === 'topic') return [];
  const lessonId = node.link?.kind === 'lesson' ? node.link.lessonId : undefined;
  if (node.kind === 'lesson') return cards.filter((c) => c.lessonId === lessonId).slice(0, limit);
  const term = normalizeForSearch(node.title);
  if (term.length < 3) return [];
  const matches = cards.filter((c) => normalizeForSearch(`${c.question} ${c.answer ?? ''}`).includes(term));
  return matches.sort((a, b) => Number(b.lessonId === lessonId && !!lessonId) - Number(a.lessonId === lessonId && !!lessonId)).slice(0, limit);
}

/**
 * Uzly navázané na sekci „Na zkoušku“: uzel s odkazem na poznámku (celá poznámka nebo nadpis), jehož
 * sekce má (i zděděnou) prioritu „exam“. `priorities`: noteId → slug ('' = poznámka) → priorita.
 */
export function examNodeIds(nodes: readonly GraphNode[], priorities: ReadonlyMap<string, ReadonlyMap<string, SectionPriority | null>>): Set<string> {
  const out = new Set<string>();
  for (const n of nodes) {
    if (n.link?.kind !== 'note') continue;
    const note = priorities.get(n.link.noteId);
    if (!note) continue;
    const slug = n.link.slug ?? '';
    if (note.get(slug) === 'exam' || (slug === '' && [...note.values()].some((p) => p === 'exam'))) out.add(n.id);
  }
  return out;
}

/** Uzly v okruhu (skupině); kořen předmětu zůstává vždy. */
export function inGroup(node: GraphNode, topicId: string | null): boolean {
  return topicId === null || node.kind === 'subject' || node.topicId === topicId;
}

/** Priority sekcí poznámek pro mapu: noteId → slug ('' = poznámka) → výsledná priorita (i zděděná). */
export function notePriorities(
  notes: readonly { id: string; title: string; content: string }[],
  marks: readonly SectionMark[],
): Map<string, Map<string, SectionPriority | null>> {
  const byNote = new Map<string, SectionMark[]>();
  for (const m of marks) byNote.set(m.noteId, [...(byNote.get(m.noteId) ?? []), m]);
  const out = new Map<string, Map<string, SectionPriority | null>>();
  for (const note of notes) {
    const noteMarks = byNote.get(note.id);
    if (!noteMarks) continue;
    const sections = noteSections(note);
    const effective = effectivePriorities(sections, placeSectionMarks(sections, noteMarks).own);
    const bySlug = new Map<string, SectionPriority | null>();
    for (const sec of sections) if (!bySlug.has(sec.slug) || effective.get(sec.key) === 'exam') bySlug.set(sec.slug, effective.get(sec.key) ?? null);
    out.set(note.id, bySlug);
  }
  return out;
}

/** Kotva sekce ve skriptech pro odkaz na poznámku (+ nadpis) – parametr ?sekce= stránky skript. */
export function scriptSectionAnchor(note: { id: string; title: string; content: string }, slug: string | undefined): string {
  const sections = noteSections(note);
  return (slug ? sections.find((s) => s.slug === slug) : undefined)?.key ?? sections[0].key;
}
