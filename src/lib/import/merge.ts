import type { Card, CardContent, CourseInfo, LearningStyle, Lesson, LessonContent, MapEdge, MapNode, Note, Subject, SubjectKind, Topic, TopicImage } from '../model';
import { buildMapImportPlan, fileMapRefs, type MapImportPlan } from '../map/importPlan';
import { mapRefIndex } from '../map/refs';
import { imageUrl, rewriteImageTargets } from '../images';
import { normalizeName } from '../normalize';
import { findCycle } from '../lesson/graph';
import { clozeSourceKey, importCardToContents, importLessonToContent } from './convert';
import { importCardText, type ImportCourse, type ImportFile } from './format';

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
  /** Vazba na lekci podle id ze souboru (jen když jde dohledat); bez ní zůstane vazba karty, jak byla. */
  lessonLink?: { key: string; pageId?: string };
}

export interface LessonPlan {
  action: ItemAction;
  existingId?: string;
  /** Id lekce ze souboru. */
  sourceKey: string;
  content: LessonContent;
  /** Předpoklady a návaznosti jako id ze souboru – jen ty, které jdou dohledat (v souboru nebo v předmětu). */
  prerequisiteKeys: string[];
  followUpKeys: string[];
  /** Ručně přidané vazby (na lekce bez id ze souboru) – zachovají se. */
  keptPrerequisites: string[];
  keptFollowUps: string[];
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
  newLessons: number;
  updatedLessons: number;
  unchangedLessons: number;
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
  lessons: LessonPlan[];
  counts: PlanCounts;
}

export interface MergePlan {
  /** Předmět, nebo kurz (soubor s objektem „kurz“). */
  subject: { name: string; existingId?: string; kind: SubjectKind };
  /** Údaje kurzu po sloučení se stávajícími; `changed` = zapíšou se. */
  course?: { info: CourseInfo; changed: boolean; newSources: number };
  /** Styl předmětu ze souboru; `apply` = nastaví se (nový předmět nebo předmět bez stylu). */
  style?: { value: LearningStyle; reason?: string; apply: boolean };
  topics: TopicPlan[];
  totals: PlanCounts;
  /** Varování k vazbám lekcí (vynechané odkazy). */
  warnings: string[];
  /** Chyby, kvůli kterým nejde import zapsat (kruh v předpokladech přes uložené lekce). */
  errors: string[];
  /** Myšlenková mapa ze souboru (verze 5). */
  map?: MapImportPlan;
}

export interface ExistingData {
  subjects: readonly Subject[];
  topics: readonly Topic[];
  cards: readonly Card[];
  notes: readonly Note[];
  topicImages?: readonly TopicImage[];
  lessons?: readonly Lesson[];
  mapNodes?: readonly MapNode[];
  mapEdges?: readonly MapEdge[];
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
  newLessons: 0,
  updatedLessons: 0,
  unchangedLessons: 0,
});

function sameArray<T>(a: readonly T[], b: readonly T[]): boolean {
  return a.length === b.length && a.every((v, i) => v === b[i]);
}

/** Karta a importovaný obsah jsou stejná „pozice“: obě doplňovačky se stejnou mezerou, nebo obě jiné karty. */
export function sameClozeSlot(card: Card, content: CardContent): boolean {
  if (content.type === 'cloze') return card.type === 'cloze' && card.clozeIndex === content.clozeIndex;
  return card.type !== 'cloze';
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
    case 'cloze':
      return card.type === 'cloze' && card.clozeIndex === content.clozeIndex;
  }
}

/** Hluboké porovnání JSON hodnot; chybějící pole = undefined, na pořadí klíčů nezáleží. */
export function jsonEquals(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => jsonEquals(v, b[i]));
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ra = a as Record<string, unknown>;
    const rb = b as Record<string, unknown>;
    const keys = new Set([...Object.keys(ra), ...Object.keys(rb)]);
    return [...keys].every((k) => jsonEquals(ra[k], rb[k]));
  }
  return false;
}

/** Má lekce stejný obsah jako importovaná? */
export function lessonContentEquals(lesson: LessonContent, content: LessonContent): boolean {
  const pick = (l: LessonContent) => ({
    title: l.title,
    goals: l.goals,
    reason: l.reason,
    minutes: l.minutes,
    difficulty: l.difficulty,
    style: l.style,
    source: l.source,
    pages: l.pages,
  });
  return jsonEquals(pick(lesson), pick(content));
}

/**
 * Údaje kurzu ze souboru sloučené se stávajícími: varianta, popis a cíle podle souboru,
 * zdroje = stávající + nové (podle adresy, nic se nemaže), zařazení do opakování zůstane.
 */
export function mergeCourseInfo(existing: CourseInfo | undefined, incoming: ImportCourse): { info: CourseInfo; changed: boolean; newSources: number } {
  const sources = [...(existing?.sources ?? [])];
  const known = new Set(sources.map((s) => s.url.trim().replace(/\/$/, '').toLowerCase()));
  let newSources = 0;
  for (const z of incoming.zdroje) {
    const key = z.url.trim().replace(/\/$/, '').toLowerCase();
    if (known.has(key)) continue;
    known.add(key);
    sources.push({ name: z.nazev.trim(), url: z.url.trim(), ...(z.popis?.trim() && { description: z.popis.trim() }) });
    newSources++;
  }
  const info: CourseInfo = {
    variant: incoming.varianta.trim(),
    description: incoming.popis.trim(),
    goals: incoming.cil.map((g) => g.trim()),
    sources,
    inReview: existing?.inReview ?? true,
  };
  return { info, changed: !existing || !jsonEquals(existing, info), newSources };
}

const KIND_WORD: Record<SubjectKind, string> = { subject: 'předmět', course: 'kurz' };

const sameSet = (a: readonly string[], b: readonly string[]) => a.length === b.length && new Set([...a, ...b]).size === new Set(a).size;

export function buildMergePlan(file: ImportFile, existing: ExistingData, options: MergeOptions = {}): MergePlan {
  // Předmět: buď zvolený, nebo podle normalizovaného názvu.
  const target = options.targetSubjectId ? existing.subjects.find((s) => s.id === options.targetSubjectId) : undefined;
  const subject = target || existing.subjects.find((s) => normalizeName(s.name) === normalizeName(file.predmet));
  // Soubor s objektem „kurz“ je kurz; bez něj se importuje do zvoleného cíle, jinak jako předmět.
  // Soubor jen s mapou (bez okruhů) patří k předmětu i kurzu stejného názvu.
  const mapOnly = file.okruhy.length === 0 && !!file.mapa;
  const kind: SubjectKind = file.kurz ? 'course' : (target?.kind ?? (mapOnly && subject ? subject.kind : 'subject'));
  const errors: string[] = [];
  if (subject && subject.kind !== kind) {
    errors.push(
      target
        ? `Soubor je ${KIND_WORD[kind]}, ale vybraný cíl „${subject.name}“ je ${KIND_WORD[subject.kind]} – kurz a předmět se nemíchají.`
        : `„${subject.name}“ už v aplikaci existuje jako ${KIND_WORD[subject.kind]}, soubor je ${KIND_WORD[kind]}. Kurz a předmět se nemíchají – v JSONu změň „predmet“ na jiný název.`,
    );
  }

  const subjectTopics = subject ? existing.topics.filter((t) => t.subjectId === subject.id) : [];
  const cardsBySourceKey = new Map(existing.cards.filter((c) => c.sourceKey).map((c) => [c.sourceKey as string, c]));
  const notesBySourceKey = new Map(existing.notes.filter((n) => n.sourceKey).map((n) => [n.sourceKey as string, n]));
  // Ruční poznámky předmětu podle vlastního id („Přepracovat do nové podoby“ posílá id = sourceKey ?? id).
  const subjectTopicIds = new Set(subjectTopics.map((t) => t.id));
  const notesById = new Map(existing.notes.filter((n) => subjectTopicIds.has(n.topicId)).map((n) => [n.id, n]));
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

  // Lekce předmětu podle id ze souboru; lekce ze souboru je „známá“ i když je nová.
  const subjectLessons = subject ? (existing.lessons ?? []).filter((l) => l.subjectId === subject.id) : [];
  const lessonsByKey = new Map(subjectLessons.filter((l) => l.sourceKey).map((l) => [l.sourceKey as string, l]));
  const fileLessonKeys = new Set(file.okruhy.flatMap((t) => (t.lekce ?? []).map((l) => l.id)));
  const knownLesson = (key: string) => fileLessonKeys.has(key) || lessonsByKey.has(key);
  const warnings: string[] = [];
  const dropped = (where: string, what: string, key: string) =>
    warnings.push(`${where}: ${what} "${key}" není v balíčku ani v aplikaci – vazba se vynechá.`);

  const topicPlans = new Map<string, TopicPlan>();

  for (const t of file.okruhy) {
    const key = normalizeName(t.nazev);
    let plan = topicPlans.get(key);
    if (!plan) {
      const existingTopic = subjectTopics.find((et) => normalizeName(et.name) === key);
      plan = { name: existingTopic?.name ?? t.nazev.trim(), existingId: existingTopic?.id, cards: [], notes: [], gallery: [], lessons: [], counts: emptyCounts() };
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
      let lessonLink: CardPlan['lessonLink'];
      if (ic.lekce) {
        if (knownLesson(ic.lekce)) lessonLink = { key: ic.lekce, ...(ic.stranka && { pageId: ic.stranka }) };
        else dropped(`Okruh „${t.nazev}“, karta „${importCardText(ic).slice(0, 40)}“`, 'lekce', ic.lekce);
      }
      const link = lessonLink ? { lessonLink } : {};
      const contents = importCardToContents(ic, {
        rewrite,
        imageId: (path) => options.images?.get(path),
        galleryCaption: (path) => galleryCaptions.get(path),
      });
      // Doplňovačka = jedna karta na mezeru, každá s vlastním klíčem „id#n“.
      for (const content of contents) {
        const key = ic.id && content.type === 'cloze' ? clozeSourceKey(ic.id, content.clozeIndex) : ic.id;
        let match: Card | undefined;
        if (key) {
          const byKey = cardsBySourceKey.get(key);
          if (byKey && !usedCards.has(byKey.id)) match = byKey;
        }
        if (!match) {
          const q = normalizeName(content.question);
          match = topicCards.find(
            (c) => !usedCards.has(c.id) && normalizeName(c.question) === q && sameClozeSlot(c, content) && (!key || !c.sourceKey || c.sourceKey === key),
          );
        }
        if (match) {
          usedCards.add(match.id);
          // Zdroj a obrázek, které import neuvádí, zůstanou (např. ručně přidané).
          if (content.source === undefined && match.source) content.source = match.source;
          if (content.image === undefined && match.image) content.image = match.image;
          const linkUnchanged =
            !lessonLink ||
            (match.lessonId !== undefined && match.lessonId === lessonsByKey.get(lessonLink.key)?.id && (match.lessonPageId ?? '') === (lessonLink.pageId ?? ''));
          const unchanged = cardContentEquals(match, content) && match.topicId === topicId && (!key || match.sourceKey === key) && linkUnchanged;
          plan.cards.push({ action: unchanged ? 'unchanged' : 'update', existingId: match.id, content, sourceKey: key ?? match.sourceKey, ...link });
          if (unchanged) plan.counts.unchangedCards++;
          else plan.counts.updatedCards++;
        } else {
          plan.cards.push({ action: 'new', content, sourceKey: key, ...link });
          plan.counts.newCards++;
        }
      }
    }

    for (const n of t.poznamky ?? []) {
      const noteContent = rewrite(n.obsah);
      const noteSource = n.zdroj?.trim() || undefined;
      let match: Note | undefined;
      let byOwnId = false;
      if (n.id) {
        const byKey = notesBySourceKey.get(n.id);
        if (byKey && !usedNotes.has(byKey.id)) match = byKey;
        else {
          const byId = notesById.get(n.id);
          if (byId && !byId.sourceKey && !usedNotes.has(byId.id)) {
            match = byId;
            byOwnId = true;
          }
        }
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
          (!n.id || byOwnId || match.sourceKey === n.id);
        plan.notes.push({
          action: unchanged ? 'unchanged' : 'update',
          existingId: match.id,
          title: n.nadpis.trim(),
          content: noteContent,
          // Ruční poznámka spárovaná podle vlastního id zůstane ruční (řazení ve skriptech podle názvu).
          sourceKey: byOwnId ? match.sourceKey : (n.id ?? match.sourceKey),
          source: effectiveSource,
        });
        if (unchanged) plan.counts.unchangedNotes++;
        else plan.counts.updatedNotes++;
      } else {
        plan.notes.push({ action: 'new', title: n.nadpis.trim(), content: noteContent, sourceKey: n.id, source: noteSource });
        plan.counts.newNotes++;
      }
    }

    for (const il of t.lekce ?? []) {
      const content = importLessonToContent(il, { rewrite });
      const where = `Lekce „${il.nazev}“`;
      const resolve = (keys: readonly string[] | undefined, what: string) =>
        [...new Set(keys ?? [])].filter((k) => {
          if (knownLesson(k)) return true;
          dropped(where, what, k);
          return false;
        });
      const prerequisiteKeys = resolve(il.predpoklady, 'předpoklad');
      const followUpKeys = resolve(il.navaznosti, 'návaznost');
      const match = lessonsByKey.get(il.id);
      if (match) {
        // Vazby na lekce bez id ze souboru přidal uživatel ručně – zůstanou.
        const manual = (ids: readonly string[]) =>
          ids.filter((id) => {
            const target = subjectLessons.find((l) => l.id === id);
            return !!target && !target.sourceKey;
          });
        const keptPrerequisites = manual(match.prerequisites);
        const keptFollowUps = manual(match.followUps);
        const idsOf = (keys: string[], kept: string[]) => [...keys.map((k) => lessonsByKey.get(k)?.id ?? `new:${k}`), ...kept];
        const unchanged =
          match.topicId === topicId &&
          lessonContentEquals(match, content) &&
          sameSet(match.prerequisites, idsOf(prerequisiteKeys, keptPrerequisites)) &&
          sameSet(match.followUps, idsOf(followUpKeys, keptFollowUps));
        plan.lessons.push({ action: unchanged ? 'unchanged' : 'update', existingId: match.id, sourceKey: il.id, content, prerequisiteKeys, followUpKeys, keptPrerequisites, keptFollowUps });
        if (unchanged) plan.counts.unchangedLessons++;
        else plan.counts.updatedLessons++;
      } else {
        plan.lessons.push({ action: 'new', sourceKey: il.id, content, prerequisiteKeys, followUpKeys, keptPrerequisites: [], keptFollowUps: [] });
        plan.counts.newLessons++;
      }
    }
  }

  const topics = [...topicPlans.values()];
  const totals = emptyCounts();
  for (const t of topics) {
    for (const k of Object.keys(totals) as (keyof PlanCounts)[]) totals[k] += t.counts[k];
  }
  // Kruh v předpokladech přes lekce souboru i uložené lekce předmětu.
  const planLessons = topics.flatMap((t) => t.lessons);
  const planned = new Set(planLessons.map((l) => l.existingId).filter((id): id is string => !!id));
  const nodeOf = (key: string) => lessonsByKey.get(key)?.id ?? `new:${key}`;
  const edges = new Map<string, string[]>();
  for (const l of subjectLessons) if (!planned.has(l.id)) edges.set(l.id, l.prerequisites);
  for (const l of planLessons) edges.set(l.existingId ?? `new:${l.sourceKey}`, [...l.prerequisiteKeys.map(nodeOf), ...l.keptPrerequisites]);
  const cycle = findCycle(edges);
  if (cycle) {
    const label = (node: string) => (node.startsWith('new:') ? node.slice(4) : (subjectLessons.find((l) => l.id === node)?.sourceKey ?? subjectLessons.find((l) => l.id === node)?.title ?? node));
    errors.push(`Předpoklady tvoří kruh (i přes lekce uložené v aplikaci): ${cycle.map(label).join(' → ')}.`);
  }

  const style = file.styl
    ? { value: file.styl, ...(file.stylZduvodneni?.trim() && { reason: file.stylZduvodneni.trim() }), apply: !subject || !subject.style }
    : undefined;

  let map: MapImportPlan | undefined;
  if (file.mapa) {
    const subjectNotes = existing.notes.filter((n) => subjectTopics.some((t) => t.id === n.topicId));
    const existingRefs = subject
      ? mapRefIndex({ subject, topics: subjectTopics, lessons: subjectLessons, notes: subjectNotes })
      : new Map();
    const topicNames = new Map<string, string | undefined>(subjectTopics.map((t) => [normalizeName(t.name), t.id]));
    for (const t of file.okruhy) if (!topicNames.has(normalizeName(t.nazev))) topicNames.set(normalizeName(t.nazev), undefined);
    map = buildMapImportPlan(
      file.mapa,
      {
        existingRefs,
        fileRefs: fileMapRefs(file),
        topicNames,
        existingNodes: subject ? (existing.mapNodes ?? []).filter((n) => n.subjectId === subject.id) : [],
        existingEdges: subject ? (existing.mapEdges ?? []).filter((e) => e.subjectId === subject.id) : [],
      },
      warnings,
    );
  }

  const course = file.kurz ? mergeCourseInfo(subject?.kind === 'course' ? subject.course : undefined, file.kurz) : undefined;

  return {
    subject: { name: subject?.name ?? file.predmet.trim(), existingId: subject?.id, kind },
    ...(course && { course }),
    ...(style && { style }),
    topics,
    totals,
    warnings,
    errors,
    ...(map && { map }),
  };
}

/** Má plán vůbec nějakou změnu? */
export function planHasChanges(plan: MergePlan): boolean {
  const t = plan.totals;
  return (
    !plan.subject.existingId ||
    plan.topics.some((x) => !x.existingId) ||
    !!plan.style?.apply ||
    !!plan.course?.changed ||
    t.newCards + t.updatedCards + t.newNotes + t.updatedNotes + t.newGallery + t.updatedGallery + t.newLessons + t.updatedLessons > 0 ||
    (!!plan.map && plan.map.counts.newNodes + plan.map.counts.updatedNodes + plan.map.counts.newEdges + plan.map.counts.updatedEdges > 0)
  );
}
