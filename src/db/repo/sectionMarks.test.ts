import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { createSubject, createTopic, saveNote } from './content';
import { setHighlightHeadings, addHighlight } from './highlights';
import { applySectionMarkUpdates, setSectionPriority } from './sectionMarks';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`marks-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;

async function seed() {
  const s = await createSubject(db, { name: 'Bio', color: 'green' }, NOW);
  const t = await createTopic(db, s.id, 'Buňka');
  return saveNote(db, { topicId: t.id, title: 'Energie', content: '## Dýchání\nText' }, NOW);
}

describe('priority sekcí v databázi', () => {
  it('nastaví, změní a zruší prioritu sekce i celé poznámky', async () => {
    const noteId = await seed();
    const section = { noteId, slug: 'dychani', heading: 'Dýchání', index: 0 };
    await setSectionPriority(db, section, 'exam', NOW);
    await setSectionPriority(db, section, 'skip', NOW + 1);
    await setSectionPriority(db, { noteId, slug: '', heading: 'Energie', index: -1 }, 'exam', NOW);
    const marks = await db.sectionMarks.toArray();
    expect(marks.map((m) => [m.slug, m.priority]).sort()).toEqual([
      ['', 'exam'],
      ['dychani', 'skip'],
    ]);
    await setSectionPriority(db, section, null, NOW + 2);
    expect(await db.sectionMarks.count()).toBe(1);
    // k neexistující poznámce se nic neuloží
    await setSectionPriority(db, { ...section, noteId: 'nic' }, 'exam', NOW);
    expect(await db.sectionMarks.count()).toBe(1);
  });

  it('ukotvení přepíše nadpis a pořadí, ztracenou prioritu nemaže', async () => {
    const noteId = await seed();
    await setSectionPriority(db, { noteId, slug: 'dychani', heading: 'Dýchání', index: 0 }, 'exam', NOW);
    const [m] = await db.sectionMarks.toArray();
    await applySectionMarkUpdates(db, [{ id: m.id, lost: true }], NOW + 1);
    expect(await db.sectionMarks.get(m.id)).toMatchObject({ lost: true, priority: 'exam' });
    await applySectionMarkUpdates(db, [{ id: m.id, slug: 'bunecne-dychani', heading: 'Buněčné dýchání', index: 1, lost: false }], NOW + 2);
    const back = await db.sectionMarks.get(m.id);
    expect(back).toMatchObject({ slug: 'bunecne-dychani', heading: 'Buněčné dýchání', index: 1 });
    expect(back?.lost).toBeUndefined();
  });

  it('nadpis sekce u zvýraznění', async () => {
    const noteId = await seed();
    const h = await addHighlight(db, { noteId, color: 'blue', selector: { exact: 'Text', prefix: '', suffix: '', start: 8 } }, NOW);
    await setHighlightHeadings(db, [{ id: h.id, heading: 'Dýchání' }], NOW + 1);
    expect(await db.highlights.get(h.id)).toMatchObject({ heading: 'Dýchání', updatedAt: NOW + 1 });
  });
});
