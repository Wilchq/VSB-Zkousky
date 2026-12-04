import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { createSelector } from '../../lib/anchor';
import { createSubject, createTopic, deleteNote, deleteSubject, deleteTopic, saveNote } from './content';
import { addHighlight, applyAnchorUpdates, deleteHighlight, ignoreLostHighlight, restoreHighlight, updateHighlight } from './highlights';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`highlights-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;
const TEXT = 'Buňka platí za práci molekulou ATP.';

async function seed() {
  const s = await createSubject(db, { name: 'Bio', color: 'green' }, NOW);
  const t = await createTopic(db, s.id, 'Buňka');
  const noteId = await saveNote(db, { topicId: t.id, title: 'Energie', content: TEXT }, NOW);
  const h = await addHighlight(db, { noteId, color: 'yellow', selector: createSelector(TEXT, 6, 11) }, NOW);
  await db.sectionMarks.add({ id: 'm1', noteId, slug: '', heading: 'Energie', index: -1, priority: 'exam', updatedAt: NOW });
  return { s, t, noteId, h };
}

describe('zvýraznění v databázi', () => {
  it('uloží citát a kontext, změní barvu a poznámku', async () => {
    const { h } = await seed();
    expect(await db.highlights.get(h.id)).toMatchObject({ exact: 'platí', prefix: 'Buňka ', color: 'yellow' });
    await updateHighlight(db, h.id, { color: 'red', comment: '  Proč?  ' }, NOW + 1);
    expect(await db.highlights.get(h.id)).toMatchObject({ color: 'red', comment: 'Proč?', updatedAt: NOW + 1 });
    await updateHighlight(db, h.id, { comment: '' }, NOW + 2);
    expect((await db.highlights.get(h.id))?.comment).toBeUndefined();
  });

  it('smazání jde vrátit, ale ne k neexistující poznámce', async () => {
    const { h, noteId } = await seed();
    const removed = await deleteHighlight(db, h.id);
    expect(await db.highlights.count()).toBe(0);
    expect(await restoreHighlight(db, removed!)).toBe(true);
    expect(await db.highlights.get(h.id)).toEqual(h);
    await deleteNote(db, noteId);
    expect(await restoreHighlight(db, h)).toBe(false);
    expect(await db.highlights.count()).toBe(0);
  });

  it('ukotvení: ztracené se označí a nemaže, znovu nalezené se vrátí', async () => {
    const { h } = await seed();
    await applyAnchorUpdates(db, [{ id: h.id, lost: true }], NOW + 1);
    expect(await db.highlights.get(h.id)).toMatchObject({ lost: true });
    await ignoreLostHighlight(db, h.id, NOW + 2);
    await applyAnchorUpdates(db, [{ id: h.id, lost: false, selector: createSelector('Nově: ' + TEXT, 12, 17) }], NOW + 3);
    const back = await db.highlights.get(h.id);
    expect(back).toMatchObject({ exact: 'platí', start: 12 });
    expect(back?.lost).toBeUndefined();
    expect(back?.lostIgnored).toBeUndefined();
  });

  it('úprava poznámky zvýraznění nesmaže', async () => {
    const { t, noteId } = await seed();
    await saveNote(db, { id: noteId, topicId: t.id, title: 'Energie', content: 'Úplně jiný text.' }, NOW + 1);
    expect(await db.highlights.count()).toBe(1);
  });

  it('smazání poznámky, okruhu i předmětu smaže zvýraznění a priority', async () => {
    let r = await seed();
    await deleteNote(db, r.noteId);
    expect([await db.highlights.count(), await db.sectionMarks.count()]).toEqual([0, 0]);
    r = await seed();
    await deleteTopic(db, r.t.id);
    expect([await db.highlights.count(), await db.sectionMarks.count()]).toEqual([0, 0]);
    r = await seed();
    await deleteSubject(db, r.s.id);
    expect([await db.highlights.count(), await db.sectionMarks.count()]).toEqual([0, 0]);
  });
});
