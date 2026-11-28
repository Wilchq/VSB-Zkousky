import type { AppDB } from '../db';
import { allTables } from '../db';
import { BACKUP_TABLES, type BackupData } from '../../lib/backup';

/** Přečte obsah všech tabulek kromě binárních dat obrázků (ta jdou do ZIPu zvlášť). */
export async function exportAllData(db: AppDB): Promise<BackupData> {
  return db.transaction('r', allTables(db), async () => {
    const entries = await Promise.all(BACKUP_TABLES.map(async (name) => [name, await db.table(name).toArray()] as const));
    return Object.fromEntries(entries) as unknown as BackupData;
  });
}

/** Data jednoho obrázku (pro postupné balení zálohy). */
export async function loadImageBytes(db: AppDB, id: string): Promise<Uint8Array> {
  const row = await db.imageBlobs.get(id);
  if (!row) throw new Error(`Chybí data obrázku ${id}.`);
  return new Uint8Array(row.data);
}

export interface RestoredImage {
  data: ArrayBuffer;
  thumb: ArrayBuffer;
}

/**
 * Nahradí VŠECHNA data obsahem zálohy – v jedné transakci (při chybě se nic nezmění).
 * Obrázky (data + náhledy) se předávají zvlášť.
 */
export async function replaceAllData(db: AppDB, data: BackupData, images: ReadonlyMap<string, RestoredImage> = new Map()): Promise<void> {
  await db.transaction('rw', allTables(db), async () => {
    for (const table of allTables(db)) await table.clear();
    for (const name of BACKUP_TABLES) {
      await db.table(name).bulkAdd(data[name] as unknown[]);
    }
    for (const [id, img] of images) {
      await db.imageBlobs.add({ id, data: img.data });
      await db.imageThumbs.add({ id, data: img.thumb });
    }
  });
}

/** Smaže všechna data včetně obrázků (nastavení zůstanou výchozí). */
export async function clearAllData(db: AppDB): Promise<void> {
  await db.transaction('rw', allTables(db), async () => {
    for (const table of allTables(db)) await table.clear();
  });
}

/** Přibližná velikost zálohy v bajtech (obrázky + odhad JSON). */
export async function estimateBackupSize(db: AppDB): Promise<number> {
  let bytes = 0;
  await db.images.each((i) => {
    bytes += i.bytes;
  });
  const rows = await Promise.all([db.cards.count(), db.notes.count(), db.reviewLogs.count(), db.reviewStates.count()]);
  // Odhad: komprimovaný JSON zhruba 80 B na řádek.
  return bytes + rows.reduce((a, b) => a + b, 0) * 80;
}
