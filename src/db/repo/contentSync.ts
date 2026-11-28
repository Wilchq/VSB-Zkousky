import type { AppDB } from '../db';
import { validateContentFiles } from '../../lib/import/contentValidation';
import type { ImportFile } from '../../lib/import/format';
import { buildMergePlan, type PlanCounts } from '../../lib/import/merge';
import { readPackage } from '../../lib/import/package';
import { sha256Hex } from '../../lib/hash';
import type { ImageProcessor } from '../../lib/imageProcessing';
import type { Card, ContentSync } from '../../lib/model';
import { applyMergePlan, loadExistingForMerge } from './import';
import { preparePackageImages } from './packageImport';

/** Zdroj obsahu z content/: samostatný JSON, nebo balíček jako složka s obrázky. */
export interface ContentSource {
  key: string;
  json: () => Promise<string>;
  /** Jen u balíčku: cesta v balíčku (obrazky/x.webp) → URL souboru. */
  imageUrls?: Record<string, () => Promise<string>>;
}

export interface ContentSyncResult {
  fileKey: string;
  subjectName?: string;
  totals?: PlanCounts;
  errors: string[];
}

export interface ContentSyncOptions {
  /** Zpracování obrázků (v prohlížeči canvas). Bez něj se balíčky s obrázky nesynchronizují. */
  processor?: ImageProcessor;
  /** Stažení obrázku podle URL. */
  fetchBytes?: (url: string) => Promise<Uint8Array>;
}

interface Loaded {
  source: ContentSource;
  text: string;
  urls: [string, string][];
  hash: string;
}

const defaultFetch = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());

/**
 * Při startu porovná hash každého zdroje z content/ s tabulkou contentSync a změněné
 * sloučí stejně jako import (podle id). Nic nemaže.
 */
export async function syncContentFiles(db: AppDB, sources: readonly ContentSource[], now: number, options: ContentSyncOptions = {}): Promise<ContentSyncResult[]> {
  const sorted = [...sources].sort((a, b) => a.key.localeCompare(b.key));
  const loaded: Loaded[] = await Promise.all(
    sorted.map(async (source) => {
      const text = await source.json();
      const urls = await Promise.all(Object.entries(source.imageUrls ?? {}).map(async ([path, url]) => [path, await url()] as [string, string]));
      urls.sort((a, b) => a[0].localeCompare(b[0]));
      // URL souboru z Vite obsahuje hash obsahu – změna obrázku změní podpis.
      const signature = urls.length ? `${text}\n${urls.map(([p, u]) => `${p}=${u}`).join('\n')}` : text;
      return { source, text, urls, hash: await sha256Hex(signature) };
    }),
  );
  const stored = new Map((await db.contentSync.toArray()).map((s) => [s.fileKey, s]));
  const changed = loaded.filter((l) => stored.get(l.source.key)?.hash !== l.hash);
  const results: ContentSyncResult[] = [];

  if (changed.length > 0) {
    // Samostatné JSON soubory se validují společně (unikátní id napříč soubory).
    const jsonOnly = loaded.filter((l) => !l.source.imageUrls);
    const reports = new Map(
      validateContentFiles(jsonOnly.map((l) => ({ name: l.source.key.replace(/^\/content\//, ''), text: l.text }))).map((r, i) => [jsonOnly[i].source.key, r]),
    );

    for (const l of changed) {
      const key = l.source.key;
      let file: ImportFile | undefined;
      let images = new Map<string, Uint8Array>();
      let errors: string[] = [];
      if (l.source.imageUrls) {
        const files = new Map<string, Uint8Array>([['balicek.json', new TextEncoder().encode(l.text)]]);
        const fetchBytes = options.fetchBytes ?? defaultFetch;
        for (const [path, url] of l.urls) files.set(path, await fetchBytes(url));
        const pkg = readPackage(files, { requireIds: true });
        file = pkg.file;
        images = pkg.images;
        errors = pkg.errors;
      } else {
        const report = reports.get(key);
        file = report?.file;
        errors = report?.errors ?? [];
      }
      if (!file) {
        results.push({ fileKey: key, errors });
        continue;
      }
      if (images.size > 0 && !options.processor) {
        results.push({ fileKey: key, errors: ['Obrázky balíčku nejde zpracovat.'] });
        continue;
      }
      try {
        const prepared = images.size > 0 && options.processor ? await preparePackageImages(images, options.processor) : undefined;
        const plan = buildMergePlan(file, await loadExistingForMerge(db), { images: prepared?.pathToId });
        const applied = await applyMergePlan(db, plan, now, { images: prepared?.prepared });
        const cardKeys = file.okruhy.flatMap((t) => (t.karty ?? []).map((c) => c.id).filter((id): id is string => !!id));
        const previous = stored.get(key);
        const record: ContentSync = {
          fileKey: key,
          hash: l.hash,
          syncedAt: now,
          cardKeys,
          everCardKeys: [...new Set([...(previous?.everCardKeys ?? []), ...cardKeys])],
        };
        await db.contentSync.put(record);
        results.push({ fileKey: key, subjectName: applied.subjectName, totals: applied.totals, errors: [] });
      } catch (e) {
        results.push({ fileKey: key, errors: [e instanceof Error ? e.message : String(e)] });
      }
    }
  }

  // Zdroje, které z repozitáře zmizely: jejich karty už v žádném souboru nejsou.
  const keys = new Set(loaded.map((l) => l.source.key));
  for (const [fileKey, record] of stored) {
    if (!keys.has(fileKey) && (record.cardKeys?.length ?? 0) > 0) {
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
