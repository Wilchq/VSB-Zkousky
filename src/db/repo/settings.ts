import type { AppDB } from '../db';
import { DEFAULT_SETTINGS, type Settings } from '../../lib/model';

export async function loadSettings(db: AppDB): Promise<Settings> {
  const stored = await db.settings.get('app');
  return { ...DEFAULT_SETTINGS, ...stored, id: 'app' };
}

export async function saveSettings(db: AppDB, patch: Partial<Omit<Settings, 'id'>>): Promise<Settings> {
  return db.transaction('rw', db.settings, async () => {
    const next = { ...(await loadSettings(db)), ...patch, id: 'app' as const };
    await db.settings.put(next);
    return next;
  });
}
