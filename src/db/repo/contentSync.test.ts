import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { findRemovedContentCards, syncContentFiles } from './contentSync';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`sync-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const card = (id: string, otazka = `Otázka ${id}`) => ({ id, typ: 'flashcard', otazka, odpoved: 'A' });
const bio = (karty: unknown[]) => JSON.stringify({ verze: 1, predmet: 'Biologie', okruhy: [{ nazev: 'Buňka', karty }] });
const loaders = (files: Record<string, string>) => Object.fromEntries(Object.entries(files).map(([k, v]) => [k, async () => v]));

describe('synchronizace content/', () => {
  it('nový soubor se naimportuje, nezměněný se přeskočí, změněný sloučí', async () => {
    const r1 = await syncContentFiles(db, loaders({ '/content/bio.json': bio([card('bio-1'), card('bio-2')]) }), 1);
    expect(r1).toMatchObject([{ subjectName: 'Biologie', totals: { newCards: 2 }, errors: [] }]);

    const r2 = await syncContentFiles(db, loaders({ '/content/bio.json': bio([card('bio-1'), card('bio-2')]) }), 2);
    expect(r2).toEqual([]);

    // Postup karty bio-1 musí přežít úpravu textu.
    const c1 = (await db.cards.where('sourceKey').equals('bio-1').first())!;
    await db.reviewStates.put({ cardId: c1.id, ease: 2.5, intervalDays: 9, reps: 3, lapses: 0, dueDay: '2026-01-01', state: 'review' });

    const r3 = await syncContentFiles(db, loaders({ '/content/bio.json': bio([card('bio-1', 'Upravená otázka'), card('bio-3')]) }), 3);
    expect(r3[0].totals).toMatchObject({ newCards: 1, updatedCards: 1 });
    expect((await db.cards.get(c1.id))?.question).toBe('Upravená otázka');
    expect(await db.reviewStates.get(c1.id)).toBeDefined();
    expect(await db.cards.count()).toBe(3); // bio-2 se nesmazala

    const removed = await findRemovedContentCards(db);
    expect(removed.map((c) => c.sourceKey)).toEqual(['bio-2']);
  });

  it('chybný soubor se nenaimportuje a vrátí chyby', async () => {
    const r = await syncContentFiles(db, loaders({ '/content/x.json': bio([{ typ: 'flashcard', otazka: 'bez id', odpoved: 'a' }]) }), 1);
    expect(r[0].errors[0]).toMatch(/chybí povinné pole „id“/);
    expect(await db.cards.count()).toBe(0);
    expect(await db.contentSync.count()).toBe(0);
  });

  it('smazaný soubor: jeho karty jsou „zmizelé“, ale zůstanou', async () => {
    await syncContentFiles(db, loaders({ '/content/bio.json': bio([card('bio-1')]) }), 1);
    await syncContentFiles(db, loaders({}), 2);
    expect((await findRemovedContentCards(db)).map((c) => c.sourceKey)).toEqual(['bio-1']);
    expect(await db.cards.count()).toBe(1);
  });
});
