import Papa from 'papaparse';
import type { ImportCard } from './import/format';
import { normalizeForSearch } from './normalize';

export type CsvEncoding = 'utf-8' | 'windows-1250';

/**
 * Dekóduje bajty CSV: nejdřív UTF-8, a když text obsahuje „�“, zkusí windows-1250 (český Excel).
 */
export function decodeCsvBytes(bytes: Uint8Array): { text: string; encoding: CsvEncoding } {
  const utf8 = new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '');
  if (!utf8.includes('�')) return { text: utf8, encoding: 'utf-8' };
  return { text: new TextDecoder('windows-1250').decode(bytes), encoding: 'windows-1250' };
}

export type CsvDelimiter = ';' | ',' | '\t';

/** Rozpozná oddělovač podle prvního neprázdného řádku (mimo uvozovky). Přednost má středník. */
export function detectDelimiter(text: string): CsvDelimiter {
  const firstLine = text.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const counts: Record<CsvDelimiter, number> = { ';': 0, ',': 0, '\t': 0 };
  let inQuotes = false;
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch as CsvDelimiter]++;
  }
  if (counts[';'] > 0) return ';';
  if (counts['\t'] > 0) return '\t';
  if (counts[','] > 0) return ',';
  return ';';
}

function isHeader(row: string[]): boolean {
  const a = normalizeForSearch(row[0] ?? '');
  const b = normalizeForSearch(row[1] ?? '');
  return (a === 'otazka' || a === 'question') && (b === 'odpoved' || b === 'answer');
}

export interface CsvResult {
  cards: ImportCard[];
  delimiter: CsvDelimiter;
  hasHeader: boolean;
  /** Přeskočené řádky a další upozornění. */
  warnings: string[];
}

/**
 * CSV / řádky „otázka ; odpověď [; vysvětlení]“ → karty typu flashcard.
 * Uvozovky podle RFC 4180, první řádek je hlavička, když odpovídá „otázka;odpověď“.
 */
export function parseCsvCards(text: string): CsvResult {
  const delimiter = detectDelimiter(text);
  const parsed = Papa.parse<string[]>(text.replace(/^\uFEFF/, ''), { delimiter, skipEmptyLines: 'greedy' });
  const rows = parsed.data;
  const hasHeader = rows.length > 0 && isHeader(rows[0]);
  const warnings: string[] = [];
  const cards: ImportCard[] = [];

  rows.forEach((row, index) => {
    if (index === 0 && hasHeader) return;
    const line = index + 1;
    const [question = '', answer = '', explanation = ''] = row.map((c) => c.trim());
    if (!question && !answer) return;
    if (!question) {
      warnings.push(`Řádek ${line}: chybí otázka – řádek byl přeskočen.`);
      return;
    }
    if (!answer) {
      warnings.push(`Řádek ${line}: chybí odpověď (oddělovač „${delimiter === '\t' ? 'tabulátor' : delimiter}“) – řádek byl přeskočen.`);
      return;
    }
    if (row.length > 3 && row.slice(3).some((c) => c.trim())) {
      warnings.push(`Řádek ${line}: sloupce za třetím (vysvětlení) se ignorují.`);
    }
    cards.push({ typ: 'flashcard', otazka: question, odpoved: answer, ...(explanation && { vysvetleni: explanation }) });
  });

  return { cards, delimiter, hasHeader, warnings };
}

export const DELIMITER_LABELS: Record<CsvDelimiter, string> = { ';': 'středník', ',': 'čárka', '\t': 'tabulátor' };
