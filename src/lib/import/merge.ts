import type { Card, CardContent, Note, Subject, Topic, TopicImage } from '../model';
import { imageUrl, rewriteImageTargets } from '../images';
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
  newGallery: number;
  updatedGallery: number;
  unchangedGallery: number;
}

export interface GalleryPlan {
  action: ItemAction;
  existingId?: string;
  imageId: string;
  caption: string;
  source?: string;
  /** Cesta v balíčku (párovací klíč). */
  sourceKey: string;
}

export interface TopicPlan {
  name: string;
  /** Existující okruh, jinak se vytvoří nový. */
  existingId?: string;
  cards: CardPlan[];
  notes: NotePlan[];
  gallery: GalleryPlan[];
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
  topicImages?: readonly TopicImage[];
}

export interface MergeOptions {
  /** Importovat do tohoto předmětu místo párování podle názvu ze souboru. */
  targetSubjectId?: string;
  /** Obrázky balíčku: cesta v balíčku → id uloženého obrázku (SHA-256). */
  images?: ReadonlyMap<string, string>;
}

const emptyCounts = (): PlanCounts => ({
  newCards: 0,
  updatedCards: 0,
  unchangedCards: 0,
  newNotes: 0,
  updatedNotes: 0,
  unchangedNotes: 0,
  newGallery: 0,
  updatedGallery: 0,
  unchangedGallery: 0,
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
  if ((card.source ?? '') !== (content.source ?? '')) return false;
  if ((card.image?.imageId ?? '') !== (content.image?.imageId ?? '') || (card.image?.alt ?? '') !== (content.image?.alt ?? '')) return false;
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
  const usedGallery = new Set<string>();

  // Cesty obrázků v balíčku → interní odkazy; porovnání „beze změny“ až po přepsání.
  const pathMap = new Map<string, string>();
  for (const [path, id] of options.images ?? []) {
    pathMap.set(path, imageUrl(id));
    pathMap.set(`./${path}`, imageUrl(id));
  }
  const rewrite = (md: string) => (pathMap.size ? rewriteImageTargets(md, pathMap) : md);

  const topicPlans = new Map<string, TopicPlan>();

  for (const t of file.okruhy) {
    const key = normalizeName(t.nazev);
    let plan = topicPlans.get(key);
    if (!plan) {
      const existingTopic = subjectTopics.find((et) => normalizeName(et.name) === key);
      plan = { name: existingTopic?.name ?? t.nazev.trim(), existingId: existingTopic?.id, cards: [], notes: [], gallery: [], counts: emptyCounts() };
      topicPlans.set(key, plan);
    }
    const topicId = plan.existingId;
    const topicCards = topicId ? existing.cards.filter((c) => c.topicId === topicId) : [];
    const topicNotes = topicId ? existing.notes.filter((n) => n.topicId === topicId) : [];
    const topicGallery = topicId ? (existing.topicImages ?? []).filter((g) => g.topicId === topicId) : [];
    const galleryCaptions = new Map((t.obrazky ?? []).map((g) => [g.soubor, g.popis.trim()]));

    for (const img of t.obrazky ?? []) {
      const imageId = options.images?.get(img.soubor);
      if (!imageId) continue;
      const caption = img.popis.trim();
      const source = img.zdroj?.trim() || undefined;
      const match = topicGallery.find((g) => g.sourceKey === img.soubor && !usedGallery.has(g.id));
      if (match) {
        usedGallery.add(match.id);
        const unchanged = match.imageId === imageId && match.caption === caption && (match.source ?? '') === (source ?? '');
        plan.gallery.push({ action: unchanged ? 'unchanged' : 'update', existingId: match.id, imageId, caption, source, sourceKey: img.soubor });
        if (unchanged) plan.counts.unchangedGallery++;
        else plan.counts.updatedGallery++;
      } else {
        plan.gallery.push({ action: 'new', imageId, caption, source, sourceKey: img.soubor });
        plan.counts.newGallery++;
      }
    }

    for (const ic of t.karty ?? []) {
      const content = importCardToContent(ic, {
        rewrite,
        imageId: (path) => options.images?.get(path),
        galleryCaption: (path) => galleryCaptions.get(path),
      });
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
        // Zdroj a obrázek, které import neuvádí, zůstanou (např. ručně přidané).
        if (content.source === undefined && match.source) content.source = match.source;
        if (content.image === undefined && match.image) content.image = match.image;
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
      const noteContent = rewrite(n.obsah);
      const noteSource = n.zdroj?.trim() || undefined;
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
        const effectiveSource = noteSource ?? match.source;
        const unchanged =
          match.title === n.nadpis.trim() &&
          match.content === noteContent &&
          (match.source ?? '') === (effectiveSource ?? '') &&
          match.topicId === topicId &&
          (!n.id || match.sourceKey === n.id);
        plan.notes.push({
          action: unchanged ? 'unchanged' : 'update',
          existingId: match.id,
          title: n.nadpis.trim(),
          content: noteContent,
          sourceKey: n.id ?? match.sourceKey,
          source: effectiveSource,
        });
        if (unchanged) plan.counts.unchangedNotes++;
        else plan.counts.updatedNotes++;
      } else {
        plan.notes.push({ action: 'new', title: n.nadpis.trim(), content: noteContent, sourceKey: n.id, source: noteSource });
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
  return (
    !plan.subject.existingId ||
    plan.topics.some((x) => !x.existingId) ||
    t.newCards + t.updatedCards + t.newNotes + t.updatedNotes + t.newGallery + t.updatedGallery > 0
  );
}
