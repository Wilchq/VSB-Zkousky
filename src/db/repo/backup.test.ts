import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { createBackup, parseBackupText } from '../../lib/backup';
import { SAMPLE_BACKUP_DATA } from '../../lib/backup.fixture';
import { SCHEMA_VERSION } from '../../lib/schemaVersion';
import { clearAllData, exportAllData, loadImageBytes, replaceAllData } from './backup';
import { createSubject } from './content';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`backup-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const IMG = 'a'.repeat(64);
const images = new Map([[IMG, { data: new Uint8Array([1, 2, 3]).buffer, thumb: new Uint8Array([9]).buffer }]]);

describe('záloha v databázi', () => {
  it('obnova nahradí všechna data (včetně obrázků) a export vrátí totéž', async () => {
    await createSubject(db, { name: 'Stará data', color: 'red' }, 1);
    const parsed = parseBackupText(JSON.stringify(createBackup(SAMPLE_BACKUP_DATA, 10)));
    await replaceAllData(db, parsed.backup!.data, images);
    const exported = await exportAllData(db);
    for (const key of Object.keys(SAMPLE_BACKUP_DATA) as (keyof typeof SAMPLE_BACKUP_DATA)[]) {
      expect(exported[key]).toEqual(expect.arrayContaining(SAMPLE_BACKUP_DATA[key] as unknown[]));
      expect(exported[key]).toHaveLength(SAMPLE_BACKUP_DATA[key].length);
    }
    expect((await db.subjects.toArray()).map((s) => s.name)).toEqual(['Bio', 'Python od nuly']);
    expect([...(await loadImageBytes(db, IMG))]).toEqual([1, 2, 3]);
    expect(await db.imageThumbs.count()).toBe(1);
  });

  it('smazání všech dat maže i obrázky', async () => {
    await replaceAllData(db, SAMPLE_BACKUP_DATA, images);
    await clearAllData(db);
    const exported = await exportAllData(db);
    expect(Object.values(exported).every((rows) => rows.length === 0)).toBe(true);
    expect(await db.imageBlobs.count()).toBe(0);
  });
});

describe('upgrade databáze 1 → 2', () => {
  it('data z verze 1 zůstanou a dostanou imageRefs', async () => {
    const name = `upgrade-${n++}`;
    const old = new Dexie(name);
    old.version(1).stores({
      subjects: 'id, name, isSample',
      topics: 'id, subjectId, [subjectId+order]',
      notes: 'id, topicId, sourceKey',
      cards: 'id, topicId, type, sourceKey, starred',
      reviewStates: 'cardId, dueDay, state',
      reviewLogs: 'id, cardId, topicId, subjectId, studyDay, timestamp, mode',
      studySessions: 'id, startedAt, subjectId',
      examAttempts: 'id, subjectId, finishedAt',
      activeRuns: 'id, kind',
      contentSync: 'fileKey',
      settings: 'id',
    });
    await old.table('subjects').add({ id: 's1', name: 'Bio', color: 'green', isSample: false, createdAt: 1 });
    await old.table('topics').add({ id: 't1', subjectId: 's1', name: 'A', order: 0 });
    await old.table('notes').add({ id: 'n1', topicId: 't1', title: 'N', content: 'x', updatedAt: 1 });
    await old.table('cards').add({ id: 'c1', topicId: 't1', type: 'flashcard', question: 'Q', answer: 'A', tags: [], starred: true, createdAt: 1, updatedAt: 1 });
    await old.table('reviewStates').add({ cardId: 'c1', ease: 2.5, intervalDays: 9, reps: 3, lapses: 0, dueDay: '2026-01-01', state: 'review' });
    old.close();

    const upgraded = createDb(name);
    expect(upgraded.verno).toBe(SCHEMA_VERSION);
    expect(await upgraded.cards.get('c1')).toMatchObject({ question: 'Q', starred: true, imageRefs: [] });
    expect(await upgraded.notes.get('n1')).toMatchObject({ content: 'x', imageRefs: [] });
    expect(await upgraded.reviewStates.get('c1')).toMatchObject({ intervalDays: 9 });
    expect(await upgraded.images.count()).toBe(0);
    upgraded.close();
    await upgraded.delete();
  });
});

describe('upgrade databáze 2 → 3', () => {
  it('data z verze 2 zůstanou beze změny a přibudou prázdné tabulky lekcí', async () => {
    const name = `upgrade-${n++}`;
    const old = new Dexie(name);
    old.version(2).stores({
      subjects: 'id, name, isSample',
      topics: 'id, subjectId, [subjectId+order]',
      notes: 'id, topicId, sourceKey, *imageRefs',
      cards: 'id, topicId, type, sourceKey, starred, *imageRefs',
      reviewStates: 'cardId, dueDay, state',
      reviewLogs: 'id, cardId, topicId, subjectId, studyDay, timestamp, mode',
      studySessions: 'id, startedAt, subjectId',
      examAttempts: 'id, subjectId, finishedAt',
      activeRuns: 'id, kind',
      contentSync: 'fileKey',
      settings: 'id',
      images: 'id, createdAt',
      imageBlobs: 'id',
      imageThumbs: 'id',
      topicImages: 'id, topicId, imageId, [topicId+order], sourceKey',
    });
    await old.table('subjects').add({ id: 's1', name: 'Bio', color: 'green', isSample: false, createdAt: 1 });
    await old.table('cards').add({ id: 'c1', topicId: 't1', type: 'flashcard', question: 'Q', answer: 'A', tags: [], starred: false, imageRefs: ['x'], createdAt: 1, updatedAt: 1 });
    await old.table('reviewStates').add({ cardId: 'c1', ease: 2.5, intervalDays: 9, reps: 3, lapses: 0, dueDay: '2026-01-01', state: 'review' });
    await old.table('topicImages').add({ id: 'g1', topicId: 't1', imageId: 'x', caption: 'C', order: 0 });
    old.close();

    const upgraded = createDb(name);
    expect(upgraded.verno).toBe(SCHEMA_VERSION);
    expect(await upgraded.cards.get('c1')).toEqual({ id: 'c1', topicId: 't1', type: 'flashcard', question: 'Q', answer: 'A', tags: [], starred: false, imageRefs: ['x'], createdAt: 1, updatedAt: 1 });
    expect(await upgraded.reviewStates.get('c1')).toMatchObject({ intervalDays: 9 });
    expect(await upgraded.topicImages.count()).toBe(1);
    expect(await upgraded.lessons.count()).toBe(0);
    expect(await upgraded.lessonProgress.count()).toBe(0);
    expect(await upgraded.cards.where('lessonId').equals('x').count()).toBe(0);
    upgraded.close();
    await upgraded.delete();
  });
});

describe('upgrade databáze 3 → 4', () => {
  it('poznámky, lekce i postup zůstanou, přibudou prázdné tabulky zvýraznění a priorit', async () => {
    const name = `upgrade-${n++}`;
    const old = new Dexie(name);
    old.version(3).stores({
      subjects: 'id, name, isSample',
      topics: 'id, subjectId, [subjectId+order]',
      notes: 'id, topicId, sourceKey, *imageRefs',
      cards: 'id, topicId, type, sourceKey, starred, *imageRefs, lessonId',
      reviewStates: 'cardId, dueDay, state',
      reviewLogs: 'id, cardId, topicId, subjectId, studyDay, timestamp, mode',
      studySessions: 'id, startedAt, subjectId',
      examAttempts: 'id, subjectId, finishedAt',
      activeRuns: 'id, kind',
      contentSync: 'fileKey',
      settings: 'id',
      images: 'id, createdAt',
      imageBlobs: 'id',
      imageThumbs: 'id',
      topicImages: 'id, topicId, imageId, [topicId+order], sourceKey',
      lessons: 'id, subjectId, topicId, [topicId+order], sourceKey, *imageRefs',
      lessonProgress: 'lessonId, subjectId, lastOpenedAt',
      blockResponses: 'id, lessonId',
      lessonActivity: 'id, lessonId, subjectId, studyDay',
    });
    const note = { id: 'n1', topicId: 't1', title: 'N', content: '## Nadpis\nText', imageRefs: [], updatedAt: 1 };
    await old.table('subjects').add({ id: 's1', name: 'Bio', color: 'green', isSample: false, createdAt: 1, bookView: 'script', scriptPosition: 'note-n1' });
    await old.table('notes').add(note);
    await old.table('lessonProgress').add({ lessonId: 'l1', subjectId: 's1', startedAt: 1, lastOpenedAt: 2, readingMs: 5 });
    old.close();

    const upgraded = createDb(name);
    expect(upgraded.verno).toBe(SCHEMA_VERSION);
    expect(await upgraded.notes.get('n1')).toEqual(note);
    expect(await upgraded.subjects.get('s1')).toMatchObject({ bookView: 'script', scriptPosition: 'note-n1' });
    expect(await upgraded.lessonProgress.get('l1')).toMatchObject({ readingMs: 5 });
    expect(await upgraded.highlights.count()).toBe(0);
    expect(await upgraded.sectionMarks.where('noteId').equals('n1').count()).toBe(0);
    upgraded.close();
    await upgraded.delete();
  });
});

describe('upgrade databáze 4 → 5', () => {
  it('existující předměty dostanou kind „subject“, ostatní data zůstanou', async () => {
    const name = `upgrade-${n++}`;
    const old = new Dexie(name);
    old.version(4).stores({
      subjects: 'id, name, isSample',
      topics: 'id, subjectId, [subjectId+order]',
      notes: 'id, topicId, sourceKey, *imageRefs',
      cards: 'id, topicId, type, sourceKey, starred, *imageRefs, lessonId',
      reviewStates: 'cardId, dueDay, state',
      reviewLogs: 'id, cardId, topicId, subjectId, studyDay, timestamp, mode',
      studySessions: 'id, startedAt, subjectId',
      examAttempts: 'id, subjectId, finishedAt',
      activeRuns: 'id, kind',
      contentSync: 'fileKey',
      settings: 'id',
      images: 'id, createdAt',
      imageBlobs: 'id',
      imageThumbs: 'id',
      topicImages: 'id, topicId, imageId, [topicId+order], sourceKey',
      lessons: 'id, subjectId, topicId, [topicId+order], sourceKey, *imageRefs',
      lessonProgress: 'lessonId, subjectId, lastOpenedAt',
      blockResponses: 'id, lessonId',
      lessonActivity: 'id, lessonId, subjectId, studyDay',
      highlights: 'id, noteId',
      sectionMarks: 'id, noteId',
    });
    await old.table('subjects').bulkAdd([
      { id: 's1', name: 'Bio', color: 'green', isSample: false, createdAt: 1, examDate: '2026-06-01', bookView: 'script' },
      { id: 's2', name: 'Ukázka', color: 'teal', isSample: true, createdAt: 2 },
    ]);
    await old.table('highlights').add({ id: 'h1', noteId: 'n1', color: 'yellow', exact: 'x', prefix: '', suffix: '', start: 0, createdAt: 1, updatedAt: 1 });
    old.close();

    const upgraded = createDb(name);
    expect(upgraded.verno).toBe(SCHEMA_VERSION);
    expect(await upgraded.subjects.get('s1')).toEqual({ id: 's1', name: 'Bio', color: 'green', isSample: false, createdAt: 1, examDate: '2026-06-01', bookView: 'script', kind: 'subject' });
    expect(await upgraded.subjects.where('kind').equals('subject').count()).toBe(2);
    expect(await upgraded.subjects.where('kind').equals('course').count()).toBe(0);
    expect(await upgraded.highlights.count()).toBe(1);
    // Verze 7: prázdná tabulka stavů sekcí.
    expect(await upgraded.sectionStates.count()).toBe(0);
    upgraded.close();
    await upgraded.delete();
  });
});
