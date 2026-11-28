import type { AppDB } from '../db';
import { newId } from '../db';
import type { Card, CardContent, Note, Subject, Topic } from '../../lib/model';
import type { PaletteKey } from '../../lib/palette';

/* ---------- Předměty ---------- */

export interface SubjectInput {
  name: string;
  color: PaletteKey;
  examDate?: string;
  examNote?: string;
}

function cleanSubject(input: SubjectInput): SubjectInput {
  return {
    name: input.name.trim(),
    color: input.color,
    examDate: input.examDate || undefined,
    examNote: input.examNote?.trim() || undefined,
  };
}

export async function createSubject(db: AppDB, input: SubjectInput, now: number, isSample = false): Promise<Subject> {
  const subject: Subject = { id: newId(), ...cleanSubject(input), isSample, createdAt: now };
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
  });
}

/* ---------- Okruhy ---------- */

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
  input: { id?: string; topicId: string; title: string; content: string },
  now: number,
): Promise<string> {
  if (input.id) {
    await db.notes.update(input.id, { title: input.title.trim(), content: input.content, updatedAt: now });
    return input.id;
  }
  const note: Note = { id: newId(), topicId: input.topicId, title: input.title.trim(), content: input.content, updatedAt: now };
  await db.notes.add(note);
  return note.id;
}

export async function deleteNote(db: AppDB, id: string): Promise<void> {
  await db.notes.delete(id);
}

/* ---------- Karty ---------- */

/** Sestaví kartu z obsahu – zachová identitu, sourceKey, hvězdičku a datum vytvoření. */
export function buildCard(
  content: CardContent,
  base: Pick<Card, 'id' | 'topicId' | 'starred' | 'createdAt' | 'sourceKey'>,
  now: number,
): Card {
  const common = {
    id: base.id,
    topicId: base.topicId,
    question: content.question,
    explanation: content.explanation?.trim() ? content.explanation : undefined,
    tags: content.tags,
    starred: base.starred,
    sourceKey: base.sourceKey,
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
  }
}

export async function createCard(db: AppDB, topicId: string, content: CardContent, now: number): Promise<Card> {
  const card = buildCard(content, { id: newId(), topicId, starred: false, createdAt: now }, now);
  await db.cards.add(card);
  return card;
}

/** Úprava karty – postup učení (ReviewState, záznamy) zůstává. */
export async function updateCard(db: AppDB, id: string, content: CardContent, now: number): Promise<void> {
  await db.transaction('rw', db.cards, async () => {
    const existing = await db.cards.get(id);
    if (!existing) throw new Error('Karta neexistuje.');
    await db.cards.put(buildCard(content, existing, now));
  });
}

export async function setCardStarred(db: AppDB, id: string, starred: boolean): Promise<void> {
  await db.cards.update(id, { starred });
}

/** Resetuje postup karty – bude zase „nová“. Záznamy v historii zůstávají. */
export async function resetCardProgress(db: AppDB, cardId: string): Promise<void> {
  await db.reviewStates.delete(cardId);
}

/* ---------- Mazání (kaskádové) ---------- */

async function deleteCardsCascade(db: AppDB, cardIds: string[]): Promise<void> {
  if (cardIds.length === 0) return;
  await db.reviewStates.bulkDelete(cardIds);
  await db.reviewLogs.where('cardId').anyOf(cardIds).delete();
  await db.cards.bulkDelete(cardIds);
}

const CASCADE_TABLES = (db: AppDB) => [db.subjects, db.topics, db.notes, db.cards, db.reviewStates, db.reviewLogs, db.examAttempts];

export async function deleteCard(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', CASCADE_TABLES(db), () => deleteCardsCascade(db, [id]));
}

async function deleteTopicsInner(db: AppDB, topicIds: string[]): Promise<void> {
  if (topicIds.length === 0) return;
  const cardIds = (await db.cards.where('topicId').anyOf(topicIds).primaryKeys()) as string[];
  await deleteCardsCascade(db, cardIds);
  await db.notes.where('topicId').anyOf(topicIds).delete();
  await db.topics.bulkDelete(topicIds);
}

export async function deleteTopic(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', CASCADE_TABLES(db), () => deleteTopicsInner(db, [id]));
}

async function deleteSubjectsInner(db: AppDB, subjectIds: string[]): Promise<void> {
  if (subjectIds.length === 0) return;
  const topicIds = (await db.topics.where('subjectId').anyOf(subjectIds).primaryKeys()) as string[];
  await deleteTopicsInner(db, topicIds);
  // Záznamy a pokusy, které by mohly zůstat (např. bez karty), patří předmětu.
  await db.reviewLogs.where('subjectId').anyOf(subjectIds).delete();
  await db.examAttempts.where('subjectId').anyOf(subjectIds).delete();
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

export async function countTopicContent(db: AppDB, topicId: string): Promise<{ cards: number; notes: number }> {
  const [cards, notes] = await Promise.all([
    db.cards.where('topicId').equals(topicId).count(),
    db.notes.where('topicId').equals(topicId).count(),
  ]);
  return { cards, notes };
}

export async function countSubjectContent(db: AppDB, subjectId: string): Promise<{ topics: number; cards: number; notes: number }> {
  const topicIds = (await db.topics.where('subjectId').equals(subjectId).primaryKeys()) as string[];
  const [cards, notes] = await Promise.all([
    db.cards.where('topicId').anyOf(topicIds).count(),
    db.notes.where('topicId').anyOf(topicIds).count(),
  ]);
  return { topics: topicIds.length, cards, notes };
}
