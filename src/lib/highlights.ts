/**
 * Zvýrazňování ve skriptech a poznámkách: barvy s pevným významem a pomocné čisté funkce.
 */
import type { PaletteKey } from './palette';
import { anchorSelector, createSelector, selectorChanged, type TextQuoteSelector } from './anchor';
import type { Highlight, HighlightColor } from './model';

export interface HighlightColorInfo {
  color: HighlightColor;
  /** Význam barvy (legenda). */
  meaning: string;
  /** Barva z palety aplikace, ze které se odvozuje podbarvení. */
  palette: PaletteKey;
  /** Klávesa v liště (1–4). */
  key: string;
}

export const HIGHLIGHT_COLORS: readonly HighlightColorInfo[] = [
  { color: 'yellow', meaning: 'Důležité', palette: 'amber', key: '1' },
  { color: 'green', meaning: 'Definice / pojem', palette: 'green', key: '2' },
  { color: 'blue', meaning: 'Příklad', palette: 'blue', key: '3' },
  { color: 'red', meaning: 'Nechápu / zeptat se', palette: 'red', key: '4' },
];

/** Výchozí barva (klávesa H). */
export const DEFAULT_HIGHLIGHT_COLOR: HighlightColor = 'yellow';

/** Nejdelší poznámka ke zvýraznění. */
export const HIGHLIGHT_COMMENT_MAX = 300;

export function highlightColorInfo(color: HighlightColor): HighlightColorInfo {
  return HIGHLIGHT_COLORS.find((c) => c.color === color) ?? HIGHLIGHT_COLORS[0];
}

/** Výsledek ukotvení jednoho zvýraznění v aktuálním textu poznámky. */
export interface PlacedHighlight {
  highlight: Highlight;
  start: number;
  end: number;
}

/** Změna, kterou je potřeba uložit po ukotvení (nový selektor nebo příznak „nesedí“). */
export interface AnchorUpdate {
  id: string;
  selector?: TextQuoteSelector;
  lost: boolean;
}

/**
 * Ukotví zvýraznění poznámky v jejím aktuálním textu. Vrátí umístěná zvýraznění (seřazená podle pozice)
 * a změny k uložení: posunutý nebo změněný citát se přepíše podle textu, nenalezený se označí jako ztracený
 * (nikdy se nemaže), znovu nalezený ztracený se vrátí.
 */
export function placeHighlights(text: string, highlights: readonly Highlight[]): { placed: PlacedHighlight[]; updates: AnchorUpdate[] } {
  const placed: PlacedHighlight[] = [];
  const updates: AnchorUpdate[] = [];
  for (const h of highlights) {
    const anchor = anchorSelector(text, h);
    if (!anchor) {
      if (!h.lost) updates.push({ id: h.id, lost: true });
      continue;
    }
    placed.push({ highlight: h, start: anchor.start, end: anchor.end });
    const next = createSelector(text, anchor.start, anchor.end);
    if (h.lost || selectorChanged(h, next)) updates.push({ id: h.id, selector: next, lost: false });
  }
  placed.sort((a, b) => a.start - b.start || a.end - b.end);
  return { placed, updates };
}

/** Zvýraznění, která obsahují pozici v textu (poslední vytvořené je navrchu). */
export function highlightsAt(placed: readonly PlacedHighlight[], offset: number): PlacedHighlight[] {
  return placed.filter((p) => p.start <= offset && offset < p.end).sort((a, b) => b.highlight.createdAt - a.highlight.createdAt);
}

/** Zvýraznění, která se v poznámce už nenašla a uživatel je neignoruje (panel „už nesedí“). */
export function lostHighlights<H extends Pick<Highlight, 'lost' | 'lostIgnored'>>(highlights: readonly H[]): H[] {
  return highlights.filter((h) => h.lost && !h.lostIgnored);
}

/** Kontext citátu pro zobrazení v seznamech: „…před **citát** za…“ ve zkrácené podobě. */
export function quoteWithContext(h: Pick<Highlight, 'exact' | 'prefix' | 'suffix'>, context = 40): { before: string; quote: string; after: string } {
  const clean = (s: string) => s.replace(/\s+/g, ' ');
  const prefix = clean(h.prefix);
  const suffix = clean(h.suffix);
  let before = prefix.slice(-context);
  let after = suffix.slice(0, context);
  // Zkrácený kontext bez useknutého slova na okraji; trojtečka jen tam, kde text pokračuje.
  const cutBefore = prefix.length > context;
  const cutAfter = suffix.length > context;
  if (cutBefore && prefix[prefix.length - context - 1] !== ' ') before = before.slice(before.indexOf(' ') + 1);
  if (cutAfter && suffix[context] !== ' ') after = after.slice(0, Math.max(0, after.lastIndexOf(' ')));
  return {
    before: cutBefore ? `…${before.trimStart()}` : before.trimStart(),
    quote: clean(h.exact).trim(),
    after: cutAfter ? `${after.trimEnd()}…` : after.trimEnd(),
  };
}
