import type { AppDB } from '../db';
import { clozeGapCount, planClozeGroup } from '../../lib/cloze';
import { newId } from '../db';
import { collectCardImageRefs, collectImageRefs } from '../../lib/images';
import type { BookView, Card, CardContent, LearningStyle, Note, Subject, Topic } from '../../lib/model';
import { deleteUnusedImages, imageTables } from './images';
import type { PaletteKey } from '../../lib/palette';

/* ---------- Předměty ---------- */

export interface SubjectInput {
  name: string;
  color: PaletteKey;
  examDate?: string;
  examNote?: string;
  /** Styl učení; neuvedený se nemění (u nového předmětu zůstane nenastavený = mix). */
  style?: LearningStyle;
}

function cleanSubject(input: SubjectInput): SubjectInput {
  return {
    name: input.name.trim(),
    color: input.color,
    examDate: input.examDate || undefined,
    examNote: input.examNote?.trim() || undefined,
    ...(input.style && { style: input.style }),
  };
}

export async function createSubject(db: AppDB, input: SubjectInput, now: number, isSample = false): Promise<Subject> {
  const subject: Subject = { id: newId(), kind: 'subject', ...cleanSubject(input), isSample, createdAt: now };
  await db.subjects.add(subject);
  return subject;
}

export async function updateSubject(db: AppDB, id: string, input: SubjectInput): Promise<void> {
  const clean = cleanSubject(input);
  await db.subjects.update(id, {
    name: clean.name,
    color: clean.color,
    examDate: clean.examDate,
    examNote: clean.examNote,
    ...(clean.style && { style: clean.style }),
  });
}

/** Zapamatuje volbu „Lekce | Skripta“ u předmětu. */
export async function setSubjectBookView(db: AppDB, id: string, view: BookView): Promise<void> {
  await db.subjects.update(id, { bookView: view });
}

/** Zapamatuje poslední čtenou sekci skript. */
export async function setScriptPosition(db: AppDB, id: string, position: string): Promise<void> {
  await db.subjects.update(id, { scriptPosition: position });
}

/* ---------- Okruhy ---------- */

/** Styl učení předmětu (porozumění / paměť / mix) – zadání v3. */
export async function setSubjectStyle(db: AppDB, id: string, style: LearningStyle): Promise<void> {
  await db.subjects.update(id, { style });
}

export async function createTopic(db: AppDB, subjectId: string, name: string): Promise<Topic> {
  return db.transaction('rw', db.topics, async () => {
    const siblings = await db.topics.where('subjectId').equals(subjectId).toArray();
    const order = siblings.reduce((max, t) => Math.max(max, t.order), -1) + 1;
    const topic: Topic = { id: newId(), subjectId, name: name.trim(), order };
    await db.topics.add(topic);
    return topic;
  });
}

export async function renameTopic(db: AppDB, id: string, name: string): Promise<void> {
  await db.topics.update(id, { name: name.trim() });
}

/** Posune okruh nahoru (-1) nebo dolů (+1) prohozením pořadí se sousedem. */
export async function moveTopic(db: AppDB, id: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.topics, async () => {
    const topic = await db.topics.get(id);
    if (!topic) return;
    const siblings = (await db.topics.where('subjectId').equals(topic.subjectId).toArray()).sort((a, b) => a.order - b.order);
    const index = siblings.findIndex((t) => t.id === id);
    const other = siblings[index + direction];
    if (!other) return;
    // Normalizace pořadí (0..n-1) a prohození.
    siblings.forEach((t, i) => (t.order = i));
    [siblings[index].order, siblings[index + direction].order] = [siblings[index + direction].order, siblings[index].order];
    await db.topics.bulkPut(siblings);
  });
}

/* ---------- Poznámky ---------- */

export async function saveNote(
  db: AppDB,
  input: { id?: string; topicId: string; title: string; content: string; source?: string },
  now: number,
): Promise<string> {
  const imageRefs = collectImageRefs(input.content);
  return db.transaction('rw', imageTables(db), async () => {
    if (input.id) {
      const before = await db.notes.get(input.id);
      await db.notes.update(input.id, {
        title: input.title.trim(),
        content: input.content,
        source: input.source?.trim() || undefined,
        // Obrázky původního znění zůstávají, dokud je přepínač „Původní znění“ může ukázat.
        imageRefs: before?.previousContent ? collectImageRefs(input.content, before.previousContent) : imageRefs,
        updatedAt: now,
      });
      await deleteUnusedImages(db, before?.imageRefs ?? []);
      return input.id;
    }
    const note: Note = {
      id: newId(),
      topicId: input.topicId,
      title: input.title.trim(),
      content: input.content,
      source: input.source?.trim() || undefined,
      imageRefs,
      updatedAt: now,
    };
    await db.notes.add(note);
    return note.id;
  });
}

export async function deleteNote(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', imageTables(db), async () => {
    const note = await db.notes.get(id);
    await deleteNoteMarks(db, [id]);
    await unlinkMapContent(db, [id]);
    await db.notes.delete(id);
    await deleteUnusedImages(db, note?.imageRefs ?? []);
  });
}

/**
 * Mapa po smazání lekcí nebo poznámek (ve stejné transakci): úpravy uzlů kostry z nich zmizí i s vazbami
 * (uzel už není), importované a ruční uzly přijdou jen o odkaz na výklad.
 * Pozor: jen přímé dotazy, žádné další vnořené async funkce – Dexie by v hlubokém řetězci ztratila transakci.
 */
async function unlinkMapContent(db: AppDB, contentIds: string[]): Promise<void> {
  // Úpravy kostry: uzel lekce / poznámky a nadpisů poznámky (id odvozená z id obsahu).
  const headingIds = (await db.mapNodes
    .where(':id')
    .startsWithAnyOf(contentIds.map((id) => `a:h:${id}:`))
    .primaryKeys()) as string[];
  const autoIds = [...contentIds.flatMap((id) => [`a:l:${id}`, `a:n:${id}`]), ...headingIds];
  await db.mapNodes.bulkDelete(autoIds);
  await db.mapEdges.where('from').anyOf(autoIds).delete();
  await db.mapEdges.where('to').anyOf(autoIds).delete();
  await db.mapNodes
    .where('linkId')
    .anyOf(contentIds)
    .filter((n) => n.origin !== 'auto')
    .modify((n) => {
      delete n.link;
      delete n.linkId;
    });
}

/** Zvýraznění, priority a stavy sekcí smazaných poznámek (volá se ve stejné transakci jako mazání poznámky). */
async function deleteNoteMarks(db: AppDB, noteIds: string[]): Promise<void> {
  if (noteIds.length === 0) return;
  await db.highlights.where('noteId').anyOf(noteIds).delete();
  await db.sectionMarks.where('noteId').anyOf(noteIds).delete();
  await db.sectionStates.where('noteId').anyOf(noteIds).delete();
}

/* ---------- Karty ---------- */

/** Sestaví kartu z obsahu – zachová identitu, sourceKey, hvězdičku a datum vytvoření. */
export function buildCard(
  content: CardContent,
  base: Pick<Card, 'id' | 'topicId' | 'starred' | 'createdAt' | 'sourceKey' | 'lessonId' | 'lessonPageId'>,
  now: number,
): Card {
  const common = {
    id: base.id,
    topicId: base.topicId,
    ...(base.lessonId && { lessonId: base.lessonId, ...(base.lessonPageId && { lessonPageId: base.lessonPageId }) }),
    question: content.question,
    explanation: content.explanation?.trim() ? content.explanation : undefined,
    tags: content.tags,
    starred: base.starred,
    sourceKey: base.sourceKey,
    source: content.source?.trim() ? content.source.trim() : undefined,
    image: content.image,
    imageRefs: collectCardImageRefs(content),
    createdAt: base.createdAt,
    updatedAt: now,
  };
  switch (content.type) {
    case 'flashcard':
      return { ...common, type: 'flashcard', answer: content.answer };
    case 'open':
      return { ...common, type: 'open', answer: content.answer };
    case 'mcq':
      return { ...common, type: 'mcq', options: content.options, correctIndex: content.correctIndex };
    case 'truefalse':
      return { ...common, type: 'truefalse', correctBool: content.correctBool };
    case 'cloze':
      return { ...common, type: 'cloze', clozeIndex: content.clozeIndex };
  }
}

export async function createCard(db: AppDB, topicId: string, content: CardContent, now: number): Promise<Card> {
  const card = buildCard(content, { id: newId(), topicId, starred: false, createdAt: now }, now);
  await db.cards.add(card);
  return card;
}

/** Úprava karty – postup učení (ReviewState, záznamy) zůstává. */
export async function updateCard(db: AppDB, id: string, content: CardContent, now: number): Promise<void> {
  await db.transaction('rw', imageTables(db), async () => {
    const existing = await db.cards.get(id);
    if (!existing) throw new Error('Karta neexistuje.');
    await db.cards.put(buildCard(content, existing, now));
    await deleteUnusedImages(db, existing.imageRefs ?? []);
  });
}

/**
 * Uloží doplňovačku jako skupinu karet – jedna karta na mezeru (zadání v3, sekce 4.6).
 * `existing` = upravovaná karta (u nové undefined). Sourozenci = doplňovačky okruhu se stejným textem.
 * Mezery, které zůstaly, si nechají postup; nové dostanou kartu; karty zrušených mezer se smažou.
 */
export async function saveClozeGroup(
  db: AppDB,
  topicId: string,
  existing: Card | undefined,
  content: Extract<CardContent, { type: 'cloze' }>,
  now: number,
): Promise<{ created: number; updated: number; removed: number }> {
  return db.transaction('rw', CASCADE_TABLES(db), async () => {
    const siblings = existing
      ? existing.type === 'cloze'
        ? await db.cards.where('topicId').equals(existing.topicId).filter((c) => c.type === 'cloze' && c.question === existing.question).toArray()
        : [{ ...existing, type: 'cloze' as const, clozeIndex: 1 }]
      : [];
    const byIndex = new Map(siblings.map((c) => [c.type === 'cloze' ? c.clozeIndex : 1, c]));
    const plan = planClozeGroup([...byIndex.keys()], clozeGapCount(content.question));
    const refs = siblings.flatMap((c) => c.imageRefs ?? []);
    for (const i of plan.keep) {
      const card = byIndex.get(i) as Card;
      await db.cards.put(buildCard({ ...content, clozeIndex: i }, card, now));
    }
    const link = existing?.lessonId ? { lessonId: existing.lessonId, lessonPageId: existing.lessonPageId } : {};
    for (const i of plan.create) {
      await db.cards.add(buildCard({ ...content, clozeIndex: i }, { id: newId(), topicId: existing?.topicId ?? topicId, starred: false, createdAt: now + i, ...link }, now));
    }
    refs.push(...(await deleteCardsCascade(db, plan.remove.map((i) => (byIndex.get(i) as Card).id))));
    await deleteUnusedImages(db, refs);
    return { created: plan.create.length, updated: plan.keep.length, removed: plan.remove.length };
  });
}

/** Kolik karet doplňovačky by úprava textu smazala (pro potvrzení v editoru). */
export async function countRemovedClozeCards(db: AppDB, existing: Card, newText: string): Promise<number> {
  if (existing.type !== 'cloze') return 0;
  const siblings = await db.cards.where('topicId').equals(existing.topicId).filter((c) => c.type === 'cloze' && c.question === existing.question).toArray();
  return planClozeGroup(siblings.map((c) => (c.type === 'cloze' ? c.clozeIndex : 1)), clozeGapCount(newText)).remove.length;
}

export async function setCardStarred(db: AppDB, id: string, starred: boolean): Promise<void> {
  await db.cards.update(id, { starred });
}

/** Resetuje postup karty – bude zase „nová“. Záznamy v historii zůstávají. */
export async function resetCardProgress(db: AppDB, cardId: string): Promise<void> {
  await db.reviewStates.delete(cardId);
}

/* ---------- Mazání (kaskádové) ---------- */

/** Smaže karty i se stavy a záznamy; vrátí id obrázků, které karty používaly (kandidáti na úklid). */
async function deleteCardsCascade(db: AppDB, cardIds: string[]): Promise<string[]> {
  if (cardIds.length === 0) return [];
  const refs = (await db.cards.bulkGet(cardIds)).flatMap((c) => c?.imageRefs ?? []);
  await db.reviewStates.bulkDelete(cardIds);
  await db.reviewLogs.where('cardId').anyOf(cardIds).delete();
  await db.cards.bulkDelete(cardIds);
  return refs;
}

const CASCADE_TABLES = (db: AppDB) => [
  db.subjects,
  db.topics,
  db.notes,
  db.cards,
  db.reviewStates,
  db.reviewLogs,
  db.examAttempts,
  db.images,
  db.imageBlobs,
  db.imageThumbs,
  db.topicImages,
  db.lessons,
  db.lessonProgress,
  db.blockResponses,
  db.lessonActivity,
  db.highlights,
  db.sectionMarks,
  db.sectionStates,
  db.mapNodes,
  db.mapEdges,
  db.mapResults,
];

export async function deleteCard(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', CASCADE_TABLES(db), async () => {
    const refs = await deleteCardsCascade(db, [id]);
    await deleteUnusedImages(db, refs);
  });
}

/**
 * Smaže lekce i s postupem, odpověďmi a záznamy čtení. Karty zůstanou bez vazby na lekci
 * a ostatní lekce přijdou o odkazy na smazané. Vrátí kandidáty na úklid obrázků.
 */
async function deleteLessonsInner(db: AppDB, lessonIds: string[]): Promise<string[]> {
  if (lessonIds.length === 0) return [];
  const gone = new Set(lessonIds);
  const lessons = (await db.lessons.bulkGet(lessonIds)).filter((l) => !!l);
  const refs = lessons.flatMap((l) => l.imageRefs);
  await db.lessonProgress.bulkDelete(lessonIds);
  await db.blockResponses.where('lessonId').anyOf(lessonIds).delete();
  await db.lessonActivity.where('lessonId').anyOf(lessonIds).delete();
  await db.cards
    .where('lessonId')
    .anyOf(lessonIds)
    .modify((c) => {
      delete c.lessonId;
      delete c.lessonPageId;
    });
  const subjectIds = [...new Set(lessons.map((l) => l.subjectId))];
  await db.lessons
    .where('subjectId')
    .anyOf(subjectIds)
    .filter((l) => !gone.has(l.id) && [...l.prerequisites, ...l.followUps].some((id) => gone.has(id)))
    .modify((l) => {
      l.prerequisites = l.prerequisites.filter((id) => !gone.has(id));
      l.followUps = l.followUps.filter((id) => !gone.has(id));
    });
  await unlinkMapContent(db, lessonIds);
  await db.lessons.bulkDelete(lessonIds);
  return refs;
}

export async function deleteLesson(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', CASCADE_TABLES(db), async () => {
    await deleteUnusedImages(db, await deleteLessonsInner(db, [id]));
  });
}

/** Smaže okruhy i s kartami, poznámkami, galerií a lekcemi; vrátí kandidáty na úklid obrázků. */
async function deleteTopicsInner(db: AppDB, topicIds: string[]): Promise<string[]> {
  if (topicIds.length === 0) return [];
  const lessonIds = (await db.lessons.where('topicId').anyOf(topicIds).primaryKeys()) as string[];
  const lessonRefs = await deleteLessonsInner(db, lessonIds);
  const cardIds = (await db.cards.where('topicId').anyOf(topicIds).primaryKeys()) as string[];
  const refs = await deleteCardsCascade(db, cardIds);
  const notes = await db.notes.where('topicId').anyOf(topicIds).toArray();
  refs.push(...notes.flatMap((n) => n.imageRefs ?? []));
  await deleteNoteMarks(db, notes.map((n) => n.id));
  await unlinkMapContent(db, notes.map((n) => n.id));
  // Mapa okruhu: uzly jeho skupiny, úprava uzlu okruhu v kostře a vazby, které se jich týkají.
  const mapIds = [...((await db.mapNodes.where('topicId').anyOf(topicIds).primaryKeys()) as string[]), ...topicIds.map((t) => `a:t:${t}`)];
  await db.mapNodes.bulkDelete(mapIds);
  await db.mapEdges.where('from').anyOf(mapIds).delete();
  await db.mapEdges.where('to').anyOf(mapIds).delete();
  await db.notes.bulkDelete(notes.map((n) => n.id));
  const gallery = await db.topicImages.where('topicId').anyOf(topicIds).toArray();
  refs.push(...gallery.map((g) => g.imageId));
  await db.topicImages.bulkDelete(gallery.map((g) => g.id));
  await db.topics.bulkDelete(topicIds);
  return [...refs, ...lessonRefs];
}

export async function deleteTopic(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', CASCADE_TABLES(db), async () => {
    await deleteUnusedImages(db, await deleteTopicsInner(db, [id]));
  });
}

async function deleteSubjectsInner(db: AppDB, subjectIds: string[]): Promise<void> {
  if (subjectIds.length === 0) return;
  const topicIds = (await db.topics.where('subjectId').anyOf(subjectIds).primaryKeys()) as string[];
  await deleteUnusedImages(db, await deleteTopicsInner(db, topicIds));
  // Záznamy a pokusy, které by mohly zůstat (např. bez karty), patří předmětu.
  await db.reviewLogs.where('subjectId').anyOf(subjectIds).delete();
  await db.examAttempts.where('subjectId').anyOf(subjectIds).delete();
  await db.mapNodes.where('subjectId').anyOf(subjectIds).delete();
  await db.mapEdges.where('subjectId').anyOf(subjectIds).delete();
  await db.mapResults.where('subjectId').anyOf(subjectIds).delete();
  await db.subjects.bulkDelete(subjectIds);
}

export async function deleteSubject(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', CASCADE_TABLES(db), () => deleteSubjectsInner(db, [id]));
}

/** Smaže jen ukázková data (předměty s isSample) i se vším navázaným. */
export async function deleteSampleData(db: AppDB): Promise<number> {
  return db.transaction('rw', CASCADE_TABLES(db), async () => {
    const ids = (await db.subjects.filter((s) => s.isSample).primaryKeys()) as string[];
    await deleteSubjectsInner(db, ids);
    return ids.length;
  });
}

/* ---------- Počty pro potvrzovací dialogy ---------- */

export async function countTopicContent(db: AppDB, topicId: string): Promise<{ cards: number; notes: number; lessons: number }> {
  const [cards, notes, lessons] = await Promise.all([
    db.cards.where('topicId').equals(topicId).count(),
    db.notes.where('topicId').equals(topicId).count(),
    db.lessons.where('topicId').equals(topicId).count(),
  ]);
  return { cards, notes, lessons };
}

export async function countSubjectContent(db: AppDB, subjectId: string): Promise<{ topics: number; cards: number; notes: number; lessons: number }> {
  const topicIds = (await db.topics.where('subjectId').equals(subjectId).primaryKeys()) as string[];
  const [cards, notes, lessons] = await Promise.all([
    db.cards.where('topicId').anyOf(topicIds).count(),
    db.notes.where('topicId').anyOf(topicIds).count(),
    db.lessons.where('subjectId').equals(subjectId).count(),
  ]);
  return { topics: topicIds.length, cards, notes, lessons };
}
