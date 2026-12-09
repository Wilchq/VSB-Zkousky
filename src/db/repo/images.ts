import Dexie from 'dexie';
import type { AppDB } from '../db';
import { newId } from '../db';
import type { ProcessedImage } from '../../lib/imageProcessing';
import type { ImageMeta, TopicImage } from '../../lib/model';

/** Tabulky potřebné pro práci s obrázky v transakci. */
export function imageTables(db: AppDB) {
  return [db.images, db.imageBlobs, db.imageThumbs, db.topicImages, db.cards, db.notes, db.lessons, db.highlights, db.sectionMarks, db.sectionStates, db.mapNodes, db.mapEdges];
}

export async function sha256OfBuffer(data: ArrayBuffer): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface PreparedImage {
  id: string;
  processed: ProcessedImage;
}

/** Spočítá identitu obrázku (SHA-256 dat po převodu). */
export async function prepareImage(processed: ProcessedImage): Promise<PreparedImage> {
  return { id: await sha256OfBuffer(processed.data), processed };
}

/** Uloží obrázek, pokud ještě není (deduplikace podle hash). Volat uvnitř transakce s imageTables. */
export async function putImage(db: AppDB, image: PreparedImage, now: number): Promise<boolean> {
  if (await db.images.get(image.id)) return false;
  const meta: ImageMeta = {
    id: image.id,
    mime: image.processed.mime,
    width: image.processed.width,
    height: image.processed.height,
    bytes: image.processed.data.byteLength,
    createdAt: now,
  };
  await db.images.add(meta);
  await db.imageBlobs.add({ id: image.id, data: image.processed.data });
  await db.imageThumbs.add({ id: image.id, data: image.processed.thumb });
  return true;
}

/** Uloží jeden obrázek v samostatné transakci (ruční přidání v editoru). */
export async function saveImage(db: AppDB, processed: ProcessedImage, now: number): Promise<string> {
  const prepared = await prepareImage(processed);
  await db.transaction('rw', [db.images, db.imageBlobs, db.imageThumbs], () => putImage(db, prepared, now));
  return prepared.id;
}

/** Je obrázek ještě někde použitý (karta, poznámka, galerie)? */
export async function isImageUsed(db: AppDB, id: string): Promise<boolean> {
  const [cards, notes, gallery, lessons] = await Promise.all([
    db.cards.where('imageRefs').equals(id).count(),
    db.notes.where('imageRefs').equals(id).count(),
    db.topicImages.where('imageId').equals(id).count(),
    db.lessons.where('imageRefs').equals(id).count(),
  ]);
  return cards + notes + gallery + lessons > 0;
}

/**
 * Smaže z kandidátů obrázky, na které už nic neodkazuje. Volat uvnitř transakce s imageTables,
 * až po smazání / úpravě obsahu. Vrací počet smazaných.
 */
export function deleteUnusedImages(db: AppDB, candidates: Iterable<string>): Promise<number> {
  const ids = [...new Set(candidates)];
  // Bez kandidátů vrátit Dexie promise – nativní promise bez operace by v transakci ztratil její kontext.
  if (ids.length === 0) return Dexie.Promise.resolve(0);
  return deleteUnusedImagesInner(db, ids);
}

async function deleteUnusedImagesInner(db: AppDB, ids: string[]): Promise<number> {
  let removed = 0;
  for (const id of ids) {
    if (await isImageUsed(db, id)) continue;
    await db.images.delete(id);
    await db.imageBlobs.delete(id);
    await db.imageThumbs.delete(id);
    removed++;
  }
  return removed;
}

/** Všechny nepoužité obrázky (pro úklid v Nastavení). */
export async function findUnusedImages(db: AppDB): Promise<ImageMeta[]> {
  const all = await db.images.toArray();
  const used = new Set<string>();
  await db.cards.each((c) => c.imageRefs?.forEach((r) => used.add(r)));
  await db.notes.each((n) => n.imageRefs?.forEach((r) => used.add(r)));
  await db.topicImages.each((t) => used.add(t.imageId));
  await db.lessons.each((l) => l.imageRefs?.forEach((r) => used.add(r)));
  return all.filter((i) => !used.has(i.id));
}

export async function cleanUpUnusedImages(db: AppDB): Promise<number> {
  return db.transaction('rw', imageTables(db), async () => {
    const unused = await findUnusedImages(db);
    return deleteUnusedImages(
      db,
      unused.map((i) => i.id),
    );
  });
}

export async function imageStats(db: AppDB): Promise<{ count: number; bytes: number }> {
  let bytes = 0;
  let count = 0;
  await db.images.each((i) => {
    count++;
    bytes += i.bytes;
  });
  return { count, bytes };
}

/* ---------- Galerie okruhu ---------- */

export async function addTopicImage(
  db: AppDB,
  input: { topicId: string; imageId: string; caption: string; source?: string; sourceKey?: string },
): Promise<TopicImage> {
  return db.transaction('rw', db.topicImages, async () => {
    const siblings = await db.topicImages.where('topicId').equals(input.topicId).toArray();
    const order = siblings.reduce((m, t) => Math.max(m, t.order), -1) + 1;
    const item: TopicImage = {
      id: newId(),
      topicId: input.topicId,
      imageId: input.imageId,
      caption: input.caption.trim(),
      source: input.source?.trim() || undefined,
      order,
      sourceKey: input.sourceKey,
    };
    await db.topicImages.add(item);
    return item;
  });
}

export async function updateTopicImage(db: AppDB, id: string, patch: { caption: string; source?: string }): Promise<void> {
  await db.topicImages.update(id, { caption: patch.caption.trim(), source: patch.source?.trim() || undefined });
}

export async function moveTopicImage(db: AppDB, id: string, direction: -1 | 1): Promise<void> {
  await db.transaction('rw', db.topicImages, async () => {
    const item = await db.topicImages.get(id);
    if (!item) return;
    const list = (await db.topicImages.where('topicId').equals(item.topicId).toArray()).sort((a, b) => a.order - b.order);
    const i = list.findIndex((x) => x.id === id);
    const j = i + direction;
    if (j < 0 || j >= list.length) return;
    list.forEach((x, k) => (x.order = k));
    [list[i].order, list[j].order] = [list[j].order, list[i].order];
    await db.topicImages.bulkPut(list);
  });
}

/** Odebere položku z galerie; obrázek smaže, pokud už není použitý jinde. */
export async function removeTopicImage(db: AppDB, id: string): Promise<void> {
  await db.transaction('rw', imageTables(db), async () => {
    const item = await db.topicImages.get(id);
    if (!item) return;
    await db.topicImages.delete(id);
    await deleteUnusedImages(db, [item.imageId]);
  });
}
