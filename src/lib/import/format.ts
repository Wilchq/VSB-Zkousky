/**
 * Typy importního formátu (klíče česky – formát generuje AI).
 * Verze 1 = texty; verze 2 = verze 1 + obrázky (galerie okruhu, obrázek u karty) a zdroje.
 * Zod schéma s validací je v lib/import/schema.ts a musí odpovídat těmto typům.
 */
export interface ImportImage {
  /** Cesta v balíčku, např. „obrazky/bunka-stavba.webp“. */
  soubor: string;
  popis: string;
  zdroj?: string;
}

export interface ImportNote {
  id?: string;
  nadpis: string;
  obsah: string;
  zdroj?: string;
}

interface ImportCardBase {
  id?: string;
  otazka: string;
  vysvetleni?: string;
  stitky?: string[];
  zdroj?: string;
  /** Cesta k obrázku u otázky (jen verze 2). */
  obrazek?: string;
  obrazekPopis?: string;
}

export type ImportCard =
  | (ImportCardBase & { typ: 'flashcard'; odpoved: string })
  | (ImportCardBase & { typ: 'open'; odpoved: string })
  | (ImportCardBase & { typ: 'mcq'; moznosti: string[]; spravna: number })
  | (ImportCardBase & { typ: 'truefalse'; spravna: boolean });

export interface ImportTopic {
  nazev: string;
  obrazky?: ImportImage[];
  poznamky?: ImportNote[];
  karty?: ImportCard[];
}

export interface ImportFile {
  verze: 1 | 2;
  predmet: string;
  okruhy: ImportTopic[];
}
