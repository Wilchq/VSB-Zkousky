import { unzip, unzipSync, Zip, ZipDeflate, ZipPassThrough, strToU8, strFromU8 } from 'fflate';

/** Soubor do ZIPu; data se načítají až při balení (ne všechna najednou). */
export interface ZipSource {
  path: string;
  /** Už komprimovaná data (obrázky) se jen uloží, text se komprimuje. */
  compress: boolean;
  load: () => Promise<Uint8Array>;
}

/**
 * Postupné balení ZIPu: soubory se načítají a přidávají jeden po druhém, výstup se vrací
 * po částech (pro Blob). onProgress dostává 0–1.
 */
export async function createZip(sources: readonly ZipSource[], onProgress?: (done: number) => void): Promise<Uint8Array[]> {
  const chunks: Uint8Array[] = [];
  let failure: Error | null = null;
  const zip = new Zip((err, data) => {
    if (err) failure = err;
    else chunks.push(data);
  });
  for (let i = 0; i < sources.length; i++) {
    const src = sources[i];
    const entry = src.compress ? new ZipDeflate(src.path, { level: 6 }) : new ZipPassThrough(src.path);
    zip.add(entry);
    entry.push(await src.load(), true);
    onProgress?.((i + 1) / sources.length);
    if (failure) throw failure;
  }
  zip.end();
  if (failure) throw failure;
  return chunks;
}

export function concatChunks(chunks: readonly Uint8Array[]): Uint8Array {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/** Rozbalí ZIP asynchronně (mimo hlavní vlákno, kde to jde); při potížích synchronně. */
export function readZip(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  return new Promise((resolve, reject) => {
    try {
      unzip(bytes, (err, files) => {
        if (err) {
          try {
            resolve(new Map(Object.entries(unzipSync(bytes))));
          } catch (e) {
            reject(e instanceof Error ? e : new Error(String(e)));
          }
          return;
        }
        resolve(new Map(Object.entries(files)));
      });
    } catch {
      try {
        resolve(new Map(Object.entries(unzipSync(bytes))));
      } catch (e) {
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    }
  });
}

/** Je to ZIP (podle hlavičky PK\x03\x04)? */
export function isZip(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

export { strToU8, strFromU8 };
