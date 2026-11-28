/** Načtení balíčku ze složky nebo ze ZIPu na disku (pro skripty). */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { unzipSync } from 'fflate';

export function readFolderFiles(dir: string): Map<string, Uint8Array> {
  const out = new Map<string, Uint8Array>();
  const walk = (d: string) => {
    for (const name of readdirSync(d)) {
      const full = join(d, name);
      if (statSync(full).isDirectory()) walk(full);
      else out.set(relative(dir, full).split(sep).join('/'), new Uint8Array(readFileSync(full)));
    }
  };
  walk(dir);
  return out;
}

export function readPackageSource(path: string): { files: Map<string, Uint8Array>; bytes: number } {
  if (!existsSync(path)) throw new Error(`Cesta ${path} neexistuje.`);
  if (statSync(path).isDirectory()) {
    const files = readFolderFiles(path);
    return { files, bytes: [...files.values()].reduce((s, f) => s + f.byteLength, 0) };
  }
  const data = new Uint8Array(readFileSync(path));
  return { files: new Map(Object.entries(unzipSync(data))), bytes: data.byteLength };
}
