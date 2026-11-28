/**
 * Typy importního formátu verze 1 (klíče česky – formát generuje AI).
 * Zod schéma s validací přibude v lib/import/schema.ts a musí odpovídat těmto typům.
 */
export interface ImportNote {
  id?: string;
  nadpis: string;
  obsah: string;
}

interface ImportCardBase {
  id?: string;
  otazka: string;
  vysvetleni?: string;
  stitky?: string[];
}

export type ImportCard =
  | (ImportCardBase & { typ: 'flashcard'; odpoved: string })
  | (ImportCardBase & { typ: 'open'; odpoved: string })
  | (ImportCardBase & { typ: 'mcq'; moznosti: string[]; spravna: number })
  | (ImportCardBase & { typ: 'truefalse'; spravna: boolean });

export interface ImportTopic {
  nazev: string;
  poznamky?: ImportNote[];
  karty?: ImportCard[];
}

export interface ImportFile {
  verze: 1;
  predmet: string;
  okruhy: ImportTopic[];
}
