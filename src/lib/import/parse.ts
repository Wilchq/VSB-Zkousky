import { importCardText, type ImportCard, type ImportFile } from './format';
import { normalizeName } from '../normalize';
import { sourceFieldWarning } from '../course/url';
import { collectPackageImageRefs, IMAGES_NEED_PACKAGE_ERROR } from './packageRefs';
import { lessonFileIssues } from './lessonChecks';
import {
  BLOCK_FIELDS,
  cardListSchema,
  describeLocation,
  formatMessage,
  ID_PATTERN,
  importFileSchema,
  issueToMessage,
  toImportCard,
  toImportFile,
} from './schema';

export interface ParseOptions {
  /** V `content/` je `id` povinné u každé karty a poznámky. */
  requireIds?: boolean;
  /** Odkazy na obrázky v balíčku jsou povolené jen při importu celého balíčku (ZIP / složka). */
  allowImages?: boolean;
}

export interface ParseResult<T> {
  /** Výsledek – jen když nejsou žádné chyby. */
  data?: T;
  errors: string[];
  warnings: string[];
}

/* ---------- Vyčištění vstupu ---------- */

/**
 * Odstraní obalení ```json … ``` a text před první `{` (nebo `[`) a za poslední `}` (`]`).
 * AI tam často přidá úvodní větu nebo Markdown blok.
 */
export function cleanInput(text: string, allowArray = false): string {
  let s = text.replace(/^\uFEFF/, '').trim();
  // Uzavírací ``` jen na samostatném řádku: v textech JSON (např. kód v lekci) je ``` taky, ale nikdy na začátku řádku.
  const open = /```(?:json|JSON)?[ \t]*\r?\n/.exec(s);
  if (open) {
    const rest = s.slice(open.index + open[0].length);
    const close = /\r?\n[ \t]*```[ \t]*(?:\r?\n|$)/.exec(rest);
    s = (close ? rest.slice(0, close.index) : rest).trim();
  }
  const openers = allowArray ? ['{', '['] : ['{'];
  const starts = openers.map((o) => s.indexOf(o)).filter((i) => i >= 0);
  if (starts.length === 0) return s;
  const start = Math.min(...starts);
  const closer = s[start] === '[' ? ']' : '}';
  const end = s.lastIndexOf(closer);
  return end > start ? s.slice(start, end + 1) : s.slice(start);
}

/**
 * Opraví nezdvojená zpětná lomítka, která v JSON nejsou platná (např. \sqrt, \cdot, \alpha).
 * Platné escape sekvence (\n, \t, \", \\, \uXXXX…) nechá být.
 */
export function repairBackslashes(json: string): { text: string; repaired: number } {
  let out = '';
  let inString = false;
  let repaired = 0;
  for (let i = 0; i < json.length; i++) {
    const ch = json[i];
    if (!inString) {
      if (ch === '"') inString = true;
      out += ch;
      continue;
    }
    if (ch === '"') {
      inString = false;
      out += ch;
    } else if (ch === '\\') {
      const next = json[i + 1] ?? '';
      const validEscape = '"\\/bfnrt'.includes(next) || (next === 'u' && /^[0-9a-fA-F]{4}$/.test(json.slice(i + 2, i + 6)));
      if (validEscape && next !== '') {
        out += ch + next;
        i++;
      } else {
        out += '\\\\';
        repaired++;
      }
    } else {
      out += ch;
    }
  }
  return { text: out, repaired };
}

/** Řídicí znaky vzniklé z nezdvojených lomítek (\frac → form feed + „rac“, \beta, \times, \rho…). */
const CONTROL_FIX: Record<string, string> = { '\b': '\\b', '\f': '\\f', '\t': '\\t', '\r': '\\r' };

function fixControlChars(value: string): { value: string; fixed: boolean } {
  // \b a \f nejsou v běžném textu nikdy záměrně; \t a \r jen když za nimi hned následuje písmeno (\theta, \right).
  const result = value.replace(/[\b\f]|[\t\r](?=[a-zA-Z])/g, (c) => CONTROL_FIX[c]);
  return { value: result, fixed: result !== value };
}

/** Rekurzivně opraví řídicí znaky ve všech textech; vrátí cesty, kde k opravě došlo. */
function fixControlCharsDeep(node: unknown, path: PropertyKey[], fixedPaths: PropertyKey[][]): unknown {
  if (typeof node === 'string') {
    const r = fixControlChars(node);
    if (r.fixed) fixedPaths.push(path);
    return r.value;
  }
  if (Array.isArray(node)) return node.map((v, i) => fixControlCharsDeep(v, [...path, i], fixedPaths));
  if (node && typeof node === 'object') {
    return Object.fromEntries(Object.entries(node).map(([k, v]) => [k, fixControlCharsDeep(v, [...path, k], fixedPaths)]));
  }
  return node;
}

/* ---------- Parsování JSON s přesným místem chyby ---------- */

function lineAndColumn(text: string, position: number): { line: number; column: number } {
  const before = text.slice(0, position);
  const line = before.split('\n').length;
  const column = position - before.lastIndexOf('\n');
  return { line, column };
}

export function parseJsonText(text: string): { value?: unknown; error?: string } {
  if (!text.trim()) return { error: 'Vstup je prázdný – vlož JSON nebo vyber soubor.' };
  try {
    return { value: JSON.parse(text) };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    const lc = msg.match(/line (\d+) column (\d+)/);
    const pos = msg.match(/position (\d+)/);
    let where = '';
    if (lc) where = ` na řádku ${lc[1]}, sloupci ${lc[2]}`;
    else if (pos) {
      const { line, column } = lineAndColumn(text, Number(pos[1]));
      where = ` na řádku ${line}, sloupci ${column}`;
    }
    const hint = /end of JSON|Unterminated/i.test(msg)
      ? 'Text je nejspíš useknutý – chybí konec (uzavírací závorky).'
      : 'Zkontroluj čárky mezi položkami, uvozovky kolem textů a zdvojená zpětná lomítka.';
    return { error: `Neplatný JSON${where}. ${hint}` };
  }
}

/* ---------- Varování ---------- */

const ALLOWED_KEYS = {
  root: ['verze', 'predmet', 'styl', 'stylZduvodneni', 'kurz', 'okruhy', 'mapa'],
  map: ['uzly', 'vazby'],
  mapNode: ['id', 'nazev', 'popis', 'skupina', 'odkaz'],
  mapEdge: ['z', 'do', 'typ', 'popis'],
  course: ['varianta', 'popis', 'cil', 'zdroje'],
  courseSource: ['nazev', 'url', 'popis'],
  topic: ['nazev', 'obrazky', 'poznamky', 'karty', 'lekce'],
  image: ['soubor', 'popis', 'zdroj'],
  note: ['id', 'nadpis', 'obsah', 'zdroj'],
  card: ['id', 'typ', 'otazka', 'text', 'odpoved', 'moznosti', 'spravna', 'vysvetleni', 'stitky', 'zdroj', 'obrazek', 'obrazekPopis', 'lekce', 'stranka'],
  lesson: ['id', 'nazev', 'cil', 'predpoklady', 'navaznosti', 'proc', 'minuty', 'obtiznost', 'styl', 'zdroj', 'stranky'],
  page: ['id', 'nadpis', 'bloky'],
};

export const MAX_GALLERY_IMAGES = 30;

const TYPE_FIELDS: Record<string, string[]> = {
  flashcard: ['odpoved'],
  open: ['odpoved'],
  mcq: ['moznosti', 'spravna'],
  truefalse: ['spravna'],
  doplnovacka: [],
};

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function warnAt(root: unknown, path: PropertyKey[], message: string): string {
  return formatMessage({ location: describeLocation(root, path).location, message });
}

function unknownKeyWarnings(root: unknown, value: unknown, allowed: string[], path: PropertyKey[], out: string[]) {
  if (!isRecord(value)) return;
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) out.push(warnAt(root, path, `neznámé pole „${key}“ bude ignorováno`));
  }
}

function collectCardWarnings(root: unknown, cards: unknown, path: PropertyKey[], out: string[]) {
  if (!Array.isArray(cards)) return;
  cards.forEach((card, j) => {
    const cardPath = [...path, j];
    unknownKeyWarnings(root, card, ALLOWED_KEYS.card, cardPath, out);
    if (isRecord(card) && typeof card.typ === 'string' && TYPE_FIELDS[card.typ]) {
      const specific = ['odpoved', 'moznosti', 'spravna'];
      for (const key of specific) {
        if (key in card && !TYPE_FIELDS[card.typ].includes(key)) {
          out.push(warnAt(root, cardPath, `pole „${key}“ se u typu „${card.typ}“ nepoužívá`));
        }
      }
    }
  });
}

function collectLessonWarnings(root: unknown, lesson: unknown, path: PropertyKey[], out: string[]) {
  unknownKeyWarnings(root, lesson, ALLOWED_KEYS.lesson, path, out);
  if (!isRecord(lesson) || !Array.isArray(lesson.stranky)) return;
  lesson.stranky.forEach((page, i) => {
    unknownKeyWarnings(root, page, ALLOWED_KEYS.page, [...path, 'stranky', i], out);
    if (!isRecord(page) || !Array.isArray(page.bloky)) return;
    page.bloky.forEach((block, j) => {
      if (!isRecord(block) || typeof block.typ !== 'string' || !(block.typ in BLOCK_FIELDS)) return;
      const allowed = ['typ', 'id', ...BLOCK_FIELDS[block.typ as keyof typeof BLOCK_FIELDS]];
      unknownKeyWarnings(root, block, allowed, [...path, 'stranky', i, 'bloky', j], out);
    });
  });
}

function rawWarnings(raw: unknown): string[] {
  const out: string[] = [];
  unknownKeyWarnings(raw, raw, ALLOWED_KEYS.root, [], out);
  if (isRecord(raw) && isRecord(raw.kurz)) {
    // Prázdný klíč na konci: místo se popíše jako „Kurz“ (describeLocation).
    unknownKeyWarnings(raw, raw.kurz, ALLOWED_KEYS.course, ['kurz', ''], out);
    if (Array.isArray(raw.kurz.zdroje)) raw.kurz.zdroje.forEach((z, i) => unknownKeyWarnings(raw, z, ALLOWED_KEYS.courseSource, ['kurz', 'zdroje', i], out));
  }
  if (isRecord(raw) && isRecord(raw.mapa)) {
    unknownKeyWarnings(raw, raw.mapa, ALLOWED_KEYS.map, ['mapa', ''], out);
    if (Array.isArray(raw.mapa.uzly)) raw.mapa.uzly.forEach((n, i) => unknownKeyWarnings(raw, n, ALLOWED_KEYS.mapNode, ['mapa', 'uzly', i], out));
    if (Array.isArray(raw.mapa.vazby)) raw.mapa.vazby.forEach((e, i) => unknownKeyWarnings(raw, e, ALLOWED_KEYS.mapEdge, ['mapa', 'vazby', i], out));
  }
  if (isRecord(raw) && Array.isArray(raw.okruhy)) {
    raw.okruhy.forEach((topic, i) => {
      unknownKeyWarnings(raw, topic, ALLOWED_KEYS.topic, ['okruhy', i], out);
      if (!isRecord(topic)) return;
      if (Array.isArray(topic.obrazky)) {
        topic.obrazky.forEach((img, j) => unknownKeyWarnings(raw, img, ALLOWED_KEYS.image, ['okruhy', i, 'obrazky', j], out));
      }
      if (Array.isArray(topic.poznamky)) {
        topic.poznamky.forEach((n, j) => unknownKeyWarnings(raw, n, ALLOWED_KEYS.note, ['okruhy', i, 'poznamky', j], out));
      }
      collectCardWarnings(raw, topic.karty, ['okruhy', i, 'karty'], out);
      if (Array.isArray(topic.lekce)) topic.lekce.forEach((l, j) => collectLessonWarnings(raw, l, ['okruhy', i, 'lekce', j], out));
    });
  }
  return out;
}

/** Varování nad platným souborem: duplicitní otázky, mcq se správnou odpovědí stále na stejné pozici. */
export function contentWarnings(file: ImportFile): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  const mcqPositions: number[] = [];
  const sourceWarning = (where: string, source: string | undefined) => {
    const w = source ? sourceFieldWarning(source) : null;
    if (w) out.push(`${where}: ${w}.`);
  };
  file.okruhy.forEach((topic, i) => {
    const t = `Okruh ${i + 1} („${topic.nazev}“)`;
    (topic.poznamky ?? []).forEach((n, j) => sourceWarning(`${t}, poznámka ${j + 1}`, n.zdroj));
    (topic.lekce ?? []).forEach((l, j) => sourceWarning(`${t}, lekce ${j + 1} („${l.nazev}“)`, l.zdroj));
    (topic.karty ?? []).forEach((c, j) => sourceWarning(`${t}, karta ${j + 1}`, c.zdroj));
    if ((topic.obrazky?.length ?? 0) > MAX_GALLERY_IMAGES) {
      out.push(`Okruh ${i + 1} („${topic.nazev}“): galerie má ${topic.obrazky?.length} obrázků – víc než ${MAX_GALLERY_IMAGES} je nepřehledné, zvaž rozdělení okruhu.`);
    }
    (topic.karty ?? []).forEach((card, j) => {
      const where = `Okruh ${i + 1} („${topic.nazev}“), karta ${j + 1}`;
      const key = normalizeName(importCardText(card));
      const first = seen.get(key);
      if (first) out.push(`${where}: stejná otázka už v souboru je (${first.charAt(0).toLowerCase()}${first.slice(1)}).`);
      else seen.set(key, where);
      if (card.typ === 'mcq') mcqPositions.push(card.spravna);
    });
  });
  if (mcqPositions.length >= 3 && mcqPositions.every((p) => p === mcqPositions[0])) {
    out.push(
      `Ve všech ${mcqPositions.length} kartách typu „mcq“ je správná odpověď na stejné pozici (${mcqPositions[0]}). Při učení se možnosti míchají, ale zkus AI požádat, ať pozici střídá.`,
    );
  }
  return out;
}

function duplicateIdErrors(file: ImportFile): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  file.okruhy.forEach((topic, i) => {
    const check = (id: string | undefined, where: string) => {
      if (!id) return;
      const first = seen.get(id);
      if (first) out.push(`${where}: id „${id}“ už je použité (${first}).`);
      else seen.set(id, where);
    };
    (topic.poznamky ?? []).forEach((n, j) => check(n.id, `Okruh ${i + 1} („${topic.nazev}“), poznámka ${j + 1}`));
    (topic.karty ?? []).forEach((c, j) => check(c.id, `Okruh ${i + 1} („${topic.nazev}“), karta ${j + 1}`));
    (topic.lekce ?? []).forEach((l, j) => check(l.id, `Okruh ${i + 1} („${topic.nazev}“), lekce ${j + 1} („${l.nazev}“)`));
  });
  return out;
}

function missingIdErrors(file: ImportFile): string[] {
  const out: string[] = [];
  file.okruhy.forEach((topic, i) => {
    (topic.poznamky ?? []).forEach((n, j) => {
      if (!n.id) out.push(`Okruh ${i + 1} („${topic.nazev}“), poznámka ${j + 1}: chybí povinné pole „id“ (v content/ je povinné).`);
    });
    (topic.karty ?? []).forEach((c, j) => {
      if (!c.id) out.push(`Okruh ${i + 1} („${topic.nazev}“), karta ${j + 1}: chybí povinné pole „id“ (v content/ je povinné).`);
    });
  });
  return out;
}

/* ---------- Veřejné API ---------- */

function preprocess(text: string, allowArray: boolean): { raw?: unknown; error?: string; warnings: string[] } {
  const warnings: string[] = [];
  const cleaned = cleanInput(text, allowArray);
  const { text: repairedText, repaired } = repairBackslashes(cleaned);
  const parsed = parseJsonText(repairedText);
  if (parsed.error) return { error: parsed.error, warnings };
  if (repaired > 0) {
    warnings.push(
      `Opraveno ${repaired}× nezdvojené zpětné lomítko (např. \\sqrt → \\\\sqrt). Zkontroluj vzorce v náhledu.`,
    );
  }
  const fixedPaths: PropertyKey[][] = [];
  const raw = fixControlCharsDeep(parsed.value, [], fixedPaths);
  for (const p of fixedPaths) {
    warnings.push(
      warnAt(raw, p.slice(0, -1), `v poli „${String(p[p.length - 1])}“ bylo nezdvojené zpětné lomítko (např. \\frac, \\times) – opraveno, zkontroluj vzorec`),
    );
  }
  return { raw, warnings };
}

/** Zvaliduje už rozparsovaný JSON (např. soubor z content/). */
export function validateImportValue(raw: unknown, options: ParseOptions = {}): ParseResult<ImportFile> {
  const warnings = rawWarnings(raw);
  const result = importFileSchema.safeParse(raw, { reportInput: true });
  if (!result.success) {
    const errors = result.error.issues.map((issue) => formatMessage(issueToMessage(raw, issue)));
    return { errors: [...new Set(errors)], warnings };
  }
  const file = toImportFile(result.data);
  if (!options.allowImages && collectPackageImageRefs(file).length > 0) {
    return { errors: [IMAGES_NEED_PACKAGE_ERROR], warnings };
  }
  const lessonIssues = lessonFileIssues(file);
  const errors = [...duplicateIdErrors(file), ...(options.requireIds ? missingIdErrors(file) : []), ...lessonIssues.errors];
  if (errors.length > 0) return { errors, warnings: [...warnings, ...lessonIssues.warnings] };
  return { data: file, errors: [], warnings: [...warnings, ...lessonIssues.warnings, ...contentWarnings(file)] };
}

/** Celý import z textu: vyčištění → oprava lomítek → JSON → validace → varování. */
export function parseImportText(text: string, options: ParseOptions = {}): ParseResult<ImportFile> {
  const pre = preprocess(text, false);
  if (pre.error) return { errors: [pre.error], warnings: pre.warnings };
  const result = validateImportValue(pre.raw, options);
  return { ...result, warnings: [...pre.warnings, ...result.warnings] };
}

/** Hromadné přidání: JSON jen s kartami – `{ "karty": [...] }` nebo rovnou `[...]`. */
export function parseCardListText(text: string): ParseResult<ImportCard[]> {
  const pre = preprocess(text, true);
  if (pre.error) return { errors: [pre.error], warnings: pre.warnings };
  const raw = Array.isArray(pre.raw) ? { karty: pre.raw } : pre.raw;
  const warnings = [...pre.warnings];
  if (isRecord(raw)) collectCardWarnings(raw, raw.karty, ['karty'], warnings);
  const result = cardListSchema.safeParse(raw, { reportInput: true });
  if (!result.success) {
    return {
      errors: [...new Set(result.error.issues.map((issue) => formatMessage(issueToMessage(raw, issue))))],
      warnings,
    };
  }
  const cards = result.data.karty.map(toImportCard);
  if (collectPackageImageRefs({ verze: 2, predmet: '', okruhy: [{ nazev: '', karty: cards }] }).length > 0) {
    return { errors: [IMAGES_NEED_PACKAGE_ERROR], warnings };
  }
  return { data: cards, errors: [], warnings };
}

export { ID_PATTERN };
