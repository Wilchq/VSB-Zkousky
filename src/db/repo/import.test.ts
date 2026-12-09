import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { buildMergePlan } from '../../lib/import/merge';
import { parseImportText } from '../../lib/import/parse';
import { TEXT_SAMPLE_JSON as SAMPLE_IMPORT_JSON } from '../../lib/import/sampleJson';
import { applyMergePlan, loadExistingForMerge } from './import';
import { createCard, createSubject, createTopic, saveNote } from './content';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`import-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;

async function importText(text: string, now = NOW) {
  const parsed = parseImportText(text);
  if (!parsed.data) throw new Error(parsed.errors.join('\n'));
  const plan = buildMergePlan(parsed.data, await loadExistingForMerge(db));
  return { plan, result: await applyMergePlan(db, plan, now) };
}

describe('zápis importu', () => {
  it('import ukázky vytvoří předmět, okruh, poznámku a karty', async () => {
    const { result } = await importText(SAMPLE_IMPORT_JSON);
    expect(result.totals.newCards).toBe(4);
    expect(await db.subjects.count()).toBe(1);
    expect(await db.topics.count()).toBe(1);
    expect(await db.notes.count()).toBe(1);
    expect(await db.cards.count()).toBe(4);
  });

  it('opakovaný import stejného souboru nevytvoří duplikáty', async () => {
    await importText(SAMPLE_IMPORT_JSON);
    const { plan } = await importText(SAMPLE_IMPORT_JSON, NOW + 1000);
    expect(plan.totals).toMatchObject({ newCards: 0, updatedCards: 0, unchangedCards: 4, newNotes: 0 });
    expect(await db.subjects.count()).toBe(1);
    expect(await db.cards.count()).toBe(4);
  });

  it('aktualizace zachová postup, záznamy i hvězdičku; nic se nemaže', async () => {
    const s = await createSubject(db, { name: 'Biologie', color: 'green' }, NOW);
    const t = await createTopic(db, s.id, 'Buňka');
    const card = await createCard(db, t.id, { type: 'flashcard', question: 'Proč má svalová buňka víc mitochondrií než tuková?', answer: 'stará', tags: [] }, NOW);
    const own = await createCard(db, t.id, { type: 'flashcard', question: 'Moje vlastní karta', answer: 'x', tags: [] }, NOW);
    await db.cards.update(card.id, { starred: true });
    await db.reviewStates.put({ cardId: card.id, ease: 2.2, intervalDays: 12, reps: 4, lapses: 1, dueDay: '2026-05-01', state: 'review' });
    await db.reviewLogs.add({ id: 'l1', cardId: card.id, topicId: t.id, subjectId: s.id, timestamp: NOW, studyDay: '2026-04-01', mode: 'srs', rating: 3, correct: true, wasNew: false, durationMs: 1 });

    await importText(SAMPLE_IMPORT_JSON);

    const updated = await db.cards.get(card.id);
    expect(updated).toMatchObject({ starred: true, createdAt: NOW, type: 'flashcard', answer: 'Spotřebuje víc ATP, a mitochondrie ho vyrábějí.' });
    expect(await db.reviewStates.get(card.id)).toMatchObject({ intervalDays: 12, reps: 4 });
    expect(await db.reviewLogs.count()).toBe(1);
    expect(await db.cards.get(own.id)).toBeDefined();
    expect(await db.subjects.count()).toBe(1);
    expect(await db.topics.count()).toBe(1);
    expect(await db.cards.count()).toBe(5);
    expect((await db.subjects.get(s.id))?.color).toBe('green');
  });
});

describe('skripta – pokračování přednášky', () => {
  const part = (notes: { id: string; nadpis: string }[], topic = '03 – Vesmír a jeho míry') =>
    JSON.stringify({
      verze: 2,
      predmet: 'Základy geografie',
      okruhy: [{ nazev: topic, poznamky: notes.map((n) => ({ ...n, obsah: `### ${n.nadpis}\nText.`, zdroj: 'Přednáška 3' })) }],
    });

  it('druhý import se stejným předmětem a okruhem poznámky doplní a nic nezduplikuje', async () => {
    await importText(part([{ id: 'zgeo-p03-1', nadpis: 'Jednotky vzdálenosti' }, { id: 'zgeo-p03-2', nadpis: 'Světelný rok' }]));
    const { plan } = await importText(part([{ id: 'zgeo-p03-3', nadpis: 'Parsek' }, { id: 'zgeo-p03-4', nadpis: 'Galaxie' }]), NOW + 1000);
    expect(plan.totals).toMatchObject({ newNotes: 2 });
    expect(await db.subjects.count()).toBe(1);
    expect(await db.topics.count()).toBe(1);
    const topic = (await db.topics.toArray())[0];
    const notes = await db.notes.where('topicId').equals(topic.id).toArray();
    expect(notes.map((n) => n.sourceKey).sort()).toEqual(['zgeo-p03-1', 'zgeo-p03-2', 'zgeo-p03-3', 'zgeo-p03-4']);

    // Opakované vložení první části nic nepřidá.
    await importText(part([{ id: 'zgeo-p03-1', nadpis: 'Jednotky vzdálenosti' }, { id: 'zgeo-p03-2', nadpis: 'Světelný rok' }]), NOW + 2000);
    expect(await db.notes.count()).toBe(4);
  });

  it('nový okruh z importu jde na konec předmětu', async () => {
    await importText(part([{ id: 'zgeo-p03-1', nadpis: 'Jednotky' }]));
    await importText(part([{ id: 'zgeo-p01-1', nadpis: 'Úvod' }], '01 – Úvod'), NOW + 1000);
    const topics = (await db.topics.toArray()).sort((a, b) => a.order - b.order);
    expect(topics.map((t) => t.name)).toEqual(['03 – Vesmír a jeho míry', '01 – Úvod']);
  });
});

describe('Přepracovat do nové podoby', () => {
  it('poznámky se spárují podle id (i ruční podle vlastního id), původní znění se uloží', async () => {
    await importText(JSON.stringify({ verze: 2, predmet: 'Bio', okruhy: [{ nazev: 'Buňka', poznamky: [{ id: 'bio-p01-1', nadpis: 'Jádro', obsah: 'Staré jádro.' }] }] }));
    const topic = (await db.topics.toArray())[0];
    const manualId = await saveNote(db, { topicId: topic.id, title: 'Moje', content: 'Můj starý text.' }, NOW);
    const file = {
      verze: 2,
      predmet: 'Bio',
      okruhy: [
        {
          nazev: 'Buňka',
          poznamky: [
            { id: 'bio-p01-1', nadpis: 'Jádro', obsah: '> [!kostka]\n> Nové jádro.' },
            { id: manualId, nadpis: 'Moje', obsah: '> [!kostka]\n> Můj {{nový}} text.' },
          ],
        },
      ],
    };
    const { plan } = await importText(JSON.stringify(file), NOW + 1000);
    expect(plan.totals).toMatchObject({ newNotes: 0, updatedNotes: 2 });
    expect(await db.notes.count()).toBe(2);
    const manual = await db.notes.get(manualId);
    expect(manual).toMatchObject({ content: '> [!kostka]\n> Můj {{nový}} text.', previousContent: 'Můj starý text.', previousAt: NOW + 1000 });
    expect(manual?.sourceKey).toBeUndefined();
    const imported = (await db.notes.toArray()).find((n) => n.sourceKey === 'bio-p01-1');
    expect(imported?.previousContent).toBe('Staré jádro.');

    // Opakovaný import beze změny původní znění zachová.
    const again = await importText(JSON.stringify(file), NOW + 2000);
    expect(again.plan.totals).toMatchObject({ unchangedNotes: 2 });
    expect((await db.notes.get(manualId))?.previousContent).toBe('Můj starý text.');
  });
});
