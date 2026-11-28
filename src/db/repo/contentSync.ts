import type { AppDB } from '../db';
import { validateContentFiles } from '../../lib/import/contentValidation';
import { buildMergePlan, type PlanCounts } from '../../lib/import/merge';
import { sha256Hex } from '../../lib/hash';
import type { Card, ContentSync } from '../../lib/model';
import { applyMergePlan, loadExistingForMerge } from './import';

export interface ContentSyncResult {
  fileKey: string;
  subjectName?: string;
  totals?: PlanCounts;
  errors: string[];
}

/**
 * Při startu porovná hash každého souboru z content/ s tabulkou contentSync a změněné
 * soubory sloučí stejně jako import (podle id). Nic nemaže.
 */
export async function syncContentFiles(
  db: AppDB,
  loaders: Record<string, () => Promise<string>>,
  now: number,
): Promise<ContentSyncResult[]> {
  const keys = Object.keys(loaders).sort();
  const texts = await Promise.all(keys.map((k) => loaders[k]()));
  const hashes = await Promise.all(texts.map((t) => sha256Hex(t)));
  const stored = new Map((await db.contentSync.toArray()).map((s) => [s.fileKey, s]));

  const changed = keys.map((_, i) => i).filter((i) => stored.get(keys[i])?.hash !== hashes[i]);
  const results: ContentSyncResult[] = [];

  if (changed.length > 0) {
    // Validace všech souborů najednou kvůli unikátním id napříč soubory.
    const reports = validateContentFiles(keys.map((k, i) => ({ name: k.replace(/^\/content\//, ''), text: texts[i] })));
    for (const i of changed) {
      const report = reports[i];
      if (!report.file) {
        results.push({ fileKey: keys[i], errors: report.errors });
        continue;
      }
      const plan = buildMergePlan(report.file, await loadExistingForMerge(db));
      const applied = await applyMergePlan(db, plan, now);
      const cardKeys = report.file.okruhy.flatMap((t) => (t.karty ?? []).map((c) => c.id).filter((id): id is string => !!id));
      const previous = stored.get(keys[i]);
      const record: ContentSync = {
        fileKey: keys[i],
        hash: hashes[i],
        syncedAt: now,
        cardKeys,
        everCardKeys: [...new Set([...(previous?.everCardKeys ?? []), ...cardKeys])],
      };
      await db.contentSync.put(record);
      results.push({ fileKey: keys[i], subjectName: applied.subjectName, totals: applied.totals, errors: [] });
    }
  }

  // Soubory, které z repozitáře zmizely: jejich karty už v žádném souboru nejsou.
  for (const [fileKey, record] of stored) {
    if (!keys.includes(fileKey) && (record.cardKeys?.length ?? 0) > 0) {
      await db.contentSync.put({ ...record, cardKeys: [] });
    }
  }
  return results;
}

/** Karty, které kdysi přišly z content/, ale v žádném souboru už nejsou. */
export async function findRemovedContentCards(db: AppDB): Promise<Card[]> {
  const records = await db.contentSync.toArray();
  const current = new Set(records.flatMap((r) => r.cardKeys ?? []));
  const removed = new Set(records.flatMap((r) => r.everCardKeys ?? []).filter((k) => !current.has(k)));
  if (removed.size === 0) return [];
  return db.cards.where('sourceKey').anyOf([...removed]).toArray();
}
