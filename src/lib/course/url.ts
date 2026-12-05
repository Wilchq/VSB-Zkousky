/**
 * Odkazy v kurzech a zdrojích (čisté funkce). Povolené jsou jen adresy http(s) –
 * ostatní schémata (javascript:, data:, file: …) se nikdy nezobrazí jako odkaz.
 */

/** Je text absolutní adresa http:// nebo https:// s hostitelem (bez mezer)? */
export function isHttpUrl(value: string): boolean {
  const s = value.trim();
  if (!/^https?:\/\/\S+$/i.test(s)) return false;
  try {
    const url = new URL(s);
    return (url.protocol === 'http:' || url.protocol === 'https:') && url.hostname.length > 0;
  } catch {
    return false;
  }
}

/** Je text adresa https:// (zdroje kurzu v importu)? */
export function isHttpsUrl(value: string): boolean {
  return isHttpUrl(value) && /^https:/i.test(value.trim());
}

/** Adresa odkazu v Markdownu: http(s) projde, cokoli jiného = prázdný řetězec (odkaz se vykreslí jako text). */
export function safeLinkUrl(url: string): string {
  return isHttpUrl(url) ? url.trim() : '';
}

export interface SourceLink {
  /** Text odkazu – název zdroje, nebo adresa bez https://. */
  label: string;
  url: string;
}

/** Oddělovače „název – URL“ (pomlčka, en dash, em dash, svislítko). */
const SEPARATOR = /\s+[-–—|]\s+(?=\S+$)/;

/**
 * Pole „zdroj“ jako odkaz: samotná adresa http(s), nebo „název – adresa“. Jinak null
 * (zdroj je obyčejný text, např. „Přednáška 3, str. 12“).
 */
export function parseSourceLink(source: string | undefined): SourceLink | null {
  const s = source?.trim();
  if (!s) return null;
  if (isHttpUrl(s)) return { label: shortUrl(s), url: s };
  const m = SEPARATOR.exec(s);
  if (!m) return null;
  const label = s.slice(0, m.index).trim();
  const url = s.slice(m.index + m[0].length).trim();
  return label && isHttpUrl(url) ? { label, url } : null;
}

/** Adresa pro zobrazení: bez schématu, „www.“ a koncového lomítka. */
export function shortUrl(url: string): string {
  return url.trim().replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
}

/**
 * Kontrola pole „zdroj“ v importu: adresa v něm smí být jen http(s). Vrací chybu, nebo null.
 */
export function sourceFieldError(source: string): string | null {
  const s = source.trim();
  const bad = /\b(javascript|data|vbscript|file):/i.exec(s);
  if (bad) return `zdroj nesmí obsahovat adresu typu „${bad[1].toLowerCase()}:“ – povolené jsou jen odkazy http(s)`;
  const scheme = /\b([a-z][a-z0-9+.-]*):\/\//i.exec(s);
  if (scheme && !/^https?$/i.test(scheme[1])) return `zdroj obsahuje adresu typu „${scheme[1].toLowerCase()}://“ – povolené jsou jen odkazy http(s)`;
  return null;
}

/**
 * Varování k poli „zdroj“: adresa na konci textu, která se kvůli chybějícímu oddělovači
 * nezobrazí jako odkaz (např. „Docs https://…“). Vrací text varování, nebo null.
 */
export function sourceFieldWarning(source: string): string | null {
  const s = source.trim();
  if (sourceFieldError(s) || parseSourceLink(s)) return null;
  return /\shttps?:\/\/\S+$/i.test(s) ? 'odkaz ve zdroji se nezobrazí jako odkaz – zapiš ho jako „https://…“ nebo „Název – https://…“' : null;
}
