import type { PlanCounts } from './merge';
import { pluralWord } from '../plural';
import type { SubjectKind } from '../model';
import type { MapPlanCounts } from '../map/importPlan';
import { plural, WORDS } from '../plural';

const ADDED = { one: 'Přidána', few: 'Přidány', many: 'Přidáno' };
const UPDATED = { one: 'Aktualizována', few: 'Aktualizovány', many: 'Aktualizováno' };
const NEW_CARDS = { one: 'nová karta', few: 'nové karty', many: 'nových karet' };
const CARDS = { one: 'karta', few: 'karty', many: 'karet' };
const NEW_NOTES = { one: 'nová poznámka', few: 'nové poznámky', many: 'nových poznámek' };
const NEW_LESSONS = { one: 'nová lekce', few: 'nové lekce', many: 'nových lekcí' };
const LESSONS = { one: 'lekce', few: 'lekce', many: 'lekcí' };

/** „Přidáno 12 nových karet do předmětu Biologie“, „Aktualizovány 3 karty v předmětu …“ (u kurzu „do kurzu“). */
/** Náhled mapy: „přibude 12 uzlů a 30 vazeb · aktualizují se 2 uzly · beze změny 5“. */
export function describeMapPlan(m: MapPlanCounts): string {
  const parts: string[] = [];
  const add = [m.newNodes > 0 && plural(m.newNodes, WORDS.node), m.newEdges > 0 && plural(m.newEdges, WORDS.edge)].filter(Boolean);
  if (add.length) parts.push(`přibude ${add.join(' a ')}`);
  const upd = [m.updatedNodes > 0 && plural(m.updatedNodes, WORDS.node), m.updatedEdges > 0 && plural(m.updatedEdges, WORDS.edge)].filter(Boolean);
  if (upd.length) parts.push(`aktualizace: ${upd.join(' a ')}`);
  const same = m.unchangedNodes + m.unchangedEdges;
  if (same > 0) parts.push(`beze změny ${same}`);
  return parts.length ? parts.join(' · ') : 'nic';
}

export function describeImportResult(subjectName: string, t: PlanCounts, kind: SubjectKind = 'subject', map?: MapPlanCounts): string {
  const content = describeContentResult(subjectName, t, kind);
  if (!map || map.newNodes + map.newEdges + map.updatedNodes + map.updatedEdges === 0) return content;
  const list = (nodes: number, edges: number) => [nodes > 0 && plural(nodes, WORDS.node), edges > 0 && plural(edges, WORDS.edge)].filter(Boolean).join(' a ');
  const added = list(map.newNodes, map.newEdges);
  const updated = list(map.updatedNodes, map.updatedEdges);
  const mapText = `Myšlenková mapa – ${[added && `nové: ${added}`, updated && `upravené: ${updated}`].filter(Boolean).join('; ')}.`;
  return content.endsWith('nic nového.') ? mapText : `${content} ${mapText}`;
}

function describeContentResult(subjectName: string, t: PlanCounts, kind: SubjectKind): string {
  const [into, inside, whole] = kind === 'course' ? ['do kurzu', 'v kurzu', 'Kurz'] : ['do předmětu', 'v předmětu', 'Předmět'];
  const parts: string[] = [];
  if (t.newCards > 0) parts.push(`${pluralWord(t.newCards, ADDED)} ${t.newCards} ${pluralWord(t.newCards, NEW_CARDS)} ${into} ${subjectName}`);
  if (t.updatedCards > 0) {
    const text = `${t.updatedCards} ${pluralWord(t.updatedCards, CARDS)}`;
    parts.push(parts.length ? `aktualizováno ${text}` : `${pluralWord(t.updatedCards, UPDATED)} ${text} ${inside} ${subjectName}`);
  }
  if (t.newNotes > 0) {
    const text = `${t.newNotes} ${pluralWord(t.newNotes, NEW_NOTES)}`;
    parts.push(parts.length ? `přidáno ${text}` : `${pluralWord(t.newNotes, ADDED)} ${text} ${into} ${subjectName}`);
  }
  if (t.newLessons > 0) {
    const text = `${t.newLessons} ${pluralWord(t.newLessons, NEW_LESSONS)}`;
    parts.push(parts.length ? `přidáno ${text}` : `${pluralWord(t.newLessons, ADDED)} ${text} ${into} ${subjectName}`);
  }
  if (t.updatedLessons > 0) {
    const text = `${t.updatedLessons} ${pluralWord(t.updatedLessons, LESSONS)}`;
    parts.push(parts.length ? `aktualizováno ${text}` : `${pluralWord(t.updatedLessons, UPDATED)} ${text} ${inside} ${subjectName}`);
  }
  if (parts.length === 0) return `${whole} ${subjectName} je aktuální, nic nového.`;
  return `${parts.join(', ')}.`;
}
