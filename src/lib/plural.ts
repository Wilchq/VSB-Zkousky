const rules = new Intl.PluralRules('cs');

/** Tvary podstatného jména pro češtinu: 1 karta / 2 karty / 5 karet / 1,5 karty. */
export interface PluralForms {
  one: string;
  few: string;
  many: string;
  /** Desetinná čísla („1,5 karty“). Výchozí = few. */
  fraction?: string;
}

const numberFormat = new Intl.NumberFormat('cs-CZ');

/** Vrátí jen správný tvar slova pro dané číslo. */
export function pluralWord(count: number, forms: PluralForms): string {
  switch (rules.select(count)) {
    case 'one':
      return forms.one;
    case 'few':
      return forms.few;
    case 'many':
      return forms.fraction ?? forms.few;
    default:
      return forms.many;
  }
}

/** Vrátí číslo i se slovem: plural(5, CARD) → „5 karet“. */
export function plural(count: number, forms: PluralForms): string {
  return `${numberFormat.format(count)} ${pluralWord(count, forms)}`;
}

export const WORDS = {
  card: { one: 'karta', few: 'karty', many: 'karet' },
  day: { one: 'den', few: 'dny', many: 'dní', fraction: 'dne' },
  question: { one: 'otázka', few: 'otázky', many: 'otázek' },
  topic: { one: 'okruh', few: 'okruhy', many: 'okruhů' },
  note: { one: 'poznámka', few: 'poznámky', many: 'poznámek' },
  subject: { one: 'předmět', few: 'předměty', many: 'předmětů' },
  answer: { one: 'odpověď', few: 'odpovědi', many: 'odpovědí' },
  minute: { one: 'minuta', few: 'minuty', many: 'minut' },
  record: { one: 'záznam', few: 'záznamy', many: 'záznamů' },
  file: { one: 'soubor', few: 'soubory', many: 'souborů' },
  image: { one: 'obrázek', few: 'obrázky', many: 'obrázků' },
  lesson: { one: 'lekce', few: 'lekce', many: 'lekcí' },
  page: { one: 'stránka', few: 'stránky', many: 'stránek' },
  block: { one: 'blok', few: 'bloky', many: 'bloků' },
  highlight: { one: 'zvýraznění', few: 'zvýraznění', many: 'zvýraznění' },
  section: { one: 'sekce', few: 'sekce', many: 'sekcí' },
  course: { one: 'kurz', few: 'kurzy', many: 'kurzů' },
  module: { one: 'modul', few: 'moduly', many: 'modulů' },
  source: { one: 'zdroj', few: 'zdroje', many: 'zdrojů' },
  node: { one: 'uzel', few: 'uzly', many: 'uzlů' },
  edge: { one: 'vazba', few: 'vazby', many: 'vazeb' },
} as const satisfies Record<string, PluralForms>;
