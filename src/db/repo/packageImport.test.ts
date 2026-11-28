import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import type { ImageProcessor } from '../../lib/imageProcessing';
import { detectImageMime } from '../../lib/images';
import { buildMergePlan } from '../../lib/import/merge';
import { readPackage } from '../../lib/import/package';
import { SAMPLE_IMPORT_JSON } from '../../lib/import/sampleJson';
import { applyMergePlan, loadExistingForMerge } from './import';
import { preparePackageImages } from './packageImport';

/** Náhrada zpracování obrázků – data beze změny, náhled = první bajt. */
const stubProcessor: ImageProcessor = {
  async process(bytes) {
    const mime = detectImageMime(bytes);
    if (!mime) throw new Error('nepodporovaný typ');
    const data = bytes.slice().buffer;
    return { data, mime, width: 100, height: 50, thumb: bytes.slice(0, 1).buffer };
  },
  async thumbnail(data) {
    return data.slice(0, 1);
  },
};

const enc = (s: string) => new TextEncoder().encode(s);
const webp = (seed: number) => new Uint8Array([0x52, 0x49, 0x46, 0x46, seed, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, seed]);

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`package-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

async function importPackage(files: Map<string, Uint8Array>, now = 1) {
  const pkg = readPackage(files);
  if (!pkg.file) throw new Error(pkg.errors.join('\n'));
  const { pathToId, prepared } = await preparePackageImages(pkg.images, stubProcessor);
  const plan = buildMergePlan(pkg.file, await loadExistingForMerge(db), { images: pathToId });
  await applyMergePlan(db, plan, now, { images: prepared });
  return plan;
}

const pkgFiles = (a = webp(1), b = webp(2)) =>
  new Map([
    ['balicek.json', enc(SAMPLE_IMPORT_JSON)],
    ['obrazky/bunka-stavba.webp', a],
    ['obrazky/mitoza-metafaze.webp', b],
  ]);

describe('import balíčku s obrázky', () => {
  it('uloží obrázky, galerii, odkazy v poznámce i obrázek u karty', async () => {
    const plan = await importPackage(pkgFiles());
    expect(plan.totals).toMatchObject({ newCards: 5, newNotes: 1, newGallery: 2 });
    expect(await db.images.count()).toBe(2);
    expect(await db.topicImages.count()).toBe(2);
    const note = (await db.notes.toArray())[0];
    expect(note.content).toMatch(/!\[Schéma živočišné buňky\]\(obrazek:[0-9a-f]{64}\)/);
    expect(note.imageRefs).toHaveLength(1);
    expect(note.source).toBe('Přednáška 2, str. 4–6');
    const card = (await db.cards.toArray()).find((c) => c.image);
    expect(card?.image?.alt).toBe('Dělící se buňka');
    expect(card?.imageRefs).toHaveLength(1);
  });

  it('opakovaný import stejného balíčku = 0 změn, obrázky se neduplikují', async () => {
    await importPackage(pkgFiles());
    const plan = await importPackage(pkgFiles(), 2);
    expect(plan.totals).toMatchObject({ newCards: 0, updatedCards: 0, unchangedCards: 5, newNotes: 0, updatedNotes: 0, newGallery: 0, updatedGallery: 0, unchangedGallery: 2 });
    expect(await db.images.count()).toBe(2);
    expect(await db.topicImages.count()).toBe(2);
  });

  it('změněný obrázek pod stejnou cestou = aktualizace, starý obrázek se uklidí', async () => {
    await importPackage(pkgFiles());
    const cellId = (await db.notes.toArray())[0].imageRefs[0];
    const oldCardImage = (await db.cards.toArray()).find((c) => c.image)!.image!.imageId;
    const plan = await importPackage(pkgFiles(webp(1), webp(9)), 2);
    expect(plan.totals).toMatchObject({ updatedGallery: 1, unchangedGallery: 1, updatedCards: 1 });
    const ids = (await db.images.toArray()).map((i) => i.id);
    expect(ids).toHaveLength(2);
    expect(ids).toContain(cellId);
    expect(ids).not.toContain(oldCardImage);
    expect(await db.topicImages.count()).toBe(2);
  });

  it('chybný obrázek zastaví celý import a nezapíše se nic', async () => {
    const files = pkgFiles();
    const pkg = readPackage(files);
    const failing: ImageProcessor = { ...stubProcessor, process: async () => Promise.reject(new Error('poškozený')) };
    await expect(preparePackageImages(pkg.images, failing)).rejects.toThrow(/Obrázek obrazky\/.*poškozený/);
    expect(await db.cards.count()).toBe(0);
  });
});
