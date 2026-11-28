/**
 * Normalizace názvu pro párování předmětů, okruhů a otázek:
 * bez ohledu na velikost písmen a mezery (okraje, vícenásobné), diakritika se rozlišuje.
 */
export function normalizeName(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('cs');
}

/** Normalizace pro vyhledávání – navíc bez diakritiky. */
export function normalizeForSearch(value: string): string {
  return normalizeName(value).normalize('NFD').replace(/\p{Diacritic}/gu, '');
}
