/**
 * Doplňovačka (cloze, zadání v3 sekce 4.6): text s mezerami `{{odpověď}}` nebo `{{odpověď::nápověda}}`.
 * Každá mezera je samostatná karta (clozeIndex od 1). Čisté funkce bez Reactu a Dexie.
 */

export const CLOZE_MAX_GAPS = 20;

export interface ClozeGap {
  /** Pořadí mezery v textu (od 1). */
  index: number;
  answer: string;
  hint?: string;
}

const GAP_RE = /\{\{([\s\S]*?)\}\}/g;

function splitGap(inner: string): { answer: string; hint?: string } {
  const at = inner.indexOf('::');
  if (at < 0) return { answer: inner.trim() };
  const hint = inner.slice(at + 2).trim();
  return { answer: inner.slice(0, at).trim(), ...(hint && { hint }) };
}

/** Všechny mezery v textu v pořadí výskytu. */
export function parseCloze(text: string): ClozeGap[] {
  return [...text.matchAll(GAP_RE)].map((m, i) => ({ index: i + 1, ...splitGap(m[1]) }));
}

export function clozeGapCount(text: string): number {
  return parseCloze(text).length;
}

function replaceGaps(text: string, render: (gap: ClozeGap) => string): string {
  let i = 0;
  return text.replace(GAP_RE, (_, inner: string) => render({ index: ++i, ...splitGap(inner) }));
}

/** Líc karty: aktivní mezera je skrytá (`[…]` nebo `[nápověda]`), ostatní jsou doplněné. */
export function clozeFront(text: string, index: number): string {
  return replaceGaps(text, (g) => (g.index === index ? `**[${g.hint ?? '…'}]**` : g.answer));
}

/** Rub karty: aktivní mezera doplněná a zvýrazněná tučně. */
export function clozeBack(text: string, index: number): string {
  return replaceGaps(text, (g) => (g.index === index ? `**${g.answer}**` : g.answer));
}

/** Celý text se všemi mezerami doplněnými (pro seznamy a vyhledávání). */
export function clozePlain(text: string): string {
  return replaceGaps(text, (g) => g.answer);
}

/** Správná odpověď mezery (prázdný text, když mezera neexistuje). */
export function clozeAnswer(text: string, index: number): string {
  return parseCloze(text).find((g) => g.index === index)?.answer ?? '';
}

/** Česká chybová hlášení k textu doplňovačky (prázdné pole = v pořádku). */
export function validateClozeText(text: string): string[] {
  const errors: string[] = [];
  const gaps = parseCloze(text);
  if (!text.trim()) return ['Vyplň text doplňovačky.'];
  if (gaps.length === 0) errors.push('Text musí mít aspoň jednu mezeru ve tvaru {{odpověď}}.');
  if (gaps.length > CLOZE_MAX_GAPS) errors.push(`Nejvýš ${CLOZE_MAX_GAPS} mezer v jednom textu (má ${gaps.length}).`);
  if (gaps.some((g) => !g.answer)) errors.push('Mezera {{…}} nesmí být prázdná.');
  const rest = text.replace(GAP_RE, '');
  if (rest.includes('{{') || rest.includes('}}')) errors.push('Neuzavřená mezera – každé {{ musí mít své }}.');
  return errors;
}

/** Text otázky karty pro zobrazení – u doplňovačky líc se skrytou mezerou, jinak otázka. */
export function cardFront(card: { type: string; question: string; clozeIndex?: number }): string {
  return card.type === 'cloze' && card.clozeIndex !== undefined ? clozeFront(card.question, card.clozeIndex) : card.question;
}

export interface ClozeGroupPlan {
  /** Mezery, které už kartu mají (zachová se postup). */
  keep: number[];
  /** Nové mezery – vzniknou nové karty. */
  create: number[];
  /** Mezery, které v textu už nejsou – jejich karty se smažou. */
  remove: number[];
}

/** Co se stane s kartami doplňovačky po úpravě textu: `existing` = clozeIndex uložených sourozenců. */
export function planClozeGroup(existing: readonly number[], gapCount: number): ClozeGroupPlan {
  const have = new Set(existing);
  const all = Array.from({ length: gapCount }, (_, i) => i + 1);
  return {
    keep: all.filter((i) => have.has(i)),
    create: all.filter((i) => !have.has(i)),
    remove: [...have].filter((i) => i > gapCount).sort((a, b) => a - b),
  };
}
