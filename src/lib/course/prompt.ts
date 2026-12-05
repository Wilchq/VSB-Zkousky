/**
 * Prompt „Nový kurz“ a „Doplnit modul“ pro Clauda v chatu (čisté funkce).
 * Šablona COURSE_PROMPT_TEMPLATE je text od uživatele – neměnit bez jeho přání.
 */

export const COURSE_PROMPT_TEMPLATE = `Chci se naučit: {{tema}}
Proč / k čemu: {{proc}}
Co už umím: {{umim}}
Kolik času tomu dám: {{cas}}
Zaměření: {{zamereni}}
Jazyk zdrojů: {{jazyk}} (kurz piš vždy česky)

Postav mi kurz do mé aplikace VŠB Zkoušky (sekce Kurzy). Postupuj ve dvou krocích.

KROK 1 – ZDROJE A VARIANTY (nic zatím nestav)
- Vyhledej na webu kvalitní zdroje: oficiální dokumentace, univerzitní kurzy a skripta,
  uznávané online kurzy a autory. Vyhýbej se SEO článkům a neověřeným blogům.
- Napiš krátce 4–8 nejlepších zdrojů (název – URL – jednou větou, co z něj vezmeš).
- Navrhni 2–3 varianty kurzu lišící se hloubkou a zaměřením. U každé: název, pro koho,
  co budu po kurzu umět (2–4 body), počet modulů a lekcí, odhad času, osnova modulů
  (jen názvy lekcí). Varianty přizpůsob tomu, co už umím a kolik mám času.
- Skonči otázkou, kterou variantu chci (můžu ji i upravit). Dál nepokračuj.

KROK 2 – STAVBA KURZU (až po mém výběru)
Hlavní pravidlo: vysvětluj logiku, ne fakta k zapamatování. Výklad v pořadí: proč to potřebuju
→ intuice / analogie → příklad → přesná definice. Pojem vysvětli dřív, než ho použiješ.
Piš vlastními slovy – ze zdrojů nic nekopíruj, jen z nich čerpej a uváděj je.

Rozsah, aby to nesežralo limit:
- Lekce po 10–20 minutách, každá 2–4 stránky. V jedné odpovědi nejvýš 5 lekcí.
  Když má kurz víc, postav první část, JSON uzavři platně a napiš „Napiš pokračuj
  pro modul X“. Každá další část je samostatný JSON se stejným "predmet" a "kurz",
  navazujícími id a jen novými lekcemi.
- Na stránce střídej bloky: "text" (krátký výklad, kód v \`\`\`jazyk … \`\`\`), aspoň jeden blok
  na porozumění na stránku ("odhadni", "proc", "kontrola"), u postupů a odvození "kroky",
  u praxe "ukol" (zadání, volitelně nápověda, řešení), na konci lekce "shrnuti".
- 3–6 karet na lekci, převážně „proč / jak / co když“ a použití na nový příklad,
  memorovací jen u názvů, syntaxe a konstant (na ty "doplnovacka").
- Žádné obrázky, žádné skripty ani nástroje kromě vyhledávání.

Výstup: jen JSON v jednom bloku kódu, bez úvodu. Za ním jeden řádek: kolik lekcí a karet
a co zbývá.

FORMÁT (verze 4 = lekce verze 3 + objekt "kurz"):
{
  "verze": 4,
  "predmet": "<krátký název kurzu – v dalších částech přesně stejně>",
  "styl": "porozumeni" | "mix" | "pamet",
  "kurz": {
    "varianta": "<název zvolené varianty>",
    "popis": "<2–3 věty, o čem kurz je>",
    "cil": ["co budu umět", "…"],
    "zdroje": [{ "nazev": "…", "url": "https://…", "popis": "…" }]
  },
  "okruhy": [{
    "nazev": "<modul, např. 1 – Co je strojové učení>",
    "lekce": [{
      "id": "zkratka-m1-l1", "nazev": "…", "cil": ["…"], "predpoklady": [], "minuty": 15,
      "zdroj": "Název – https://…",
      "stranky": [{ "id": "…", "nadpis": "…", "bloky": [
        { "typ": "text", "obsah": "…" },
        { "typ": "odhadni", "id": "…", "otazka": "…", "odhaleni": "…" },
        { "typ": "proc", "id": "…", "otazka": "…", "odpoved": "…" },
        { "typ": "kontrola", "id": "…", "druh": "mcq", "otazka": "…", "moznosti": ["…","…","…","…"], "spravna": 2, "vysvetleni": "…" },
        { "typ": "kroky", "id": "…", "nadpis": "…", "kroky": [{ "obsah": "…", "proc": "…" }, { "obsah": "…", "proc": "…" }] },
        { "typ": "ukol", "id": "…", "zadani": "…", "napoveda": "…", "reseni": "…" },
        { "typ": "shrnuti", "body": ["…"] }
      ]}]
    }],
    "karty": [
      { "id": "zkratka-m1-1", "typ": "flashcard", "otazka": "…", "odpoved": "…", "vysvetleni": "…", "lekce": "zkratka-m1-l1", "stranka": "…" },
      { "id": "zkratka-m1-2", "typ": "doplnovacka", "text": "Model se trénuje metodou {{fit}}.", "lekce": "zkratka-m1-l1" }
    ]
  }]
}
Pravidla: id jen [a-z0-9-] a unikátní, "stranka" u karty musí v lekci existovat,
"predpoklady" netvoří kruh, mcq má 4 možnosti a střídej pozici správné ("spravna" od 0),
vzorce v $…$, v JSON každé zpětné lomítko zdvoj, nový řádek jako \\n.`;

export const COURSE_TIMES = ['1h', '3h', '5h', '10h', 'more'] as const;
export type CourseTime = (typeof COURSE_TIMES)[number];
export const COURSE_TIME_LABELS: Record<CourseTime, string> = { '1h': '~1 h', '3h': '~3 h', '5h': '~5 h', '10h': '~10 h', more: 'víc' };

export const COURSE_FOCUSES = ['theory', 'practice', 'both'] as const;
export type CourseFocus = (typeof COURSE_FOCUSES)[number];
export const COURSE_FOCUS_LABELS: Record<CourseFocus, string> = { theory: 'teorie a pochopení', practice: 'praxe', both: 'obojí' };

export const COURSE_LANGUAGES = ['cs', 'en', 'both'] as const;
export type CourseLanguage = (typeof COURSE_LANGUAGES)[number];
export const COURSE_LANGUAGE_LABELS: Record<CourseLanguage, string> = { cs: 'čeština', en: 'angličtina', both: 'obojí' };

/** Hodnoty formuláře „Nový kurz“. */
export interface CourseForm {
  topic: string;
  why: string;
  known: string;
  time: CourseTime;
  focus: CourseFocus;
  language: CourseLanguage;
}

export const EMPTY_COURSE_FORM: CourseForm = { topic: '', why: '', known: '', time: '3h', focus: 'both', language: 'both' };

/**
 * Text z formuláře do promptu: sjednocené konce řádků, bez řídicích znaků a mezer navíc,
 * ``` rozbité (jinak by v chatu uzavřelo blok kódu), další řádky odsazené, aby zůstaly u svého pole.
 */
export function escapePromptValue(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '')
    .split('\n')
    .map((line) => line.trim())
    .filter((line, i, all) => line || (i > 0 && i < all.length - 1 && all[i - 1] !== ''))
    .join('\n')
    .trim()
    .replace(/```/g, "'''")
    .replace(/\n/g, '\n  ');
}

/** Načte uložený koncept formuláře (neznámé hodnoty → výchozí). */
export function normalizeCourseForm(value: unknown): CourseForm {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const str = (x: unknown) => (typeof x === 'string' ? x : '');
  const pick = <T extends string>(x: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(x as T) ? (x as T) : fallback);
  return {
    topic: str(v.topic),
    why: str(v.why),
    known: str(v.known),
    time: pick(v.time, COURSE_TIMES, EMPTY_COURSE_FORM.time),
    focus: pick(v.focus, COURSE_FOCUSES, EMPTY_COURSE_FORM.focus),
    language: pick(v.language, COURSE_LANGUAGES, EMPTY_COURSE_FORM.language),
  };
}

/**
 * Vyplní šablonu kurzu. Nepovinná pole (proč, co už umím) bez textu se vynechají celým řádkem.
 * Nahrazuje se v jednom průchodu – {{…}} v textu od uživatele se znovu nenahradí.
 */
export function buildCoursePrompt(form: CourseForm): string {
  const values: Record<string, string> = {
    tema: escapePromptValue(form.topic),
    proc: escapePromptValue(form.why),
    umim: escapePromptValue(form.known),
    cas: COURSE_TIME_LABELS[form.time],
    zamereni: COURSE_FOCUS_LABELS[form.focus],
    jazyk: COURSE_LANGUAGE_LABELS[form.language],
  };
  const template = COURSE_PROMPT_TEMPLATE.split('\n')
    .filter((line) => !((line === 'Proč / k čemu: {{proc}}' && !values.proc) || (line === 'Co už umím: {{umim}}' && !values.umim)))
    .join('\n');
  return template.replace(/\{\{(tema|proc|umim|cas|zamereni|jazyk)\}\}/g, (_, key: string) => values[key]);
}

/** Lze z formuláře udělat prompt? (povinné je jen téma) */
export function courseFormReady(form: CourseForm): boolean {
  return form.topic.trim().length > 0;
}

/** Stav kurzu pro prompt „Doplnit modul“. */
export interface CourseOutline {
  name: string;
  variant: string;
  modules: { name: string; lessons: { id: string; title: string }[] }[];
  /** Id existujících karet – nové musí být jiné. */
  cardIds: string[];
}

/** Část šablony od pravidel výkladu po formát (stejná pravidla platí i pro doplněný modul). */
function buildRules(): string {
  const start = COURSE_PROMPT_TEMPLATE.indexOf('Hlavní pravidlo:');
  return COURSE_PROMPT_TEMPLATE.slice(start);
}

/** Prompt „Doplnit modul“: název a varianta kurzu, stávající moduly a lekce s id a pravidla formátu. */
export function buildModulePrompt(outline: CourseOutline, about: string): string {
  const name = escapePromptValue(outline.name);
  const modules = outline.modules.length
    ? outline.modules
        .map((m) => {
          const lessons = m.lessons.length ? m.lessons.map((l) => `\n  - ${escapePromptValue(l.title)} (id ${l.id})`).join('') : '\n  - (zatím bez lekcí)';
          return `- ${escapePromptValue(m.name)}${lessons}`;
        })
        .join('\n')
    : '- (zatím žádné moduly)';
  const cardIds = outline.cardIds.length ? `\nUž použitá id karet (nepoužívej je znovu): ${outline.cardIds.join(', ')}` : '';
  return `Doplň modul do mého kurzu „${name}“ (varianta „${escapePromptValue(outline.variant)}“) v aplikaci VŠB Zkoušky (sekce Kurzy).
O čem má modul být: ${escapePromptValue(about)}

Kurz už obsahuje tyto moduly a lekce:
${modules}${cardIds}

Postup:
- Vyhledej na webu kvalitní zdroje k novému modulu (oficiální dokumentace, univerzitní kurzy,
  uznávaní autoři) a krátce je vypiš (název – URL – jednou větou, co z nich vezmeš).
- Navrhni osnovu modulu (jen názvy lekcí) a rovnou ho postav – nevysvětluj znovu, co už v kurzu je,
  a na existující lekce odkazuj v "predpoklady" jejich id.
- Výsledek je samostatný JSON se "predmet": "${name}", objektem "kurz" (stejná varianta,
  do "zdroje" přidej nové zdroje), jen novým modulem v "okruhy" a novými, dosud nepoužitými id.

${buildRules()}`;
}

/** Osnova kurzu z uložených dat: moduly podle pořadí, lekce podle pořadí, id z importu (jinak interní). */
export function buildCourseOutline(
  subject: { name: string; course?: { variant: string } },
  topics: readonly { id: string; name: string; order: number }[],
  lessons: readonly { id: string; topicId: string; order: number; title: string; sourceKey?: string }[],
  cards: readonly { sourceKey?: string }[],
): CourseOutline {
  const modules = [...topics]
    .sort((a, b) => a.order - b.order)
    .map((t) => ({
      name: t.name,
      lessons: lessons
        .filter((l) => l.topicId === t.id)
        .sort((a, b) => a.order - b.order)
        .map((l) => ({ id: l.sourceKey ?? l.id, title: l.title })),
    }));
  // Doplňovačka má klíč „id#n“ (karta na mezeru) – v promptu stačí id z importu.
  const cardIds = [...new Set(cards.flatMap((c) => (c.sourceKey ? [c.sourceKey.replace(/#\d+$/, '')] : [])))].sort();
  return { name: subject.name, variant: subject.course?.variant ?? '', modules, cardIds };
}
