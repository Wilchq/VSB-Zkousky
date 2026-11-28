import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createDb, type AppDB } from '../db';
import { createBackup, parseBackupText } from '../../lib/backup';
import { SAMPLE_BACKUP_DATA } from '../../lib/backup.fixture';
import { clearAllData, exportAllData, replaceAllData } from './backup';
import { createSubject } from './content';

let db: AppDB;
let n = 0;
beforeEach(() => {
  db = createDb(`backup-${n++}`);
});
afterEach(async () => {
  db.close();
  await db.delete();
});

describe('záloha v databázi', () => {
  it('obnova nahradí všechna data a export vrátí totéž', async () => {
    await createSubject(db, { name: 'Stará data', color: 'red' }, 1);
    const text = JSON.stringify(createBackup(SAMPLE_BACKUP_DATA, 10));
    const parsed = parseBackupText(text);
    await replaceAllData(db, parsed.backup!.data);
    const exported = await exportAllData(db);
    for (const key of Object.keys(SAMPLE_BACKUP_DATA) as (keyof typeof SAMPLE_BACKUP_DATA)[]) {
      expect(exported[key]).toEqual(expect.arrayContaining(SAMPLE_BACKUP_DATA[key] as unknown[]));
      expect(exported[key]).toHaveLength(SAMPLE_BACKUP_DATA[key].length);
    }
    expect((await db.subjects.toArray()).map((s) => s.name)).toEqual(['Bio']);
  });

  it('smazání všech dat', async () => {
    await replaceAllData(db, SAMPLE_BACKUP_DATA);
    await clearAllData(db);
    const exported = await exportAllData(db);
    expect(Object.values(exported).every((rows) => rows.length === 0)).toBe(true);
  });
});
