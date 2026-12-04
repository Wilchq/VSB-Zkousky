import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import type { ImageProcessor } from '../../lib/imageProcessing';
import { detectImageMime } from '../../lib/images';
import { buildMergePlan, planHasChanges } from '../../lib/import/merge';
import { readPackage } from '../../lib/import/package';
import { validateImportValue } from '../../lib/import/parse';
import { lessonL1, lessonL2, v3File } from '../../lib/import/v3.fixture';
import { DEFAULT_SETTINGS } from '../../lib/model';
import { applyMergePlan, loadExistingForMerge } from './import';
import { countTopicContent, deleteLesson, deleteSampleData, deleteSubject, deleteTopic, setSubjectStyle } from './content';
import { preparePackageImages } from './packageImport';
import { loadDailyQueue } from './review';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`lessons-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

const NOW = 1_700_000_000_000;
type Json = Record<string, unknown>;

async function plan(value: unknown) {
  const parsed = validateImportValue(value);
  if (!parsed.data) throw new Error(parsed.errors.join('\n'));
  return buildMergePlan(parsed.data, await loadExistingForMerge(db));
}

async function importValue(value: unknown, now = NOW, options: { isSample?: boolean } = {}) {
  const p = await plan(value);
  return { plan: p, result: await applyMergePlan(db, p, now, options) };
}

const byKey = async (key: string) => (await db.lessons.where('sourceKey').equals(key).first())!;
const cardByKey = async (key: string) => (await db.cards.where('sourceKey').equals(key).first())!;

describe('import lekcí', () => {
  it('vytvoří lekce s vazbami, styl předmětu a karty navázané na lekce', async () => {
    const { plan: p } = await importValue(v3File());
    expect(p.totals).toMatchObject({ newLessons: 2, newCards: 3 });
    expect(p.style).toEqual({ value: 'porozumeni', reason: 'Procesy na sebe logicky navazují.', apply: true });
    expect(p.warnings).toEqual([]);

    const subject = (await db.subjects.toArray())[0];
    expect(subject.style).toBe('porozumeni');
    const l1 = await byKey('bio-l1');
    const l2 = await byKey('bio-l2');
    expect(l1).toMatchObject({ subjectId: subject.id, order: 0, title: 'Proč buňka potřebuje energii', followUps: [l2.id], prerequisites: [], difficulty: 1 });
    expect(l2).toMatchObject({ order: 1, prerequisites: [l1.id], followUps: [] });
    expect(l1.pages.map((pg) => pg.id)).toEqual(['energie', 's2', 'shrnuti']);

    expect(await cardByKey('bio-1')).toMatchObject({ lessonId: l1.id, lessonPageId: 'energie' });
    expect(await cardByKey('bio-2')).toMatchObject({ lessonId: l2.id });
    expect((await cardByKey('bio-2')).lessonPageId).toBeUndefined();
    expect((await cardByKey('bio-3')).lessonId).toBeUndefined();
  });

  it('opakovaný import = 0 změn', async () => {
    await importValue(v3File());
    const p = await plan(v3File());
    expect(p.totals).toMatchObject({ newLessons: 0, updatedLessons: 0, unchangedLessons: 2, newCards: 0, updatedCards: 0, unchangedCards: 3 });
    expect(p.style?.apply).toBe(false);
    expect(planHasChanges(p)).toBe(false);
  });

  it('změněná lekce = aktualizace; postup, odpovědi i ruční pořadí zůstanou', async () => {
    await importValue(v3File());
    const l1 = await byKey('bio-l1');
    const l2 = await byKey('bio-l2');
    await db.lessons.update(l1.id, { order: 5 });
    await db.lessonProgress.put({ lessonId: l1.id, subjectId: l1.subjectId, startedAt: 1, lastOpenedAt: 2, lastPageId: 's2', readingMs: 1000 });
    await db.blockResponses.put({ id: `${l1.id}:k1`, lessonId: l1.id, blockKey: 'k1', kind: 'check', answerIndex: 1, correct: true, revealed: true, attempts: 1, answeredAt: 2, studyDay: '2026-01-01' });

    const f = v3File();
    f.okruhy[0].lekce[0].nazev = 'Energie buňky';
    const { plan: p } = await importValue(f, NOW + 10);
    expect(p.totals).toMatchObject({ updatedLessons: 1, unchangedLessons: 1 });

    const updated = await db.lessons.get(l1.id);
    expect(updated).toMatchObject({ title: 'Energie buňky', order: 5, createdAt: l1.createdAt, updatedAt: NOW + 10, followUps: [l2.id] });
    expect(await db.lessonProgress.get(l1.id)).toMatchObject({ lastPageId: 's2' });
    expect(await db.blockResponses.count()).toBe(1);
    expect(await db.lessons.count()).toBe(2);
  });

  it('ručně nastavený styl předmětu import nepřepíše', async () => {
    await importValue(v3File());
    const subject = (await db.subjects.toArray())[0];
    await setSubjectStyle(db, subject.id, 'pamet');
    const { plan: p } = await importValue({ ...v3File(), styl: 'mix' });
    expect(p.style?.apply).toBe(false);
    expect((await db.subjects.get(subject.id))?.style).toBe('pamet');
  });

  it('odkaz na lekci uloženou v aplikaci se dohledá, neznámý se vynechá s varováním', async () => {
    await importValue(v3File());
    const l1 = await byKey('bio-l1');
    const next = {
      ...v3File(),
      okruhy: [
        {
          nazev: 'Dýchání',
          lekce: [{ ...lessonL2(), id: 'bio-l3', nazev: 'Glykolýza', predpoklady: ['bio-l1', 'bio-nikde'] }],
          karty: [
            { id: 'bio-9', typ: 'flashcard', otazka: 'Glykolýza?', odpoved: 'Ano.', lekce: 'bio-l1', stranka: 'energie' },
            { id: 'bio-10', typ: 'flashcard', otazka: 'Kde?', odpoved: 'Tady.', lekce: 'bio-zadna' },
          ],
        },
      ],
    };
    const { plan: p } = await importValue(next);
    expect(p.warnings).toEqual([
      'Okruh „Dýchání“, karta „Kde?“: lekce "bio-zadna" není v balíčku ani v aplikaci – vazba se vynechá.',
      'Lekce „Glykolýza“: předpoklad "bio-nikde" není v balíčku ani v aplikaci – vazba se vynechá.',
    ]);
    const l3 = await byKey('bio-l3');
    expect(l3.prerequisites).toEqual([l1.id]);
    expect(l3.order).toBe(0);
    expect(await cardByKey('bio-9')).toMatchObject({ lessonId: l1.id, lessonPageId: 'energie' });
    expect((await cardByKey('bio-10')).lessonId).toBeUndefined();
  });

  it('kruh přes uložené lekce je chyba plánu a nic se nezapíše', async () => {
    await importValue(v3File());
    const f = v3File();
    f.okruhy[0].lekce = [{ ...lessonL1(), predpoklady: ['bio-l3'] }];
    f.okruhy[0].karty = [];
    // bio-l3 → bio-l2 → bio-l1 (uložené) → bio-l3
    const second = { ...f, okruhy: [...f.okruhy, { nazev: 'Další', lekce: [{ ...lessonL2(), id: 'bio-l3', nazev: 'Třetí', predpoklady: ['bio-l2'] }] }] };
    const p = await plan(second);
    expect(p.errors).toEqual(['Předpoklady tvoří kruh (i přes lekce uložené v aplikaci): bio-l2 → bio-l1 → bio-l3 → bio-l2.']);
    await expect(applyMergePlan(db, p, NOW)).rejects.toThrow(/kruh/);
    expect(await db.lessons.count()).toBe(2);
  });

  it('ručně přidaný předpoklad (lekce bez id ze souboru) zůstane', async () => {
    await importValue(v3File());
    const l2 = await byKey('bio-l2');
    const manual = { ...l2, id: 'manual', sourceKey: undefined, title: 'Ruční', prerequisites: [], followUps: [] };
    await db.lessons.add(manual);
    await db.lessons.update(l2.id, { prerequisites: [...l2.prerequisites, 'manual'] });
    const p = await plan(v3File());
    expect(p.totals.unchangedLessons).toBe(2);
    const f = v3File();
    f.okruhy[0].lekce[1].nazev = 'Dýchání buňky';
    await importValue(f);
    expect((await db.lessons.get(l2.id))?.prerequisites).toEqual([(await byKey('bio-l1')).id, 'manual']);
  });

  it('karta bez „lekce“ v importu si ponechá ručně nastavenou vazbu', async () => {
    await importValue(v3File());
    const l1 = await byKey('bio-l1');
    const c3 = await cardByKey('bio-3');
    await db.cards.update(c3.id, { lessonId: l1.id });
    const f = v3File();
    f.okruhy[0].karty[2].odpoved = 'Změna.';
    await importValue(f);
    expect(await db.cards.get(c3.id)).toMatchObject({ answer: 'Změna.', lessonId: l1.id });
  });
});

describe('mazání lekcí', () => {
  async function seedWithProgress() {
    await importValue(v3File());
    const l1 = await byKey('bio-l1');
    const l2 = await byKey('bio-l2');
    await db.lessonProgress.put({ lessonId: l1.id, subjectId: l1.subjectId, startedAt: 1, lastOpenedAt: 2, readingMs: 1 });
    await db.blockResponses.put({ id: `${l1.id}:k1`, lessonId: l1.id, blockKey: 'k1', kind: 'check', revealed: true, attempts: 1, answeredAt: 2, studyDay: '2026-01-01' });
    await db.lessonActivity.put({ id: `2026-01-01:${l1.id}`, lessonId: l1.id, subjectId: l1.subjectId, studyDay: '2026-01-01', readingMs: 1 });
    return { l1, l2 };
  }

  it('smazání lekce: postup a odpovědi pryč, karty zůstanou bez vazby, odkazy jiných lekcí zmizí', async () => {
    const { l1, l2 } = await seedWithProgress();
    await deleteLesson(db, l1.id);
    expect(await db.lessons.get(l1.id)).toBeUndefined();
    expect(await db.lessonProgress.count()).toBe(0);
    expect(await db.blockResponses.count()).toBe(0);
    expect(await db.lessonActivity.count()).toBe(0);
    const c1 = await cardByKey('bio-1');
    expect(c1).toBeDefined();
    expect(c1.lessonId).toBeUndefined();
    expect(c1.lessonPageId).toBeUndefined();
    expect((await db.lessons.get(l2.id))?.prerequisites).toEqual([]);
    expect(await db.cards.count()).toBe(3);
  });

  it('smazání okruhu i předmětu smaže lekce s postupem', async () => {
    const { l1 } = await seedWithProgress();
    expect(await countTopicContent(db, l1.topicId)).toEqual({ cards: 3, notes: 0, lessons: 2 });
    await deleteTopic(db, l1.topicId);
    expect(await db.lessons.count()).toBe(0);
    expect(await db.lessonProgress.count()).toBe(0);
    expect(await db.blockResponses.count()).toBe(0);

    await importValue(v3File());
    const again = await byKey('bio-l1');
    await deleteSubject(db, again.subjectId);
    expect(await db.lessons.count()).toBe(0);
  });

  it('smazání ukázkových dat smaže i ukázkové lekce', async () => {
    await importValue(v3File(), NOW, { isSample: true });
    expect(await deleteSampleData(db)).toBe(1);
    expect(await db.lessons.count()).toBe(0);
  });
});

describe('obrázky v lekcích', () => {
  const stubProcessor: ImageProcessor = {
    async process(bytes) {
      const mime = detectImageMime(bytes);
      if (!mime) throw new Error('nepodporovaný typ');
      return { data: bytes.slice().buffer, mime, width: 10, height: 10, thumb: bytes.slice(0, 1).buffer };
    },
    async thumbnail(data) {
      return data.slice(0, 1);
    },
  };
  const webp = (seed: number) => new Uint8Array([0x52, 0x49, 0x46, 0x46, seed, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, seed]);

  it('obrázek jen v lekci se uloží, je odkázaný a po smazání lekce se uklidí', async () => {
    const l = lessonL2();
    (l.stranky[0].bloky[0] as Json).obsah = 'Schéma ![schéma](obrazky/schema.webp)';
    const value = { ...v3File(), okruhy: [{ nazev: 'Buňka', lekce: [{ ...l, predpoklady: [] }] }] };
    const files = new Map([
      ['balicek.json', new TextEncoder().encode(JSON.stringify(value))],
      ['obrazky/schema.webp', webp(7)],
    ]);
    const pkg = readPackage(files);
    expect(pkg.errors).toEqual([]);
    const prepared = await preparePackageImages(pkg.images, stubProcessor);
    const p = buildMergePlan(pkg.file!, await loadExistingForMerge(db), { images: prepared.pathToId });
    await applyMergePlan(db, p, NOW, { images: prepared.prepared });

    const lesson = await byKey('bio-l2');
    const imageId = prepared.pathToId.get('obrazky/schema.webp')!;
    expect(lesson.imageRefs).toEqual([imageId]);
    expect(JSON.stringify(lesson.pages)).toContain(`obrazek:${imageId}`);
    expect(await db.images.count()).toBe(1);

    // stejný balíček znovu = beze změny (porovnání až po přepsání cest)
    const again = buildMergePlan(pkg.file!, await loadExistingForMerge(db), { images: prepared.pathToId });
    expect(again.totals.unchangedLessons).toBe(1);

    await deleteLesson(db, lesson.id);
    expect(await db.images.count()).toBe(0);
  });

  it('chybějící obrázek lekce v balíčku je chyba', () => {
    const l = lessonL2();
    (l.stranky[0].bloky[0] as Json).obsah = '![x](obrazky/chybi.webp)';
    const value = { ...v3File(), okruhy: [{ nazev: 'Buňka', lekce: [{ ...l, predpoklady: [] }] }] };
    const pkg = readPackage(new Map([['balicek.json', new TextEncoder().encode(JSON.stringify(value))]]));
    expect(pkg.errors.join(' ')).toMatch(/obrazky\/chybi\.webp/);
  });
});

describe('fronta opakování a lekce', () => {
  it('nové karty lekce čekají na uvolnění, karty bez lekce ne', async () => {
    await importValue(v3File());
    const settings = { ...DEFAULT_SETTINGS, newCardsPerDay: 20 };
    const q = await loadDailyQueue(db, settings, '2026-01-01');
    expect(q.news).toEqual([(await cardByKey('bio-3')).id]);

    const l1 = await byKey('bio-l1');
    await db.lessonProgress.put({ lessonId: l1.id, subjectId: l1.subjectId, startedAt: 1, lastOpenedAt: 2, readingMs: 0, cardsReleasedAt: 3 });
    const q2 = await loadDailyQueue(db, settings, '2026-01-01');
    expect(q2.news).toEqual([(await cardByKey('bio-1')).id, (await cardByKey('bio-3')).id]);
  });
});
