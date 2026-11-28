import type { AppDB } from '../db';
import { allTables } from '../db';
import { BACKUP_TABLES, type BackupData } from '../../lib/backup';

/** Přečte obsah všech tabulek (pro zálohu). */
export async function exportAllData(db: AppDB): Promise<BackupData> {
  return db.transaction('r', allTables(db), async () => {
    const entries = await Promise.all(BACKUP_TABLES.map(async (name) => [name, await db.table(name).toArray()] as const));
    return Object.fromEntries(entries) as unknown as BackupData;
  });
}

/** Nahradí VŠECHNA data obsahem zálohy – v jedné transakci (při chybě se nic nezmění). */
export async function replaceAllData(db: AppDB, data: BackupData): Promise<void> {
  await db.transaction('rw', allTables(db), async () => {
    for (const name of BACKUP_TABLES) {
      const table = db.table(name);
      await table.clear();
      await table.bulkAdd(data[name] as unknown[]);
    }
  });
}

/** Smaže všechna data (nastavení zůstanou výchozí). */
export async function clearAllData(db: AppDB): Promise<void> {
  await db.transaction('rw', allTables(db), async () => {
    for (const name of BACKUP_TABLES) await db.table(name).clear();
  });
}
