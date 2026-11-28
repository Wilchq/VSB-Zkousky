import type { ContentSource } from './repo/contentSync';

/**
 * Obsah ze složky content/ v repozitáři. Načítá se líně (každý soubor jako samostatný chunk),
 * takže není v hlavním balíčku.
 *  - content/*.json – jeden soubor na předmět (bez obrázků),
 *  - content/<název>/balicek.json + content/<název>/obrazky/* – balíček jako složka.
 * Obrázky balíčků jsou samostatné soubory (assets/content/…) vynechané z offline cache service workeru –
 * po synchronizaci jsou v IndexedDB.
 */
const jsonFiles = import.meta.glob<string>('/content/*.json', { query: '?raw', import: 'default' });
const packageJson = import.meta.glob<string>('/content/*/balicek.json', { query: '?raw', import: 'default' });
const packageImages = import.meta.glob<string>('/content/*/obrazky/*', { query: '?url', import: 'default' });

export function contentSources(): ContentSource[] {
  const sources: ContentSource[] = Object.entries(jsonFiles).map(([key, load]) => ({ key, json: load }));
  for (const [jsonKey, load] of Object.entries(packageJson)) {
    const dir = jsonKey.slice(0, -'balicek.json'.length);
    const imageUrls: Record<string, () => Promise<string>> = {};
    for (const [imgKey, url] of Object.entries(packageImages)) {
      if (imgKey.startsWith(dir)) imageUrls[imgKey.slice(dir.length)] = url;
    }
    sources.push({ key: dir.replace(/\/$/, ''), json: load, imageUrls });
  }
  return sources;
}
