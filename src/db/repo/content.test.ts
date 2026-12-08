import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import {
  countSubjectContent,
  createCard,
  createSubject,
  createTopic,
  deleteSampleData,
  deleteSubject,
  deleteTopic,
  moveTopic,
  resetCardProgress,
  saveClozeGroup,
  setScriptPosition,
  setSubjectBookView,
  updateCard,
} from './content';
import { loadSampleData } from './sample';

let db: AppDB;
let n = 0;

beforeEach(() => {
  db = createDb(`test-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;

async function seed() {
  const s = await createSubject(db, { name: 'Matematika', color: 'blue' }, NOW);
  const t1 = await createTopic(db, s.id, 'Derivace');
  const t2 = await createTopic(db, s.id, 'Integrály');
  const c = await createCard(db, t1.id, { type: 'flashcard', question: 'Q', answer: 'A', tags: [] }, NOW);
  await db.reviewStates.put({ cardId: c.id, ease: 2.5, intervalDays: 10, reps: 3, lapses: 0, dueDay: '2026-01-01', state: 'review' });
  await db.reviewLogs.add({
    id: 'log1',
    cardId: c.id,
    topicId: t1.id,
    subjectId: s.id,
    timestamp: NOW,
    studyDay: '2026-01-01',
    mode: 'srs',
    rating: 3,
    correct: true,
    wasNew: true,
    durationMs: 1000,
  });
  return { s, t1, t2, c };
}

describe('správa obsahu', () => {
  it('předmět si pamatuje volbu Lekce | Skripta a pozici čtení', async () => {
    const { s } = await seed();
    expect((await db.subjects.get(s.id))?.bookView).toBeUndefined();
    await setSubjectBookView(db, s.id, 'script');
    await setScriptPosition(db, s.id, 'n-abc-l3');
    expect(await db.subjects.get(s.id)).toMatchObject({ bookView: 'script', scriptPosition: 'n-abc-l3', name: 'Matematika' });
  });

  it('okruhy mají pořadí a jdou posouvat', async () => {
    const { s, t1, t2 } = await seed();
    expect(t1.order).toBe(0);
    expect(t2.order).toBe(1);
    await moveTopic(db, t2.id, -1);
    const sorted = (await db.topics.where('subjectId').equals(s.id).toArray()).sort((a, b) => a.order - b.order);
    expect(sorted.map((t) => t.name)).toEqual(['Integrály', 'Derivace']);
    await moveTopic(db, t2.id, -1); // už je nahoře – nic se nestane
    expect((await db.topics.get(t2.id))?.order).toBe(0);
  });

  it('úprava karty zachová postup i hvězdičku', async () => {
    const { c } = await seed();
    await db.cards.update(c.id, { starred: true });
    await updateCard(db, c.id, { type: 'mcq', question: 'Nová', options: ['a', 'b'], correctIndex: 0, tags: [] }, NOW + 5);
    const card = await db.cards.get(c.id);
    expect(card?.type).toBe('mcq');
    expect(card?.starred).toBe(true);
    expect(card?.createdAt).toBe(NOW);
    expect(card?.updatedAt).toBe(NOW + 5);
    expect(await db.reviewStates.get(c.id)).toBeDefined();
    await resetCardProgress(db, c.id);
    expect(await db.reviewStates.get(c.id)).toBeUndefined();
  });

  it('smazání okruhu je kaskádové', async () => {
    const { t1, t2, c } = await seed();
    await deleteTopic(db, t1.id);
    expect(await db.cards.get(c.id)).toBeUndefined();
    expect(await db.reviewStates.get(c.id)).toBeUndefined();
    expect(await db.reviewLogs.count()).toBe(0);
    expect(await db.topics.get(t2.id)).toBeDefined();
  });

  it('smazání předmětu je kaskádové', async () => {
    const { s } = await seed();
    expect(await countSubjectContent(db, s.id)).toEqual({ topics: 2, cards: 1, notes: 0, lessons: 0 });
    await deleteSubject(db, s.id);
    expect(await db.subjects.count()).toBe(0);
    expect(await db.topics.count()).toBe(0);
    expect(await db.cards.count()).toBe(0);
    expect(await db.reviewLogs.count()).toBe(0);
  });

  it('ukázková data: načtení a smazání jen ukázky', async () => {
    const { s } = await seed();
    const sampleId = await loadSampleData(db, NOW, '2026-03-01');
    const sample = await db.subjects.get(sampleId);
    expect(sample?.isSample).toBe(true);
    expect(sample?.examDate).toBe('2026-03-15');
    const counts = await countSubjectContent(db, sampleId);
    expect(counts.topics).toBe(3);
    expect(counts.cards).toBeGreaterThanOrEqual(18);
    const types = new Set((await db.cards.toArray()).map((c) => c.type));
    expect(types).toEqual(new Set(['flashcard', 'mcq', 'truefalse', 'open', 'cloze']));
    expect(counts.lessons).toBe(3);

    // tři vlastní SVG obrázky: v poznámce + galerii, u karty mcq a v lekci + galerii
    expect(await db.images.count()).toBe(3);
    expect(await db.topicImages.count()).toBe(2);
    const lessons = await db.lessons.toArray();
    expect(lessons.find((l) => l.sourceKey === 'uk-genetika-l1')?.prerequisites).toEqual([lessons.find((l) => l.sourceKey === 'uk-bunka-l1')?.id]);
    expect(lessons.flatMap((l) => l.imageRefs).length).toBe(1);
    expect((await db.cards.toArray()).filter((c) => c.lessonId).length).toBeGreaterThanOrEqual(3);
    expect((await db.cards.toArray()).filter((c) => c.image).length).toBe(1);

    // Malá myšlenková mapa: 7 uzlů navíc a 13 vazeb – všechny odkazy (okruhy, lekce, pojem ATP) se dohledaly.
    const mapNodes = await db.mapNodes.where('subjectId').equals(sampleId).toArray();
    expect(mapNodes).toHaveLength(7);
    expect(mapNodes.every((m) => m.origin === 'import' && m.topicId)).toBe(true);
    expect(await db.mapEdges.where('subjectId').equals(sampleId).count()).toBe(13);

    // Ukázkový kurz: 2 moduly, 3 lekce, karty kurzu navázané na lekce.
    const course = (await db.subjects.where('kind').equals('course').first())!;
    expect(course).toMatchObject({ name: 'Ukázka – Python', isSample: true, course: { variant: 'Rychlý start', inReview: true } });
    const courseCounts = await countSubjectContent(db, course.id);
    expect(courseCounts).toMatchObject({ topics: 2, lessons: 3 });
    expect(await db.lessons.count()).toBe(6);
    expect((await db.lessons.where('subjectId').equals(course.id).toArray()).some((l) => l.pages.some((p) => p.blocks.some((b) => b.type === 'task')))).toBe(true);

    expect(await deleteSampleData(db)).toBe(2);
    expect(await db.images.count()).toBe(0);
    expect(await db.lessons.count()).toBe(0);
    expect(await db.subjects.toArray()).toEqual([s]);
    expect(await db.topics.count()).toBe(2);
    expect(await db.cards.count()).toBe(1);
  });
});

describe('doplňovačka jako skupina karet', () => {
  it('nová = karta na mezeru; úprava zachová postup a přidá / odebere mezery', async () => {
    const s = await createSubject(db, { name: 'Zeměpis', color: 'blue' }, NOW);
    const t = await createTopic(db, s.id, 'Evropa');
    const text = 'Hlavní město {{Francie}} je {{Paříž}}.';
    expect(await saveClozeGroup(db, t.id, undefined, { type: 'cloze', question: text, clozeIndex: 1, tags: [] }, NOW)).toEqual({ created: 2, updated: 0, removed: 0 });
    const cards = await db.cards.toArray();
    expect(cards.map((c) => (c.type === 'cloze' ? c.clozeIndex : 0)).sort()).toEqual([1, 2]);
    const first = cards.find((c) => c.type === 'cloze' && c.clozeIndex === 1)!;
    const second = cards.find((c) => c.type === 'cloze' && c.clozeIndex === 2)!;
    await db.reviewStates.put({ cardId: first.id, ease: 2.5, intervalDays: 5, reps: 2, lapses: 0, dueDay: '2026-01-01', state: 'review' });

    // Tři mezery: první dvě zůstanou, třetí je nová.
    const three = `${text} Leží na {{Seině}}.`;
    expect(await saveClozeGroup(db, t.id, second, { type: 'cloze', question: three, clozeIndex: 2, tags: [] }, NOW + 1)).toEqual({ created: 1, updated: 2, removed: 0 });
    expect(await db.cards.count()).toBe(3);
    expect((await db.cards.get(first.id))?.question).toBe(three);
    expect(await db.reviewStates.get(first.id)).toBeDefined();

    // Jedna mezera: karty 2 a 3 se smažou, první si nechá postup.
    const updated = (await db.cards.get(first.id))!;
    expect(await saveClozeGroup(db, t.id, updated, { type: 'cloze', question: 'Hlavní město Francie je {{Paříž}}.', clozeIndex: 1, tags: [] }, NOW + 2)).toEqual({
      created: 0,
      updated: 1,
      removed: 2,
    });
    expect(await db.cards.count()).toBe(1);
    expect(await db.reviewStates.get(first.id)).toBeDefined();
  });
});
