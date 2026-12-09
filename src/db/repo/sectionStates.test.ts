import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { createSubject, createTopic, deleteNote, saveNote } from './content';
import { applySectionStateUpdates, setSectionState } from './sectionStates';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`section-states-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;

async function note() {
  const s = await createSubject(db, { name: 'Bio', color: 'green' }, NOW);
  const t = await createTopic(db, s.id, 'Buňka');
  return saveNote(db, { topicId: t.id, title: 'Jádro', content: '## A\nx\n## B\ny' }, NOW);
}

describe('stavy sekcí (Umím / Ještě ne)', () => {
  it('jeden stav na sekci: přepis, zrušení, ukotvení', async () => {
    const noteId = await note();
    const a = { noteId, slug: 'a', heading: 'A', index: 0 };
    await setSectionState(db, a, 'notYet', NOW);
    await setSectionState(db, a, 'known', NOW + 1);
    const rows = await db.sectionStates.toArray();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'known', updatedAt: NOW + 1 });

    await applySectionStateUpdates(db, [{ id: rows[0].id, lost: true }], NOW + 2);
    expect((await db.sectionStates.get(rows[0].id))?.lost).toBe(true);

    await setSectionState(db, { ...a, slug: 'b', heading: 'B', index: 1 }, 'known', NOW + 3);
    await setSectionState(db, { ...a, slug: 'b', heading: 'B', index: 1 }, null, NOW + 4);
    expect(await db.sectionStates.count()).toBe(1);
  });

  it('neexistující poznámka nic neuloží, smazání poznámky stavy smaže', async () => {
    await setSectionState(db, { noteId: 'nic', slug: '', heading: '', index: 0 }, 'known', NOW);
    expect(await db.sectionStates.count()).toBe(0);
    const noteId = await note();
    await setSectionState(db, { noteId, slug: '', heading: '', index: 0 }, 'known', NOW);
    await deleteNote(db, noteId);
    expect(await db.sectionStates.count()).toBe(0);
  });
});
