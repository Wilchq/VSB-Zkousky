import { z } from 'zod';
import type { ImportCard, ImportFile, ImportNote, ImportTopic } from './format';

/**
 * Sdílené zod schéma importního formátu (verze 1).
 * Používá ho import v aplikaci, validace `content/` (scripts/validate-content.ts) i převod do modelu.
 */

export const CARD_TYPES = ['flashcard', 'mcq', 'truefalse', 'open'] as const;
export const ID_PATTERN = /^[a-z0-9-]+$/;

const idSchema = z.string().regex(ID_PATTERN);
const text = z.string().refine((s) => s.trim().length > 0, { message: 'EMPTY' });

const noteSchema = z.object({
  id: idSchema.optional(),
  nadpis: text,
  obsah: z.string(),
});

const cardSchema = z
  .object({
    id: idSchema.optional(),
    typ: z.enum(CARD_TYPES),
    otazka: text,
    odpoved: z.string().optional(),
    moznosti: z.array(z.string()).optional(),
    spravna: z.unknown().optional(),
    vysvetleni: z.string().optional(),
    stitky: z.array(z.string()).optional(),
  })
  .superRefine((card, ctx) => {
    const issue = (message: string, path: string) => ctx.addIssue({ code: 'custom', message, path: [path] });
    switch (card.typ) {
      case 'flashcard':
      case 'open':
        if (card.odpoved === undefined) issue(`typ „${card.typ}“ vyžaduje pole „odpoved“`, 'odpoved');
        else if (!card.odpoved.trim()) issue('pole „odpoved“ nesmí být prázdné', 'odpoved');
        break;
      case 'mcq': {
        if (card.moznosti === undefined) {
          issue('typ „mcq“ vyžaduje pole „moznosti“', 'moznosti');
        } else {
          const opts = card.moznosti.map((o) => o.trim());
          if (opts.length < 2 || opts.length > 6) issue(`pole „moznosti“ musí mít 2–6 položek (má ${opts.length})`, 'moznosti');
          if (opts.some((o) => !o)) issue('položky v „moznosti“ nesmí být prázdné', 'moznosti');
          if (new Set(opts).size !== opts.length) issue('položky v „moznosti“ se nesmí opakovat', 'moznosti');
        }
        if (card.spravna === undefined) issue('typ „mcq“ vyžaduje pole „spravna“ (index správné možnosti od 0)', 'spravna');
        else if (typeof card.spravna !== 'number' || !Number.isInteger(card.spravna) || card.spravna < 0) {
          issue(`„spravna“ u typu „mcq“ musí být celé číslo od 0 (je ${JSON.stringify(card.spravna)})`, 'spravna');
        } else if (card.moznosti && card.spravna >= card.moznosti.length) {
          issue(`„spravna“ je ${card.spravna}, ale možností je jen ${card.moznosti.length} (počítá se od 0)`, 'spravna');
        }
        break;
      }
      case 'truefalse':
        if (card.spravna === undefined) issue('typ „truefalse“ vyžaduje pole „spravna“ (true nebo false)', 'spravna');
        else if (typeof card.spravna !== 'boolean') {
          issue(`„spravna“ u typu „truefalse“ musí být true nebo false (je ${JSON.stringify(card.spravna)})`, 'spravna');
        }
        break;
    }
  });

const topicSchema = z.object({
  nazev: text,
  poznamky: z.array(noteSchema).optional(),
  karty: z.array(cardSchema).optional(),
});

export const importFileSchema = z.object({
  verze: z.literal(1),
  predmet: text,
  okruhy: z.array(topicSchema).min(1),
});

/** Schéma jen pro pole karet (hromadné přidání JSON do okruhu). */
export const cardListSchema = z.object({ karty: z.array(cardSchema) });

type ParsedCard = z.infer<typeof cardSchema>;

/** Převede zvalidovanou kartu na přesný typ importu (po superRefine víme, že pole jsou správně). */
export function toImportCard(c: ParsedCard): ImportCard {
  const base = {
    ...(c.id !== undefined && { id: c.id }),
    otazka: c.otazka,
    ...(c.vysvetleni !== undefined && { vysvetleni: c.vysvetleni }),
    ...(c.stitky !== undefined && { stitky: c.stitky }),
  };
  switch (c.typ) {
    case 'flashcard':
      return { ...base, typ: 'flashcard', odpoved: c.odpoved ?? '' };
    case 'open':
      return { ...base, typ: 'open', odpoved: c.odpoved ?? '' };
    case 'mcq':
      return { ...base, typ: 'mcq', moznosti: c.moznosti ?? [], spravna: typeof c.spravna === 'number' ? c.spravna : 0 };
    case 'truefalse':
      return { ...base, typ: 'truefalse', spravna: c.spravna === true };
  }
}

export function toImportFile(f: z.infer<typeof importFileSchema>): ImportFile {
  return {
    verze: 1,
    predmet: f.predmet,
    okruhy: f.okruhy.map(
      (t): ImportTopic => ({
        nazev: t.nazev,
        poznamky: (t.poznamky ?? []).map((n): ImportNote => ({ ...(n.id !== undefined && { id: n.id }), nadpis: n.nadpis, obsah: n.obsah })),
        karty: (t.karty ?? []).map(toImportCard),
      }),
    ),
  };
}

/* ---------- České chybové hlášky s přesným místem ---------- */

export interface ValidationMessage {
  /** Kde chyba je, např. „Okruh 2 („Buňka“), karta 5“. */
  location: string;
  message: string;
}

export function formatMessage(m: ValidationMessage): string {
  return m.location ? `${m.location}: ${m.message}.` : `${m.message.charAt(0).toUpperCase()}${m.message.slice(1)}.`;
}

type PathKey = PropertyKey;

function getAt(root: unknown, path: readonly PathKey[]): unknown {
  let cur = root;
  for (const key of path) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<PropertyKey, unknown>)[key];
  }
  return cur;
}

/** Popis místa podle cesty: ['okruhy', 1, 'karty', 4] → „Okruh 2 („Buňka“), karta 5“. */
export function describeLocation(root: unknown, path: readonly PathKey[]): { location: string; field?: string } {
  const parts: string[] = [];
  let field: string | undefined;
  for (let i = 0; i < path.length; i++) {
    const key = path[i];
    const next = path[i + 1];
    if (typeof next === 'number' && (key === 'okruhy' || key === 'karty' || key === 'poznamky')) {
      if (key === 'okruhy') {
        const name = getAt(root, [...path.slice(0, i + 2), 'nazev']);
        parts.push(typeof name === 'string' && name.trim() ? `Okruh ${next + 1} („${name.trim()}“)` : `Okruh ${next + 1}`);
      } else {
        parts.push(`${key === 'karty' ? 'karta' : 'poznámka'} ${next + 1}`);
      }
      i++;
    } else if (typeof key === 'number') {
      // index v poli hodnot (např. moznosti[2], stitky[0])
      field = `${field ?? ''}[${key}]`;
    } else {
      field = String(key);
    }
  }
  const location = parts.join(', ');
  return { location: location ? location.charAt(0).toUpperCase() + location.slice(1) : '', field };
}

const TYPE_NAMES: Record<string, string> = {
  string: 'text v uvozovkách',
  number: 'číslo',
  boolean: 'true nebo false',
  array: 'seznam [ … ]',
  object: 'objekt { … }',
  int: 'celé číslo',
};

/** Převede zod issue na českou hlášku. */
export function issueToMessage(root: unknown, issue: z.core.$ZodIssue): ValidationMessage {
  const { location, field } = describeLocation(root, issue.path);
  const f = field ? `„${field}“` : '';
  const hasInput = 'input' in issue && issue.input !== undefined;
  let message: string;
  switch (issue.code) {
    case 'invalid_type':
      if (!hasInput) message = `chybí povinné pole ${f}`;
      else if (issue.path.length === 0) message = 'soubor musí obsahovat JSON objekt { … }';
      else message = `pole ${f} musí být ${TYPE_NAMES[issue.expected] ?? issue.expected}`;
      break;
    case 'invalid_value':
      if (field === 'verze') message = `pole „verze“ musí být číslo 1 (je ${JSON.stringify(issue.input)})`;
      else if (field === 'typ') message = `neznámý typ ${JSON.stringify(issue.input)} – povolené jsou flashcard, mcq, truefalse, open`;
      else message = `pole ${f} má nepovolenou hodnotu`;
      break;
    case 'too_small':
      message = issue.origin === 'array' ? `pole ${f} musí obsahovat aspoň ${issue.minimum} položku` : `pole ${f} nesmí být prázdné`;
      break;
    case 'invalid_format':
      message = `${f === '„id“' ? `id ${JSON.stringify(issue.input)}` : `pole ${f}`} smí obsahovat jen malá písmena bez diakritiky, číslice a pomlčky`;
      break;
    case 'invalid_union':
      message = `pole ${f} má špatný typ hodnoty`;
      break;
    case 'custom':
      message = issue.message === 'EMPTY' ? `pole ${f} nesmí být prázdné` : issue.message;
      break;
    default:
      message = `pole ${f}: ${issue.message}`;
  }
  return { location, message };
}
