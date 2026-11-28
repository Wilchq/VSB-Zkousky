import { useEffect, useState } from 'react';
import { db } from '../../db/db';
import type { ImageMeta } from '../../lib/model';

/**
 * Sdílená správa object URL: jeden URL na obrázek (a variantu), počítání odkazů a revokeObjectURL,
 * když už ho nic nezobrazuje.
 */
type Variant = 'full' | 'thumb';

interface Entry {
  refs: number;
  promise: Promise<string | null>;
  url: string | null;
  timer?: ReturnType<typeof setTimeout>;
}

const cache = new Map<string, Entry>();

/* ---------- Náhled importu: obrázky, které ještě nejsou v databázi ---------- */

interface PreviewImage {
  meta: ImageMeta;
  full: string;
  thumb: string;
}

const preview = new Map<string, PreviewImage>();

/** Zaregistruje obrázky z balíčku pro náhled importu (před zápisem do databáze). */
export function registerPreviewImages(images: Iterable<{ id: string; meta: ImageMeta; data: ArrayBuffer; thumb: ArrayBuffer }>): void {
  clearPreviewImages();
  for (const img of images) {
    const thumbType = img.meta.mime === 'image/svg+xml' ? img.meta.mime : 'image/webp';
    preview.set(img.id, {
      meta: img.meta,
      full: URL.createObjectURL(new Blob([img.data], { type: img.meta.mime })),
      thumb: URL.createObjectURL(new Blob([img.thumb], { type: thumbType })),
    });
  }
}

export function clearPreviewImages(): void {
  for (const p of preview.values()) {
    URL.revokeObjectURL(p.full);
    URL.revokeObjectURL(p.thumb);
  }
  preview.clear();
}

async function load(id: string, variant: Variant): Promise<string | null> {
  const [meta, row] = await Promise.all([db.images.get(id), variant === 'full' ? db.imageBlobs.get(id) : db.imageThumbs.get(id)]);
  if (!meta || !row) return null;
  const type = variant === 'thumb' && meta.mime !== 'image/svg+xml' ? 'image/webp' : meta.mime;
  return URL.createObjectURL(new Blob([row.data], { type }));
}

function acquire(id: string, variant: Variant): Promise<string | null> {
  const key = `${variant}:${id}`;
  let entry = cache.get(key);
  if (!entry) {
    const created: Entry = { refs: 0, url: null, promise: Promise.resolve(null) };
    created.promise = load(id, variant).then((url) => {
      created.url = url;
      return url;
    });
    cache.set(key, created);
    entry = created;
  }
  if (entry.timer) {
    clearTimeout(entry.timer);
    entry.timer = undefined;
  }
  entry.refs++;
  return entry.promise;
}

function release(id: string, variant: Variant): void {
  const key = `${variant}:${id}`;
  const entry = cache.get(key);
  if (!entry) return;
  entry.refs--;
  if (entry.refs <= 0) {
    // Malá prodleva – při přerenderování se obrázek často hned znovu zobrazí.
    entry.timer = setTimeout(() => {
      if (entry.url) URL.revokeObjectURL(entry.url);
      cache.delete(key);
    }, 2000);
  }
}

export interface ImageState {
  url: string | null;
  meta: ImageMeta | null;
  /** Načítání skončilo a obrázek v databázi není. */
  missing: boolean;
}

/** Object URL obrázku z databáze (+ metadata pro poměr stran). */
export function useImage(id: string | null | undefined, variant: Variant = 'full'): ImageState {
  const [state, setState] = useState<ImageState & { key: string }>({ url: null, meta: null, missing: false, key: '' });
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    const pre = preview.get(id);
    if (pre) {
      void Promise.resolve().then(() => {
        if (!cancelled) setState({ url: variant === 'full' ? pre.full : pre.thumb, meta: pre.meta, missing: false, key: `${variant}:${id}` });
      });
      return () => {
        cancelled = true;
      };
    }
    void Promise.all([acquire(id, variant), db.images.get(id)]).then(([url, meta]) => {
      if (!cancelled) setState({ url, meta: meta ?? null, missing: !url, key: `${variant}:${id}` });
    });
    return () => {
      cancelled = true;
      release(id, variant);
    };
  }, [id, variant]);
  if (!id) return { url: null, meta: null, missing: true };
  return state.key === `${variant}:${id}` ? state : { url: null, meta: null, missing: false };
}
