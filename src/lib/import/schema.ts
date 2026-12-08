import { z } from 'zod';
import { validateClozeText } from '../cloze';
import { isHttpsUrl, sourceFieldError } from '../course/url';
import type { ImportBlock, ImportCard, ImportCourse, ImportFile, ImportImage, ImportLesson, ImportMap, ImportNote, ImportPage, ImportTopic } from './format';
import { FILE_EDGE_TYPE_NAMES, isMapRef } from '../map/refs';

/**
 * Sdílené zod schéma importního formátu (verze 1, 2, 3, 4 a 5).
 * Používá ho import v aplikaci, validace `content/` (scripts/validate-content.ts) i převod do modelu.
 */

export const CARD_TYPES = ['flashcard', 'mcq', 'truefalse', 'open', 'doplnovacka'] as const;
export const ID_PATTERN = /^[a-z0-9-]+$/;
/** Cesta k obrázku v balíčku: obrazky/<název>.<webp|png|jpg|jpeg|svg>, název jen [a-z0-9_-]. */
export const IMAGE_PATH_PATTERN = /^obrazky\/[a-z0-9_-]+\.(webp|png|jpg|jpeg|svg)$/;
const IMAGE_PATH_HINT = 'musí mít tvar obrazky/<název>.<webp|png|jpg|jpeg|svg> (název jen malá písmena bez diakritiky, číslice, - a _)';

const idSchema = z.string().regex(ID_PATTERN);
const text = z.string().refine((s) => s.trim().length > 0, { message: 'EMPTY' });
/** Pole „zdroj“: text, adresa https://… nebo „Název – https://…“; jiné adresy než http(s) jsou chyba. */
const sourceSchema = z.string().superRefine((s, ctx) => {
  const error = sourceFieldError(s);
  if (error) ctx.addIssue({ code: 'custom', message: error });
});

const noteSchema = z.object({
  id: idSchema.optional(),
  nadpis: text,
  obsah: z.string(),
  zdroj: sourceSchema.optional(),
});

const imageSchema = z
  .object({
    soubor: z.string(),
    popis: text,
    zdroj: sourceSchema.optional(),
  })
  .superRefine((img, ctx) => {
    if (!IMAGE_PATH_PATTERN.test(img.soubor)) {
      ctx.addIssue({ code: 'custom', message: `„soubor“ ${JSON.stringify(img.soubor)} ${IMAGE_PATH_HINT}`, path: ['soubor'] });
    }
  });

type IssueFn = (message: string, path: string) => void;

/** Pravidla pro výběr z možností (karta mcq i blok kontrola). */
function checkChoices(moznosti: string[] | undefined, spravna: unknown, label: string, ofLabel: string, issue: IssueFn) {
  if (moznosti === undefined) {
    issue(`${label} vyžaduje pole „moznosti“`, 'moznosti');
  } else {
    const opts = moznosti.map((o) => o.trim());
    if (opts.length < 2 || opts.length > 6) issue(`pole „moznosti“ musí mít 2–6 položek (má ${opts.length})`, 'moznosti');
    if (opts.some((o) => !o)) issue('položky v „moznosti“ nesmí být prázdné', 'moznosti');
    if (new Set(opts).size !== opts.length) issue('položky v „moznosti“ se nesmí opakovat', 'moznosti');
  }
  if (spravna === undefined) issue(`${label} vyžaduje pole „spravna“ (index správné možnosti od 0)`, 'spravna');
  else if (typeof spravna !== 'number' || !Number.isInteger(spravna) || spravna < 0) {
    issue(`„spravna“ u ${ofLabel} musí být celé číslo od 0 (je ${JSON.stringify(spravna)})`, 'spravna');
  } else if (moznosti && spravna >= moznosti.length) {
    issue(`„spravna“ je ${spravna}, ale možností je jen ${moznosti.length} (počítá se od 0)`, 'spravna');
  }
}

function checkBool(spravna: unknown, label: string, ofLabel: string, issue: IssueFn) {
  if (spravna === undefined) issue(`${label} vyžaduje pole „spravna“ (true nebo false)`, 'spravna');
  else if (typeof spravna !== 'boolean') issue(`„spravna“ u ${ofLabel} musí být true nebo false (je ${JSON.stringify(spravna)})`, 'spravna');
}

function requireText(value: string | undefined, field: string, label: string, issue: IssueFn) {
  if (value === undefined) issue(`${label} vyžaduje pole „${field}“`, field);
  else if (!value.trim()) issue(`pole „${field}“ nesmí být prázdné`, field);
}

const cardSchema = z
  .object({
    id: idSchema.optional(),
    typ: z.enum(CARD_TYPES),
    otazka: z.string().optional(),
    text: z.string().optional(),
    odpoved: z.string().optional(),
    moznosti: z.array(z.string()).optional(),
    spravna: z.unknown().optional(),
    vysvetleni: z.string().optional(),
    stitky: z.array(z.string()).optional(),
    zdroj: sourceSchema.optional(),
    obrazek: z.string().optional(),
    obrazekPopis: z.string().optional(),
    lekce: idSchema.optional(),
    stranka: idSchema.optional(),
  })
  .superRefine((card, ctx) => {
    const issue = (message: string, path: string) => ctx.addIssue({ code: 'custom', message, path: [path] });
    if (card.stranka !== undefined && card.lekce === undefined) issue('pole „stranka“ jde použít jen spolu s „lekce“', 'stranka');
    if (card.obrazek !== undefined && !IMAGE_PATH_PATTERN.test(card.obrazek)) {
      issue(`„obrazek“ ${JSON.stringify(card.obrazek)} ${IMAGE_PATH_HINT}`, 'obrazek');
    }
    if (card.typ === 'doplnovacka') {
      if (card.text === undefined) issue('typ „doplnovacka“ vyžaduje pole „text“ s mezerami {{…}}', 'text');
      else for (const e of validateClozeText(card.text)) issue(e.replace(/\.$/, '').replace(/^./, (c) => c.toLowerCase()), 'text');
      if (card.otazka !== undefined) issue('typ „doplnovacka“ nemá pole „otazka“ – celý text patří do „text“', 'otazka');
    } else {
      if (card.otazka === undefined) issue('chybí povinné pole „otazka“', 'otazka');
      else if (!card.otazka.trim()) issue('pole „otazka“ nesmí být prázdné', 'otazka');
      if (card.text !== undefined) issue(`pole „text“ patří jen k typu „doplnovacka“`, 'text');
    }
    switch (card.typ) {
      case 'flashcard':
      case 'open':
        if (card.odpoved === undefined) issue(`typ „${card.typ}“ vyžaduje pole „odpoved“`, 'odpoved');
        else if (!card.odpoved.trim()) issue('pole „odpoved“ nesmí být prázdné', 'odpoved');
        break;
      case 'mcq':
        checkChoices(card.moznosti, card.spravna, 'typ „mcq“', 'typu „mcq“', issue);
        break;
      case 'truefalse':
        checkBool(card.spravna, 'typ „truefalse“', 'typu „truefalse“', issue);
        break;
      case 'doplnovacka':
        break;
    }
  });


/* ---------- Verze 3: lekce ---------- */

export const LEARNING_STYLES = ['porozumeni', 'pamet', 'mix'] as const;
export const BLOCK_TYPES = ['text', 'odhadni', 'proc', 'kontrola', 'vlastnimi-slovy', 'kroky', 'rozbal', 'pomucka', 'hacek', 'shrnuti', 'pojmy', 'ukol'] as const;
export const CHECK_KINDS = ['mcq', 'truefalse', 'open'] as const;
export const LESSON_LIMITS = { lessonsPerFile: 100, pagesPerLesson: 30, blocksPerPage: 20, goals: 6, steps: [2, 15], points: 10, terms: 30 } as const;

/** Pole, která jednotlivé typy bloků používají (kromě „typ“ a „id“) – pro varování o neznámých polích. */
export const BLOCK_FIELDS: Record<(typeof BLOCK_TYPES)[number], string[]> = {
  text: ['obsah'],
  odhadni: ['otazka', 'odhaleni', 'moznosti'],
  proc: ['otazka', 'odpoved'],
  kontrola: ['druh', 'otazka', 'moznosti', 'spravna', 'odpoved', 'vysvetleni', 'povinna'],
  'vlastnimi-slovy': ['zadani', 'vzor'],
  kroky: ['nadpis', 'zadani', 'kroky'],
  rozbal: ['nadpis', 'obsah'],
  pomucka: ['obsah'],
  hacek: ['obsah'],
  shrnuti: ['body'],
  pojmy: ['pojmy'],
  ukol: ['zadani', 'napoveda', 'reseni'],
};

const blockSchema = z
  .object({
    typ: z.string(),
    id: idSchema.optional(),
    obsah: z.string().optional(),
    otazka: z.string().optional(),
    odhaleni: z.string().optional(),
    odpoved: z.string().optional(),
    moznosti: z.array(z.string()).optional(),
    spravna: z.unknown().optional(),
    druh: z.string().optional(),
    vysvetleni: z.string().optional(),
    povinna: z.boolean().optional(),
    zadani: z.string().optional(),
    vzor: z.string().optional(),
    napoveda: z.string().optional(),
    reseni: z.string().optional(),
    nadpis: z.string().optional(),
    kroky: z.array(z.object({ obsah: text, proc: text })).optional(),
    body: z.array(text).optional(),
    pojmy: z.array(z.object({ pojem: text, vyznam: text, stranka: idSchema.optional() })).optional(),
  })
  .superRefine((b, ctx) => {
    const issue: IssueFn = (message, path) => ctx.addIssue({ code: 'custom', message, path: [path] });
    const label = `blok „${b.typ}“`;
    const need = (field: 'obsah' | 'otazka' | 'odhaleni' | 'odpoved' | 'vysvetleni' | 'zadani' | 'vzor' | 'nadpis' | 'reseni') => requireText(b[field], field, label, issue);
    const count = (field: string, n: number | undefined, min: number, max: number) => {
      if (n === undefined) issue(`${label} vyžaduje pole „${field}“`, field);
      else if (n < min || n > max) issue(`pole „${field}“ musí mít ${min}–${max} položek (má ${n})`, field);
    };
    switch (b.typ) {
      case 'text':
      case 'pomucka':
      case 'hacek':
        need('obsah');
        break;
      case 'odhadni':
        need('otazka');
        need('odhaleni');
        if (b.moznosti !== undefined) {
          const opts = b.moznosti.map((o) => o.trim());
          count('moznosti', opts.length, 2, 6);
          if (opts.some((o) => !o)) issue('položky v „moznosti“ nesmí být prázdné', 'moznosti');
        }
        break;
      case 'proc':
        need('otazka');
        need('odpoved');
        break;
      case 'kontrola':
        need('otazka');
        need('vysvetleni');
        if (b.druh === undefined) issue('blok „kontrola“ vyžaduje pole „druh“ (mcq, truefalse nebo open)', 'druh');
        else if (b.druh === 'mcq') checkChoices(b.moznosti, b.spravna, 'blok „kontrola“ druhu „mcq“', 'druhu „mcq“', issue);
        else if (b.druh === 'truefalse') checkBool(b.spravna, 'blok „kontrola“ druhu „truefalse“', 'druhu „truefalse“', issue);
        else if (b.druh === 'open') requireText(b.odpoved, 'odpoved', 'blok „kontrola“ druhu „open“', issue);
        else issue(`neznámý druh ${JSON.stringify(b.druh)} – povolené jsou mcq, truefalse, open`, 'druh');
        break;
      case 'vlastnimi-slovy':
        need('zadani');
        need('vzor');
        break;
      case 'kroky':
        count('kroky', b.kroky?.length, LESSON_LIMITS.steps[0], LESSON_LIMITS.steps[1]);
        break;
      case 'rozbal':
        need('nadpis');
        need('obsah');
        break;
      case 'shrnuti':
        count('body', b.body?.length, 1, LESSON_LIMITS.points);
        break;
      case 'pojmy':
        count('pojmy', b.pojmy?.length, 1, LESSON_LIMITS.terms);
        break;
      case 'ukol':
        need('zadani');
        need('reseni');
        if (b.napoveda !== undefined && !b.napoveda.trim()) issue('pole „napoveda“ nesmí být prázdné (nebo ho vynech)', 'napoveda');
        break;
      default:
        issue(`neznámý typ bloku ${JSON.stringify(b.typ)} – povolené jsou ${BLOCK_TYPES.join(', ')}`, 'typ');
    }
  });

const pageSchema = z
  .object({
    id: idSchema.optional(),
    nadpis: z.string().optional(),
    bloky: z.array(blockSchema).min(1),
  })
  .superRefine((p, ctx) => {
    if (p.bloky.length > LESSON_LIMITS.blocksPerPage) {
      ctx.addIssue({ code: 'custom', message: `stránka má ${p.bloky.length} bloků – nejvýš ${LESSON_LIMITS.blocksPerPage}, rozděl ji na víc stránek`, path: ['bloky'] });
    }
  });

/** Celé číslo v rozsahu – vlastní hláška místo obecné chyby zod. */
function intInRange(value: unknown, field: string, min: number, max: number, ctx: z.RefinementCtx) {
  if (value === undefined) return;
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    ctx.addIssue({ code: 'custom', message: `pole „${field}“ musí být celé číslo ${min}–${max} (je ${JSON.stringify(value)})`, path: [field] });
  }
}

const lessonSchema = z
  .object({
    id: idSchema,
    nazev: text,
    cil: z.array(text).min(1),
    predpoklady: z.array(idSchema).optional(),
    navaznosti: z.array(idSchema).optional(),
    proc: z.string().optional(),
    minuty: z.unknown().optional(),
    obtiznost: z.unknown().optional(),
    styl: z.enum(LEARNING_STYLES).optional(),
    zdroj: sourceSchema.optional(),
    stranky: z.array(pageSchema).min(1),
  })
  .superRefine((l, ctx) => {
    const issue = (message: string, path: PropertyKey[]) => ctx.addIssue({ code: 'custom', message, path });
    if (l.cil.length > LESSON_LIMITS.goals) issue(`pole „cil“ může mít nejvýš ${LESSON_LIMITS.goals} položek (má ${l.cil.length})`, ['cil']);
    intInRange(l.minuty, 'minuty', 3, 60, ctx);
    intInRange(l.obtiznost, 'obtiznost', 1, 3, ctx);
    if (l.stranky.length > LESSON_LIMITS.pagesPerLesson) {
      issue(`lekce má ${l.stranky.length} stránek – nejvýš ${LESSON_LIMITS.pagesPerLesson}, rozděl ji na víc lekcí`, ['stranky']);
    }
    if (l.predpoklady?.includes(l.id)) issue(`lekce nemůže být svým vlastním předpokladem`, ['predpoklady']);
    // Id stránek a bloků jsou unikátní v lekci.
    const pageIds = new Set<string>();
    const blockIds = new Set<string>();
    l.stranky.forEach((p, i) => {
      if (p.id) {
        if (pageIds.has(p.id)) issue(`id stránky „${p.id}“ je v lekci dvakrát`, ['stranky', i, 'id']);
        pageIds.add(p.id);
      }
      p.bloky.forEach((b, j) => {
        if (!b.id) return;
        if (blockIds.has(b.id)) issue(`id bloku „${b.id}“ je v lekci dvakrát`, ['stranky', i, 'bloky', j, 'id']);
        blockIds.add(b.id);
      });
    });
    // Odkazy pojmů na stránky lekce.
    l.stranky.forEach((p, i) =>
      p.bloky.forEach((b, j) =>
        (b.pojmy ?? []).forEach((t, k) => {
          if (t.stranka && !pageIds.has(t.stranka)) {
            issue(`stránka „${t.stranka}“ v lekci není (pojem „${t.pojem}“)`, ['stranky', i, 'bloky', j, 'pojmy', k, 'stranka']);
          }
        }),
      ),
    );
  });

const topicSchema = z
  .object({
    nazev: text,
    obrazky: z.array(imageSchema).optional(),
    poznamky: z.array(noteSchema).optional(),
    karty: z.array(cardSchema).optional(),
    lekce: z.array(lessonSchema).optional(),
  })
  .superRefine((topic, ctx) => {
    const seen = new Set<string>();
    (topic.obrazky ?? []).forEach((img, i) => {
      if (seen.has(img.soubor)) ctx.addIssue({ code: 'custom', message: `soubor ${img.soubor} je v galerii okruhu dvakrát`, path: ['obrazky', i, 'soubor'] });
      seen.add(img.soubor);
    });
  });

/* ---------- Verze 4: kurz ---------- */

export const COURSE_LIMITS = { goals: 10, sources: 30 } as const;

const courseSourceSchema = z
  .object({
    nazev: text,
    url: z.string(),
    popis: z.string().optional(),
  })
  .superRefine((src, ctx) => {
    if (!isHttpsUrl(src.url)) {
      ctx.addIssue({ code: 'custom', message: `„url“ ${JSON.stringify(src.url)} musí být celá adresa začínající https://`, path: ['url'] });
    }
  });

const courseSchema = z
  .object({
    varianta: text,
    popis: text,
    cil: z.array(text).min(1),
    zdroje: z.array(courseSourceSchema).min(1),
  })
  .superRefine((c, ctx) => {
    if (c.cil.length > COURSE_LIMITS.goals) ctx.addIssue({ code: 'custom', message: `pole „cil“ může mít nejvýš ${COURSE_LIMITS.goals} položek (má ${c.cil.length})`, path: ['cil'] });
    if (c.zdroje.length > COURSE_LIMITS.sources) ctx.addIssue({ code: 'custom', message: `pole „zdroje“ může mít nejvýš ${COURSE_LIMITS.sources} položek (má ${c.zdroje.length})`, path: ['zdroje'] });
  });

/* ---------- Verze 5: myšlenková mapa ---------- */

export const MAP_LIMITS = { nodes: 300, edges: 800 } as const;

const mapNodeSchema = z.object({
  id: z.string().regex(ID_PATTERN),
  nazev: text,
  popis: z.string().optional(),
  skupina: z.string().optional(),
  odkaz: z.string().optional(),
});

const mapEdgeSchema = z.object({
  z: text,
  do: text,
  typ: z.enum(FILE_EDGE_TYPE_NAMES as [string, ...string[]]),
  popis: z.string().optional(),
});

const mapSchema = z
  .object({ uzly: z.array(mapNodeSchema), vazby: z.array(mapEdgeSchema) })
  .superRefine((map, ctx) => {
    if (map.uzly.length > MAP_LIMITS.nodes) ctx.addIssue({ code: 'custom', message: `mapa může mít nejvýš ${MAP_LIMITS.nodes} uzlů (má ${map.uzly.length})`, path: ['uzly'] });
    if (map.vazby.length > MAP_LIMITS.edges) ctx.addIssue({ code: 'custom', message: `mapa může mít nejvýš ${MAP_LIMITS.edges} vazeb (má ${map.vazby.length})`, path: ['vazby'] });
    const ids = new Set<string>();
    map.uzly.forEach((n, i) => {
      if (ids.has(n.id)) ctx.addIssue({ code: 'custom', message: `id ${JSON.stringify(n.id)} je v mapě dvakrát`, path: ['uzly', i, 'id'] });
      ids.add(n.id);
      if (n.odkaz !== undefined && !/^(lekce|poznamka|pojem):/.test(n.odkaz.trim())) {
        ctx.addIssue({ code: 'custom', message: `„odkaz“ ${JSON.stringify(n.odkaz)} musí být odkaz z osnovy (lekce:…, poznamka:… nebo pojem:…)`, path: ['uzly', i, 'odkaz'] });
      }
    });
    map.vazby.forEach((e, i) => {
      for (const end of ['z', 'do'] as const) {
        const value = e[end].trim();
        if (value && !ids.has(value) && !isMapRef(value)) {
          ctx.addIssue({ code: 'custom', message: `„${end}“ ${JSON.stringify(e[end])} není uzel z „uzly“ ani odkaz z osnovy (predmet, okruh:…, lekce:…, poznamka:…, pojem:…)`, path: ['vazby', i, end] });
        }
      }
      if (e.z.trim() === e.do.trim()) ctx.addIssue({ code: 'custom', message: 'vazba nesmí vést z uzlu do sebe sama', path: ['vazby', i, 'do'] });
    });
  });

export const importFileSchema = z
  .object({
    verze: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    predmet: text,
    styl: z.enum(LEARNING_STYLES).optional(),
    stylZduvodneni: z.string().optional(),
    kurz: courseSchema.optional(),
    okruhy: z.array(topicSchema).optional(),
    mapa: mapSchema.optional(),
  })
  .superRefine((file, ctx) => {
    const okruhy = file.okruhy ?? [];
    // Okruhy jsou povinné; ve verzi 5 stačí jen mapa.
    if (okruhy.length === 0 && !(file.verze === 5 && file.mapa)) {
      ctx.addIssue(
        file.okruhy === undefined
          ? { code: 'custom', message: 'chybí povinné pole „okruhy“', path: [] }
          : { code: 'custom', message: 'pole „okruhy“ musí obsahovat aspoň 1 položku', path: ['okruhy'] },
      );
    }
    const lessonCount = okruhy.reduce((n, t) => n + (t.lekce?.length ?? 0), 0);
    if (lessonCount > LESSON_LIMITS.lessonsPerFile) {
      ctx.addIssue({ code: 'custom', message: `soubor má ${lessonCount} lekcí – nejvýš ${LESSON_LIMITS.lessonsPerFile}, rozděl ho na víc balíčků`, path: [] });
    }
    if (file.verze === 5) return;
    const onlyIn = (version: number) => (path: PropertyKey[], field: string) =>
      ctx.addIssue({ code: 'custom', message: `pole „${field}“ je jen ve formátu verze ${version} – nastav "verze": ${version}`, path });
    if (file.mapa !== undefined) onlyIn(5)(['mapa'], 'mapa');
    if (file.verze === 4) return;
    // Kurz a blok „ukol“ jsou jen ve verzi 4.
    if (file.kurz !== undefined) onlyIn(4)(['kurz'], 'kurz');
    (file.okruhy ?? []).forEach((t, i) =>
      (t.lekce ?? []).forEach((l, j) =>
        l.stranky.forEach((p, k) =>
          p.bloky.forEach((b, m) => {
            if (b.typ === 'ukol') {
              ctx.addIssue({ code: 'custom', message: 'blok „ukol“ je jen ve formátu verze 4 – nastav "verze": 4', path: ['okruhy', i, 'lekce', j, 'stranky', k, 'bloky', m, 'typ'] });
            }
          }),
        ),
      ),
    );
    if (file.verze === 3) return;
    // Styl, lekce a vazby karet na lekci jsou jen ve verzi 3.
    const v3 = onlyIn(3);
    for (const f of ['styl', 'stylZduvodneni'] as const) if (file[f] !== undefined) v3([f], f);
    (file.okruhy ?? []).forEach((t, i) => {
      if (t.lekce !== undefined) v3(['okruhy', i, 'lekce'], 'lekce');
      (t.karty ?? []).forEach((c, j) => {
        for (const f of ['lekce', 'stranka'] as const) if (c[f] !== undefined) v3(['okruhy', i, 'karty', j, f], f);
        if (c.typ === 'doplnovacka') {
          ctx.addIssue({ code: 'custom', message: 'typ „doplnovacka“ je jen ve formátu verze 3 – nastav "verze": 3', path: ['okruhy', i, 'karty', j, 'typ'] });
        }
      });
    });
    if (file.verze !== 1) return;
    // Obrázky a zdroje jsou od verze 2.
    const v2 = onlyIn(2);
    (file.okruhy ?? []).forEach((t, i) => {
      if (t.obrazky !== undefined) v2(['okruhy', i, 'obrazky'], 'obrazky');
      (t.poznamky ?? []).forEach((n, j) => {
        if (n.zdroj !== undefined) v2(['okruhy', i, 'poznamky', j, 'zdroj'], 'zdroj');
      });
      (t.karty ?? []).forEach((c, j) => {
        for (const f of ['zdroj', 'obrazek', 'obrazekPopis'] as const) if (c[f] !== undefined) v2(['okruhy', i, 'karty', j, f], f);
      });
    });
  });

/** Schéma jen pro pole karet (hromadné přidání JSON do okruhu). */
export const cardListSchema = z.object({ karty: z.array(cardSchema) });

type ParsedCard = z.infer<typeof cardSchema>;

/** Převede zvalidovanou kartu na přesný typ importu (po superRefine víme, že pole jsou správně). */
export function toImportCard(c: ParsedCard): ImportCard {
  const otazka = c.otazka ?? '';
  const base = {
    ...(c.id !== undefined && { id: c.id }),
    ...(c.vysvetleni !== undefined && { vysvetleni: c.vysvetleni }),
    ...(c.stitky !== undefined && { stitky: c.stitky }),
    ...(c.zdroj !== undefined && { zdroj: c.zdroj }),
    ...(c.obrazek !== undefined && { obrazek: c.obrazek }),
    ...(c.obrazekPopis !== undefined && { obrazekPopis: c.obrazekPopis }),
    ...(c.lekce !== undefined && { lekce: c.lekce }),
    ...(c.stranka !== undefined && { stranka: c.stranka }),
  };
  switch (c.typ) {
    case 'flashcard':
      return { ...base, typ: 'flashcard', otazka, odpoved: c.odpoved ?? '' };
    case 'open':
      return { ...base, typ: 'open', otazka, odpoved: c.odpoved ?? '' };
    case 'mcq':
      return { ...base, typ: 'mcq', otazka, moznosti: c.moznosti ?? [], spravna: typeof c.spravna === 'number' ? c.spravna : 0 };
    case 'truefalse':
      return { ...base, typ: 'truefalse', otazka, spravna: c.spravna === true };
    case 'doplnovacka':
      return { ...base, typ: 'doplnovacka', text: c.text ?? '' };
  }
}


type ParsedBlock = z.infer<typeof blockSchema>;
type ParsedLesson = z.infer<typeof lessonSchema>;

/** Převede zvalidovaný blok na přesný typ importu. */
export function toImportBlock(b: ParsedBlock): ImportBlock {
  const id = b.id !== undefined ? { id: b.id } : {};
  const s = (v: string | undefined) => v ?? '';
  switch (b.typ) {
    case 'odhadni':
      return { typ: 'odhadni', ...id, otazka: s(b.otazka), odhaleni: s(b.odhaleni), ...(b.moznosti !== undefined && { moznosti: b.moznosti }) };
    case 'proc':
      return { typ: 'proc', ...id, otazka: s(b.otazka), odpoved: s(b.odpoved) };
    case 'kontrola': {
      const common = { typ: 'kontrola' as const, ...id, otazka: s(b.otazka), vysvetleni: s(b.vysvetleni), ...(b.povinna !== undefined && { povinna: b.povinna }) };
      if (b.druh === 'mcq') return { ...common, druh: 'mcq', moznosti: b.moznosti ?? [], spravna: typeof b.spravna === 'number' ? b.spravna : 0 };
      if (b.druh === 'truefalse') return { ...common, druh: 'truefalse', spravna: b.spravna === true };
      return { ...common, druh: 'open', odpoved: s(b.odpoved) };
    }
    case 'vlastnimi-slovy':
      return { typ: 'vlastnimi-slovy', ...id, zadani: s(b.zadani), vzor: s(b.vzor) };
    case 'kroky':
      return {
        typ: 'kroky',
        ...id,
        ...(b.nadpis !== undefined && { nadpis: b.nadpis }),
        ...(b.zadani !== undefined && { zadani: b.zadani }),
        kroky: (b.kroky ?? []).map((k) => ({ obsah: k.obsah, proc: k.proc })),
      };
    case 'rozbal':
      return { typ: 'rozbal', ...id, nadpis: s(b.nadpis), obsah: s(b.obsah) };
    case 'pomucka':
      return { typ: 'pomucka', ...id, obsah: s(b.obsah) };
    case 'hacek':
      return { typ: 'hacek', ...id, obsah: s(b.obsah) };
    case 'shrnuti':
      return { typ: 'shrnuti', ...id, body: b.body ?? [] };
    case 'pojmy':
      return { typ: 'pojmy', ...id, pojmy: (b.pojmy ?? []).map((t) => ({ pojem: t.pojem, vyznam: t.vyznam, ...(t.stranka !== undefined && { stranka: t.stranka }) })) };
    case 'ukol':
      return { typ: 'ukol', ...id, zadani: s(b.zadani), ...(b.napoveda !== undefined && { napoveda: b.napoveda }), reseni: s(b.reseni) };
    default:
      return { typ: 'text', ...id, obsah: s(b.obsah) };
  }
}

function toImportLesson(l: ParsedLesson): ImportLesson {
  return {
    id: l.id,
    nazev: l.nazev,
    cil: l.cil,
    ...(l.predpoklady !== undefined && { predpoklady: l.predpoklady }),
    ...(l.navaznosti !== undefined && { navaznosti: l.navaznosti }),
    ...(l.proc !== undefined && { proc: l.proc }),
    ...(typeof l.minuty === 'number' && { minuty: l.minuty }),
    ...((l.obtiznost === 1 || l.obtiznost === 2 || l.obtiznost === 3) && { obtiznost: l.obtiznost }),
    ...(l.styl !== undefined && { styl: l.styl }),
    ...(l.zdroj !== undefined && { zdroj: l.zdroj }),
    stranky: l.stranky.map(
      (p): ImportPage => ({ ...(p.id !== undefined && { id: p.id }), ...(p.nadpis !== undefined && { nadpis: p.nadpis }), bloky: p.bloky.map(toImportBlock) }),
    ),
  };
}

function toImportCourse(c: z.infer<typeof courseSchema>): ImportCourse {
  return {
    varianta: c.varianta,
    popis: c.popis,
    cil: c.cil,
    zdroje: c.zdroje.map((src) => ({ nazev: src.nazev, url: src.url.trim(), ...(src.popis !== undefined && { popis: src.popis }) })),
  };
}

function toImportMap(m: z.infer<typeof mapSchema>): ImportMap {
  return {
    uzly: m.uzly.map((n) => ({
      id: n.id,
      nazev: n.nazev.trim(),
      ...(n.popis?.trim() && { popis: n.popis.trim() }),
      ...(n.skupina?.trim() && { skupina: n.skupina.trim() }),
      ...(n.odkaz?.trim() && { odkaz: n.odkaz.trim() }),
    })),
    vazby: m.vazby.map((e) => ({ z: e.z.trim(), do: e.do.trim(), typ: e.typ as ImportMap['vazby'][number]['typ'], ...(e.popis?.trim() && { popis: e.popis.trim() }) })),
  };
}

export function toImportFile(f: z.infer<typeof importFileSchema>): ImportFile {
  return {
    verze: f.verze,
    predmet: f.predmet,
    ...(f.styl !== undefined && { styl: f.styl }),
    ...(f.stylZduvodneni !== undefined && { stylZduvodneni: f.stylZduvodneni }),
    ...(f.kurz !== undefined && { kurz: toImportCourse(f.kurz) }),
    ...(f.mapa !== undefined && { mapa: toImportMap(f.mapa) }),
    okruhy: (f.okruhy ?? []).map(
      (t): ImportTopic => ({
        nazev: t.nazev,
        ...(t.obrazky !== undefined && {
          obrazky: t.obrazky.map((img): ImportImage => ({ soubor: img.soubor, popis: img.popis, ...(img.zdroj !== undefined && { zdroj: img.zdroj }) })),
        }),
        poznamky: (t.poznamky ?? []).map(
          (n): ImportNote => ({ ...(n.id !== undefined && { id: n.id }), nadpis: n.nadpis, obsah: n.obsah, ...(n.zdroj !== undefined && { zdroj: n.zdroj }) }),
        ),
        karty: (t.karty ?? []).map(toImportCard),
        ...(t.lekce !== undefined && { lekce: t.lekce.map(toImportLesson) }),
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

const LOCATION_WORDS: Record<string, (n: number) => string> = {
  okruhy: (n) => `Okruh ${n}`,
  lekce: (n) => `lekce ${n}`,
  karty: (n) => `karta ${n}`,
  poznamky: (n) => `poznámka ${n}`,
  obrazky: (n) => `obrázek ${n} v galerii`,
  stranky: (n) => `stránka ${n}`,
  bloky: (n) => `blok ${n}`,
  kroky: (n) => `krok ${n}`,
  pojmy: (n) => `pojem ${n}`,
  zdroje: (n) => `zdroj ${n}`,
  uzly: (n) => `mapa, uzel ${n}`,
  vazby: (n) => `mapa, vazba ${n}`,
};

/** Popis místa podle cesty: ['okruhy', 1, 'karty', 4] → „Okruh 2 („Buňka“), karta 5“. */
export function describeLocation(root: unknown, path: readonly PathKey[]): { location: string; field?: string } {
  const parts: string[] = [];
  let field: string | undefined;
  for (let i = 0; i < path.length; i++) {
    const key = path[i];
    const next = path[i + 1];
    if (typeof next === 'number' && typeof key === 'string' && key in LOCATION_WORDS) {
      if (key === 'okruhy' || key === 'lekce') {
        const name = getAt(root, [...path.slice(0, i + 2), 'nazev']);
        const word = key === 'okruhy' ? 'Okruh' : 'lekce';
        parts.push(typeof name === 'string' && name.trim() ? `${word} ${next + 1} („${name.trim()}“)` : `${word} ${next + 1}`);
      } else {
        parts.push(LOCATION_WORDS[key](next + 1));
      }
      i++;
    } else if (key === 'kurz' && i < path.length - 1) {
      parts.push('kurz');
    } else if (key === 'mapa' && i < path.length - 1 && !(typeof path[i + 1] === 'string' && typeof path[i + 2] === 'number')) {
      parts.push('mapa');
    } else if (key === 'mapa') {
      // „mapa, uzel 3“ doplní LOCATION_WORDS.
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
      if (field === 'verze') message = `pole „verze“ musí být číslo 1 až 5 (je ${JSON.stringify(issue.input)})`;
      else if (field === 'styl') message = `neznámý styl ${JSON.stringify(issue.input)} – povolené jsou porozumeni, pamet, mix`;
      else if (field === 'typ' && issue.path[0] === 'mapa') message = `neznámý typ vazby ${JSON.stringify(issue.input)} – povolené jsou ${FILE_EDGE_TYPE_NAMES.join(', ')}`;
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
      message =
        field === 'verze'
          ? `pole „verze“ musí být číslo 1 až 5 (je ${JSON.stringify(issue.input)})`
          : `pole ${f} má špatný typ hodnoty`;
      break;
    case 'custom':
      message = issue.message === 'EMPTY' ? `pole ${f} nesmí být prázdné` : issue.message;
      break;
    default:
      message = `pole ${f}: ${issue.message}`;
  }
  return { location, message };
}
