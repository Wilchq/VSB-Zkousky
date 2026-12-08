/**
 * Typy importního formátu (klíče česky – formát generuje AI).
 * Verze 1 = texty; verze 2 = verze 1 + obrázky (galerie okruhu, obrázek u karty) a zdroje;
 * verze 3 = verze 2 + styl předmětu, lekce v okruhu a vazby karet na lekci (zadání v3);
 * verze 4 = verze 3 + objekt „kurz“ (import založí / doplní kurz) a blok „ukol“;
 * verze 5 = verze 4 + objekt „mapa“ (uzly a vazby myšlenkové mapy).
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
  vysvetleni?: string;
  stitky?: string[];
  zdroj?: string;
  /** Cesta k obrázku u otázky (jen verze 2). */
  obrazek?: string;
  obrazekPopis?: string;
  /** Id lekce ze souboru (jen verze 3). */
  lekce?: string;
  /** Id stránky v té lekci (jen verze 3). */
  stranka?: string;
}

export type ImportCard =
  | (ImportCardBase & { typ: 'flashcard'; otazka: string; odpoved: string })
  | (ImportCardBase & { typ: 'open'; otazka: string; odpoved: string })
  | (ImportCardBase & { typ: 'mcq'; otazka: string; moznosti: string[]; spravna: number })
  | (ImportCardBase & { typ: 'truefalse'; otazka: string; spravna: boolean })
  /** Doplňovačka (jen verze 3): text s mezerami {{odpověď}} / {{odpověď::nápověda}}, každá mezera = karta. */
  | (ImportCardBase & { typ: 'doplnovacka'; text: string });

/** Text karty z importu (otázka, u doplňovačky text s mezerami). */
export function importCardText(card: ImportCard): string {
  return card.typ === 'doplnovacka' ? card.text : card.otazka;
}

export interface ImportTopic {
  nazev: string;
  obrazky?: ImportImage[];
  poznamky?: ImportNote[];
  karty?: ImportCard[];
  lekce?: ImportLesson[];
}

export interface ImportCourseSource {
  nazev: string;
  /** Jen https://… */
  url: string;
  popis?: string;
}

/** Údaje kurzu (jen verze 4): když je v souboru, import založí nebo doplní kurz, ne předmět. */
export interface ImportCourse {
  varianta: string;
  popis: string;
  cil: string[];
  zdroje: ImportCourseSource[];
}

export interface ImportFile {
  verze: 1 | 2 | 3 | 4 | 5;
  predmet: string;
  styl?: ImportStyle;
  stylZduvodneni?: string;
  kurz?: ImportCourse;
  /** Ve verzi 5 může být prázdné, když soubor nese jen mapu. */
  okruhy: ImportTopic[];
  mapa?: ImportMap;
}

/* ---------- Verze 5: myšlenková mapa ---------- */

export interface ImportMapNode {
  /** Id uzlu ze souboru ([a-z0-9-]) – podle něj se při dalším importu aktualizuje text. */
  id: string;
  nazev: string;
  popis?: string;
  /** Okruh: název okruhu nebo odkaz `okruh:…` z osnovy. */
  skupina?: string;
  /** Odkaz na výklad z osnovy: `lekce:…`, `poznamka:…`, `pojem:…`. */
  odkaz?: string;
}

export interface ImportMapEdge {
  /** Id uzlu ze souboru, nebo odkaz na uzel z osnovy (`predmet`, `okruh:…`, `lekce:…`, `poznamka:…`, `pojem:…`). */
  z: string;
  do: string;
  typ: 'obsahuje' | 'vede-k' | 'predpoklad' | 'priklad' | 'protiklad' | 'souvisi';
  popis?: string;
}

export interface ImportMap {
  uzly: ImportMapNode[];
  vazby: ImportMapEdge[];
}

/* ---------- Verze 3: Učebnice ---------- */

export type ImportStyle = 'porozumeni' | 'pamet' | 'mix';

export type ImportBlock =
  | { typ: 'text'; id?: string; obsah: string }
  | { typ: 'odhadni'; id?: string; otazka: string; odhaleni: string; moznosti?: string[] }
  | { typ: 'proc'; id?: string; otazka: string; odpoved: string }
  | { typ: 'kontrola'; id?: string; druh: 'mcq'; otazka: string; moznosti: string[]; spravna: number; vysvetleni: string; povinna?: boolean }
  | { typ: 'kontrola'; id?: string; druh: 'truefalse'; otazka: string; spravna: boolean; vysvetleni: string; povinna?: boolean }
  | { typ: 'kontrola'; id?: string; druh: 'open'; otazka: string; odpoved: string; vysvetleni: string; povinna?: boolean }
  | { typ: 'vlastnimi-slovy'; id?: string; zadani: string; vzor: string }
  | { typ: 'kroky'; id?: string; nadpis?: string; zadani?: string; kroky: { obsah: string; proc: string }[] }
  | { typ: 'rozbal'; id?: string; nadpis: string; obsah: string }
  | { typ: 'pomucka'; id?: string; obsah: string }
  | { typ: 'hacek'; id?: string; obsah: string }
  | { typ: 'shrnuti'; id?: string; body: string[] }
  | { typ: 'pojmy'; id?: string; pojmy: { pojem: string; vyznam: string; stranka?: string }[] }
  /** Praktický úkol (jen verze 4). */
  | { typ: 'ukol'; id?: string; zadani: string; napoveda?: string; reseni: string };

export interface ImportPage {
  id?: string;
  nadpis?: string;
  bloky: ImportBlock[];
}

export interface ImportLesson {
  id: string;
  nazev: string;
  cil: string[];
  predpoklady?: string[];
  navaznosti?: string[];
  proc?: string;
  minuty?: number;
  obtiznost?: 1 | 2 | 3;
  styl?: ImportStyle;
  zdroj?: string;
  stranky: ImportPage[];
}
