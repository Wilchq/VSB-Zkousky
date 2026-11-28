import { detectImageMime, extensionToMime } from '../images';
import type { ImportFile } from './format';
import { collectPackageImageRefs } from './packageRefs';
import { parseImportText } from './parse';

/** Limity balíčku (zadání v2, sekce 4.5). */
export const PACKAGE_LIMITS = {
  maxPackageBytes: 200 * 1024 * 1024,
  maxImages: 500,
  maxImageBytes: 10 * 1024 * 1024,
};

const MB = 1024 * 1024;
const IGNORED = /(^|\/)(__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i;

export function packageSizeError(bytes: number): string | null {
  return bytes > PACKAGE_LIMITS.maxPackageBytes
    ? `Balíček má ${Math.round(bytes / MB)} MB – největší povolená velikost je ${PACKAGE_LIMITS.maxPackageBytes / MB} MB. Rozděl ho na menší (např. po přednáškách).`
    : null;
}

/** Je cesta bezpečná (relativní, bez „..“, bez disku)? */
export function isSafePath(path: string): boolean {
  if (!path || path.startsWith('/') || path.startsWith('\\') || /^[a-zA-Z]:/.test(path)) return false;
  return !path.split(/[\\/]/).some((part) => part === '..');
}

/**
 * Normalizace souborů balíčku: vynechá systémové soubory (__MACOSX, .DS_Store, Thumbs.db),
 * nebezpečné cesty nahlásí jako chybu a když je vše v jedné složce nejvyšší úrovně, složku odstraní.
 */
export function normalizePackageFiles(input: ReadonlyMap<string, Uint8Array>): { files: Map<string, Uint8Array>; errors: string[] } {
  const errors: string[] = [];
  const entries: [string, Uint8Array][] = [];
  for (const [rawPath, data] of input) {
    const path = rawPath.replace(/\\/g, '/');
    if (path.endsWith('/') || IGNORED.test(path)) continue;
    if (!isSafePath(rawPath)) {
      errors.push(`Cesta „${rawPath}“ v balíčku není povolená (míří mimo balíček) – soubor se nezpracuje.`);
      continue;
    }
    entries.push([path.replace(/^\.\//, ''), data]);
  }
  const hasRootJson = entries.some(([p]) => !p.includes('/') && p.toLowerCase().endsWith('.json'));
  const tops = new Set(entries.map(([p]) => (p.includes('/') ? p.split('/')[0] : '')));
  if (!hasRootJson && tops.size === 1 && !tops.has('')) {
    const prefix = `${[...tops][0]}/`;
    return { files: new Map(entries.map(([p, d]) => [p.slice(prefix.length), d])), errors };
  }
  return { files: new Map(entries), errors };
}

export interface PackageResult {
  file?: ImportFile;
  /** Obrázky, na které balíček odkazuje (cesta → data). */
  images: Map<string, Uint8Array>;
  errors: string[];
  warnings: string[];
  /** Celková velikost importovaných obrázků v bajtech. */
  imageBytes: number;
}

function normalizeRef(path: string): string {
  return path.replace(/^\.\//, '');
}

/** Načte a zkontroluje balíček (stejná pravidla v aplikaci, `validate:content` i `balicek:check`). */
export function readPackage(input: ReadonlyMap<string, Uint8Array>, options: { requireIds?: boolean } = {}): PackageResult {
  const empty = (errors: string[], warnings: string[] = []): PackageResult => ({ images: new Map(), errors, warnings, imageBytes: 0 });
  const { files, errors: pathErrors } = normalizePackageFiles(input);

  let jsonPath = files.has('balicek.json') ? 'balicek.json' : undefined;
  if (!jsonPath) {
    const rootJson = [...files.keys()].filter((p) => !p.includes('/') && p.toLowerCase().endsWith('.json'));
    if (rootJson.length === 1) jsonPath = rootJson[0];
    else if (rootJson.length > 1) return empty([...pathErrors, `V balíčku chybí balicek.json a v kořeni je víc souborů JSON (${rootJson.join(', ')}).`]);
    else return empty([...pathErrors, 'V balíčku chybí balicek.json.']);
  }

  const text = new TextDecoder('utf-8').decode(files.get(jsonPath));
  const parsed = parseImportText(text, { allowImages: true, requireIds: options.requireIds });
  if (!parsed.data) return empty([...pathErrors, ...parsed.errors], parsed.warnings);
  const file = parsed.data;
  const errors = [...pathErrors];
  const warnings = [...parsed.warnings];

  const refs = collectPackageImageRefs(file).map((r) => ({ ...r, path: normalizeRef(r.path) }));
  const referenced = new Set<string>();
  const reported = new Set<string>();
  for (const ref of refs) {
    if (!files.has(ref.path)) {
      const key = `${ref.location}|${ref.path}`;
      if (!reported.has(key)) errors.push(`${ref.location}: obrázek ${ref.path} v balíčku chybí.`);
      reported.add(key);
      continue;
    }
    referenced.add(ref.path);
  }

  for (const path of files.keys()) {
    if (path === jsonPath || referenced.has(path)) continue;
    if (path.startsWith('obrazky/')) warnings.push(`Soubor ${path} nic nepoužívá – neimportuje se.`);
  }

  if (referenced.size > PACKAGE_LIMITS.maxImages) {
    errors.push(`Balíček má ${referenced.size} obrázků – nejvíc je povoleno ${PACKAGE_LIMITS.maxImages}.`);
  }

  const images = new Map<string, Uint8Array>();
  let imageBytes = 0;
  for (const path of referenced) {
    const data = files.get(path)!;
    if (data.byteLength > PACKAGE_LIMITS.maxImageBytes) {
      errors.push(`Obrázek ${path} má ${Math.round(data.byteLength / MB)} MB – největší povolená velikost je 10 MB.`);
      continue;
    }
    const mime = detectImageMime(data);
    if (!mime) {
      errors.push(`Soubor ${path} není podporovaný obrázek (WebP, PNG, JPEG nebo SVG podle obsahu souboru).`);
      continue;
    }
    const byExt = extensionToMime(path.split('.').pop() ?? '');
    if (byExt && byExt !== mime) warnings.push(`Soubor ${path} je podle obsahu ${mime.replace('image/', '').toUpperCase()}, ne podle přípony – použije se skutečný typ.`);
    images.set(path, data);
    imageBytes += data.byteLength;
  }

  if (errors.length > 0) return { images: new Map(), errors, warnings, imageBytes: 0, file: undefined };
  return { file, images, errors: [], warnings, imageBytes };
}
