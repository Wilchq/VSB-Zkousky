import type { Card, CardContent, Note, Subject, Topic } from '../model';
import { normalizeName } from '../normalize';
import { importCardToContent } from './convert';
import type { ImportFile } from './format';

/**
 * Plán sloučení importu s existujícími daty – čistá funkce bez databáze.
 * Slouží pro náhled a pak se zapíše v jedné transakci (db/repo/import.ts).
 * Import nikdy nic nemaže.
 */

export type ItemAction = 'new' | 'update' | 'unchanged';

export interface CardPlan {
  action: ItemAction;
  /** Id existující karty (u update/unchanged). */
  existingId?: string;
  content: CardContent;
  sourceKey?: string;
}

export interface NotePlan {
  action: ItemAction;
  existingId?: string;
  title: string;
  content: string;
  sourceKey?: string;
  source?: string;
}

export interface PlanCounts {
  newCards: number;
  updatedCards: number;
  unchangedCards: number;
  newNotes: number;
  updatedNotes: number;
  unchangedNotes: number;
}

export interface TopicPlan {
  name: string;
  /** Existující okruh, jinak se vytvoří nový. */
  existingId?: string;
  cards: CardPlan[];
  notes: NotePlan[];
  counts: PlanCounts;
}

export interface MergePlan {
  subject: { name: string; existingId?: string };
  topics: TopicPlan[];
  totals: PlanCounts;
}

export interface ExistingData {
  subjects: readonly Subject[];
  topics: readonly Topic[];
  cards: readonly Card[];
  notes: readonly Note[];
}

export interface MergeOptions {
  /** Importovat do tohoto předmětu místo párování podle názvu ze souboru. */
  targetSubjectId?: string;
}

const emptyCounts = (): PlanCounts => ({
  newCards: 0,
  updatedCards: 0,
  unchangedCards: 0,
  newNotes: 0,
  updatedNotes: 0,
  unchangedNotes: 0,
});

function sameArray<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Má karta stejný obsah jako importovaná? */
export function cardContentEquals(card: Card, content: CardContent): boolean {
  if (card.type !== content.type) return false;
  if (card.question !== content.question) return false;
  if ((card.explanation ?? '') !== (content.explanation ?? '')) return false;
  if (!sameArray(card.tags, content.tags)) return false;
  switch (content.type) {
    case 'flashcard':
    case 'open':
      return (card.type === 'flashcard' || card.type === 'open') && card.answer === content.answer;
    case 'mcq':
      return card.type === 'mcq' && card.correctIndex === content.correctIndex && sameArray(card.options, content.options);
    case 'truefalse':
      return card.type === 'truefalse' && card.correctBool === content.correctBool;
  }
}

export function buildMergePlan(file: ImportFile, existing: ExistingData, options: MergeOptions = {}): MergePlan {
  // Předmět: buď zvolený, nebo podle normalizovaného názvu.
  const subject =
    (options.targetSubjectId && existing.subjects.find((s) => s.id === options.targetSubjectId)) ||
    existing.subjects.find((s) => normalizeName(s.name) === normalizeName(file.predmet));

  const subjectTopics = subject ? existing.topics.filter((t) => t.subjectId === subject.id) : [];
  const cardsBySourceKey = new Map(existing.cards.filter((c) => c.sourceKey).map((c) => [c.sourceKey as string, c]));
  const notesBySourceKey = new Map(existing.notes.filter((n) => n.sourceKey).map((n) => [n.sourceKey as string, n]));
  const usedCards = new Set<string>();
  const usedNotes = new Set<string>();

  const topicPlans = new Map<string, TopicPlan>();

  for (const t of file.okruhy) {
    const key = normalizeName(t.nazev);
    let plan = topicPlans.get(key);
    if (!plan) {
      const existingTopic = subjectTopics.find((et) => normalizeName(et.name) === key);
      plan = { name: existingTopic?.name ?? t.nazev.trim(), existingId: existingTopic?.id, cards: [], notes: [], counts: emptyCounts() };
      topicPlans.set(key, plan);
    }
    const topicId = plan.existingId;
    const topicCards = topicId ? existing.cards.filter((c) => c.topicId === topicId) : [];
    const topicNotes = topicId ? existing.notes.filter((n) => n.topicId === topicId) : [];

    for (const ic of t.karty ?? []) {
      const content = importCardToContent(ic);
      let match: Card | undefined;
      if (ic.id) {
        const byKey = cardsBySourceKey.get(ic.id);
        if (byKey && !usedCards.has(byKey.id)) match = byKey;
      }
      if (!match) {
        const q = normalizeName(content.question);
        match = topicCards.find(
          (c) => !usedCards.has(c.id) && normalizeName(c.question) === q && (!ic.id || !c.sourceKey || c.sourceKey === ic.id),
        );
      }
      if (match) {
        usedCards.add(match.id);
        const unchanged = cardContentEquals(match, content) && match.topicId === topicId && (!ic.id || match.sourceKey === ic.id);
        plan.cards.push({ action: unchanged ? 'unchanged' : 'update', existingId: match.id, content, sourceKey: ic.id ?? match.sourceKey });
        if (unchanged) plan.counts.unchangedCards++;
        else plan.counts.updatedCards++;
      } else {
        plan.cards.push({ action: 'new', content, sourceKey: ic.id });
        plan.counts.newCards++;
      }
    }

    for (const n of t.poznamky ?? []) {
      let match: Note | undefined;
      if (n.id) {
        const byKey = notesBySourceKey.get(n.id);
        if (byKey && !usedNotes.has(byKey.id)) match = byKey;
      }
      if (!match) {
        const title = normalizeName(n.nadpis);
        match = topicNotes.find((x) => !usedNotes.has(x.id) && normalizeName(x.title) === title && (!n.id || !x.sourceKey || x.sourceKey === n.id));
      }
      if (match) {
        usedNotes.add(match.id);
        const unchanged = match.title === n.nadpis.trim() && match.content === n.obsah && match.topicId === topicId && (!n.id || match.sourceKey === n.id);
        plan.notes.push({ action: unchanged ? 'unchanged' : 'update', existingId: match.id, title: n.nadpis.trim(), content: n.obsah, sourceKey: n.id ?? match.sourceKey });
        if (unchanged) plan.counts.unchangedNotes++;
        else plan.counts.updatedNotes++;
      } else {
        plan.notes.push({ action: 'new', title: n.nadpis.trim(), content: n.obsah, sourceKey: n.id });
        plan.counts.newNotes++;
      }
    }
  }

  const topics = [...topicPlans.values()];
  const totals = emptyCounts();
  for (const t of topics) {
    for (const k of Object.keys(totals) as (keyof PlanCounts)[]) totals[k] += t.counts[k];
  }
  return { subject: { name: subject?.name ?? file.predmet.trim(), existingId: subject?.id }, topics, totals };
}

/** Má plán vůbec nějakou změnu? */
export function planHasChanges(plan: MergePlan): boolean {
  const t = plan.totals;
  return !plan.subject.existingId || plan.topics.some((x) => !x.existingId) || t.newCards + t.updatedCards + t.newNotes + t.updatedNotes > 0;
}
