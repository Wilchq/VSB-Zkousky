import { describe, expect, it } from 'vitest';
import { parseImportText, validateImportValue } from './parse';
import { assignPageIds, importLessonToContent } from './convert';
import { collectPackageImageRefs } from './packageRefs';
import { lessonL1, lessonL2, v3File } from './v3.fixture';

type Json = Record<string, unknown>;
const parse = (value: unknown, allowImages = false) => validateImportValue(value, { allowImages });
const withLessons = (lekce: unknown[], karty: unknown[] = []) => ({ ...v3File(), okruhy: [{ nazev: 'Buňka', lekce, karty }] });

describe('formát verze 3 – platný soubor', () => {
  it('přijme lekce se všemi typy bloků, styl a vazby karet', () => {
    const r = parse(v3File());
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    const file = r.data!;
    expect(file.styl).toBe('porozumeni');
    expect(file.stylZduvodneni).toBe('Procesy na sebe logicky navazují.');
    expect(file.okruhy[0].lekce).toHaveLength(2);
    expect(file.okruhy[0].lekce?.[0].stranky[1].bloky.map((b) => b.typ)).toEqual(['kontrola', 'kontrola', 'kontrola', 'vlastnimi-slovy', 'kroky', 'rozbal']);
    expect(file.okruhy[0].karty?.[0]).toMatchObject({ lekce: 'bio-l1', stranka: 'energie' });
  });

  it('verze 1 a 2 se dál přijímají beze změny', () => {
    expect(parse({ verze: 1, predmet: 'B', okruhy: [{ nazev: 'O', karty: [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A' }] }] }).errors).toEqual([]);
    expect(parse({ verze: 2, predmet: 'B', okruhy: [{ nazev: 'O', karty: [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A', zdroj: 'X' }] }] }).errors).toEqual([]);
  });
});

describe('formát verze 3 – chyby s místem', () => {
  it('pole verze 3 ve verzi 2', () => {
    const f = { ...v3File(), verze: 2 };
    const r = parse(f);
    expect(r.errors).toContain('Pole „styl“ je jen ve formátu verze 3 – nastav "verze": 3.');
    expect(r.errors).toContain('Okruh 1 („Buňka“): pole „lekce“ je jen ve formátu verze 3 – nastav "verze": 3.');
    expect(r.errors).toContain('Okruh 1 („Buňka“), karta 1: pole „stranka“ je jen ve formátu verze 3 – nastav "verze": 3.');
  });

  it('neznámý typ bloku a chybějící pole bloku', () => {
    const l = lessonL1();
    (l.stranky[0].bloky as Json[]).push({ typ: 'video', obsah: 'x' }, { typ: 'proc', otazka: 'Proč?' });
    const r = parse(withLessons([l]));
    expect(r.errors).toContain(
      'Okruh 1 („Buňka“), lekce 1 („Proč buňka potřebuje energii“), stránka 1, blok 6: neznámý typ bloku "video" – povolené jsou text, odhadni, proc, kontrola, vlastnimi-slovy, kroky, rozbal, pomucka, hacek, shrnuti, pojmy, ukol.',
    );
    expect(r.errors).toContain('Okruh 1 („Buňka“), lekce 1 („Proč buňka potřebuje energii“), stránka 1, blok 7: blok „proc“ vyžaduje pole „odpoved“.');
  });

  it('kontrola: pravidla jako u karet', () => {
    const l = lessonL2();
    l.stranky[0].bloky = [
      { typ: 'kontrola', druh: 'mcq', otazka: 'Q', moznosti: ['A', 'A'], spravna: 2, vysvetleni: 'E' },
      { typ: 'kontrola', druh: 'truefalse', otazka: 'Q', spravna: 'ano', vysvetleni: 'E' },
      { typ: 'kontrola', druh: 'jiny', otazka: 'Q', vysvetleni: 'E' },
      { typ: 'kontrola', druh: 'open', otazka: 'Q' },
    ] as never;
    const r = parse(withLessons([l]));
    const at = (n: number) => `Okruh 1 („Buňka“), lekce 1 („Dýchání“), stránka 1, blok ${n}: `;
    expect(r.errors).toEqual(
      expect.arrayContaining([
        `${at(1)}položky v „moznosti“ se nesmí opakovat.`,
        `${at(1)}„spravna“ je 2, ale možností je jen 2 (počítá se od 0).`,
        `${at(2)}„spravna“ u druhu „truefalse“ musí být true nebo false (je "ano").`,
        `${at(3)}neznámý druh "jiny" – povolené jsou mcq, truefalse, open.`,
        `${at(4)}blok „kontrola“ vyžaduje pole „vysvetleni“.`,
        `${at(4)}blok „kontrola“ druhu „open“ vyžaduje pole „odpoved“.`,
      ]),
    );
  });

  it('povinná pole lekce, limity a rozsahy', () => {
    const r = parse(withLessons([{ nazev: 'X', cil: [], minuty: 2, obtiznost: 4, stranky: [{ bloky: [] }] }]));
    const at = 'Okruh 1 („Buňka“), lekce 1 („X“)';
    expect(r.errors).toEqual(
      expect.arrayContaining([
        `${at}: chybí povinné pole „id“.`,
        `${at}: pole „cil“ musí obsahovat aspoň 1 položku.`,
        `${at}, stránka 1: pole „bloky“ musí obsahovat aspoň 1 položku.`,
      ]),
    );
    const range = parse(withLessons([{ ...lessonL2(), cil: Array(7).fill('c'), minuty: 2, obtiznost: 4 }]));
    const at2 = 'Okruh 1 („Buňka“), lekce 1 („Dýchání“)';
    expect(range.errors).toEqual([
      `${at2}: pole „cil“ může mít nejvýš 6 položek (má 7).`,
      `${at2}: pole „minuty“ musí být celé číslo 3–60 (je 2).`,
      `${at2}: pole „obtiznost“ musí být celé číslo 1–3 (je 4).`,
    ]);
  });

  it('příliš mnoho stránek a bloků', () => {
    const page = { bloky: Array.from({ length: 21 }, () => ({ typ: 'text', obsah: 'x' })) };
    const r = parse(withLessons([{ ...lessonL2(), stranky: Array.from({ length: 31 }, () => ({ bloky: [{ typ: 'text', obsah: 'x' }] })) }, { ...lessonL1(), stranky: [page] }]));
    expect(r.errors).toContain('Okruh 1 („Buňka“), lekce 1 („Dýchání“): lekce má 31 stránek – nejvýš 30, rozděl ji na víc lekcí.');
    expect(r.errors).toContain('Okruh 1 („Buňka“), lekce 2 („Proč buňka potřebuje energii“), stránka 1: stránka má 21 bloků – nejvýš 20, rozděl ji na víc stránek.');
  });

  it('víc než 100 lekcí v souboru', () => {
    const many = Array.from({ length: 101 }, (_, i) => ({ ...lessonL2(), id: `l-${i}`, predpoklady: [] }));
    expect(parse(withLessons(many)).errors).toContain('Soubor má 101 lekcí – nejvýš 100, rozděl ho na víc balíčků.');
  });

  it('unikátní id stránek a bloků v lekci, id lekcí v souboru', () => {
    const l = lessonL1();
    l.stranky[2].id = 'energie';
    (l.stranky[1].bloky[0] as Json).id = 'odhad';
    const r = parse(withLessons([l, { ...lessonL2(), id: 'bio-l1', predpoklady: [] }]));
    expect(r.errors).toContain('Okruh 1 („Buňka“), lekce 1 („Proč buňka potřebuje energii“), stránka 3: id stránky „energie“ je v lekci dvakrát.');
    expect(r.errors).toContain('Okruh 1 („Buňka“), lekce 1 („Proč buňka potřebuje energii“), stránka 2, blok 1: id bloku „odhad“ je v lekci dvakrát.');
    const dup = parse(withLessons([lessonL1(), { ...lessonL2(), id: 'bio-l1', predpoklady: [] }]));
    expect(dup.errors).toContain('Okruh 1 („Buňka“), lekce 2 („Dýchání“): id „bio-l1“ už je použité (Okruh 1 („Buňka“), lekce 1 („Proč buňka potřebuje energii“)).');
  });

  it('stránka pojmu a karty musí v lekci existovat; stranka bez lekce', () => {
    const l = lessonL1();
    (l.stranky[2].bloky[1] as { pojmy: Json[] }).pojmy[0].stranka = 'nikde';
    const r = parse(
      withLessons(
        [l],
        [
          { typ: 'flashcard', otazka: 'Q', odpoved: 'A', lekce: 'bio-l1', stranka: 'zadna' },
          { typ: 'flashcard', otazka: 'Q2', odpoved: 'A', stranka: 'energie' },
        ],
      ),
    );
    expect(r.errors).toContain('Okruh 1 („Buňka“), lekce 1 („Proč buňka potřebuje energii“), stránka 3, blok 2, pojem 1: stránka „nikde“ v lekci není (pojem „ATP“).');
    expect(r.errors).toContain('Okruh 1 („Buňka“), karta 2: pole „stranka“ jde použít jen spolu s „lekce“.');
    const r2 = parse(withLessons([lessonL1()], [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A', lekce: 'bio-l1', stranka: 'zadna' }]));
    expect(r2.errors).toEqual(['Okruh 1 („Buňka“), karta 1: stránka "zadna" v lekci "bio-l1" není.']);
  });

  it('kruh v předpokladech a lekce jako vlastní předpoklad', () => {
    const r = parse(withLessons([{ ...lessonL1(), predpoklady: ['bio-l2'] }, lessonL2()]));
    expect(r.errors).toEqual(['Předpoklady tvoří kruh: bio-l1 → bio-l2 → bio-l1.']);
    const self = parse(withLessons([{ ...lessonL2(), predpoklady: ['bio-l2'] }]));
    expect(self.errors).toContain('Okruh 1 („Buňka“), lekce 1 („Dýchání“): lekce nemůže být svým vlastním předpokladem.');
  });

  it('neznámý styl', () => {
    expect(parse({ ...v3File(), styl: 'biflovani' }).errors).toContain('Neznámý styl "biflovani" – povolené jsou porozumeni, pamet, mix.');
  });
});

describe('formát verze 3 – varování', () => {
  it('odkazy mimo balíček, pořadí a neznámá pole', () => {
    const r = parse(
      withLessons(
        [
          { ...lessonL2(), predpoklady: ['bio-l1', 'bio-zaklady'], navaznosti: ['jinde'] },
          { ...lessonL1(), navaznosti: [], extra: 1 },
        ],
        [{ typ: 'flashcard', otazka: 'Q', odpoved: 'A', lekce: 'bio-mimo' }],
      ),
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual(
      expect.arrayContaining([
        'Okruh 1 („Buňka“), lekce 1 („Dýchání“): předpoklad "bio-zaklady" v balíčku není – pokud lekce v aplikaci je, vazba se zachová, jinak se vynechá.',
        'Okruh 1 („Buňka“), lekce 1 („Dýchání“): návaznost "jinde" v balíčku není – pokud lekce v aplikaci je, vazba se zachová, jinak se vynechá.',
        'Okruh 1 („Buňka“), lekce 1 („Dýchání“): lekce "bio-l2" je v cestě před svým předpokladem "bio-l1".',
        'Okruh 1 („Buňka“), karta 1: lekce "bio-mimo" v balíčku není – pokud lekce v aplikaci je, vazba se zachová, jinak se vynechá.',
        'Okruh 1 („Buňka“), lekce 2 („Proč buňka potřebuje energii“): neznámé pole „extra“ bude ignorováno.',
      ]),
    );
  });

  it('neznámé pole bloku', () => {
    const l = lessonL2();
    (l.stranky[0].bloky[0] as Json).otazka = 'navíc';
    const r = parseImportText(JSON.stringify(withLessons([lessonL1(), l])));
    expect(r.warnings).toContain('Okruh 1 („Buňka“), lekce 2 („Dýchání“), stránka 1, blok 1: neznámé pole „otazka“ bude ignorováno.');
  });
});

describe('převod lekce do modelu', () => {
  it('české typy → anglické, výchozí hodnoty, id stránek', () => {
    const file = parse(v3File()).data!;
    const c = importLessonToContent(file.okruhy[0].lekce![0]);
    expect(c).toMatchObject({ title: 'Proč buňka potřebuje energii', goals: ['vysvětlit, k čemu je ATP'], reason: 'Začínáme energií.', minutes: 10, difficulty: 1, source: 'Přednáška 2' });
    expect(c.pages.map((p) => p.id)).toEqual(['energie', 's2', 'shrnuti']);
    expect(c.pages[0].blocks.map((b) => b.type)).toEqual(['estimate', 'text', 'why', 'mnemonic', 'hook']);
    expect(c.pages[1].blocks).toEqual([
      { type: 'check', id: 'k1', kind: 'mcq', question: 'Sval?', options: ['Málo', 'Hodně'], correctIndex: 1, explanation: 'Víc práce.', required: true },
      { type: 'check', id: 'k2', kind: 'truefalse', question: 'Tuk má víc?', correctBool: false, explanation: 'Ne.', required: false },
      { type: 'check', id: 'k3', kind: 'open', question: 'Proč?', answer: 'Energie.', explanation: 'Logika.', required: false },
      { type: 'ownWords', id: 'v1', prompt: 'Vysvětli.', model: 'Vzor.' },
      { type: 'steps', id: 'kr', title: 'Plocha', intro: 'Váček 10 µm².', steps: [{ content: '$S_0 = 10$', why: 'Výchozí.' }, { content: '$S = 5 S_0$', why: 'Pětkrát.' }] },
      { type: 'expand', title: 'Původ', content: 'Endosymbióza.' },
    ]);
    expect(c.pages[2].blocks[1]).toEqual({ type: 'terms', terms: [{ term: 'ATP', meaning: 'nosič energie', pageId: 'energie' }, { term: 'kristy', meaning: 'záhyby' }] });
    const l2 = importLessonToContent(file.okruhy[0].lekce![1]);
    expect(l2.difficulty).toBe(2);
    expect(l2.minutes).toBeUndefined();
  });

  it('přepíše cesty obrázků ve všech textech bloků', () => {
    const l = lessonL2();
    l.stranky[0].bloky = [{ typ: 'proc', otazka: 'Q ![a](obrazky/a.svg)', odpoved: '![b](obrazky/b.svg)' }] as never;
    const file = parse(withLessons([l]), true).data!;
    const c = importLessonToContent(file.okruhy[0].lekce![0], { rewrite: (s) => s.replaceAll('obrazky/', 'obrazek:') });
    expect(c.pages[0].blocks[0]).toEqual({ type: 'why', question: 'Q ![a](obrazek:a.svg)', answer: '![b](obrazek:b.svg)' });
  });

  it('assignPageIds nevytvoří kolizi s id ze souboru', () => {
    expect(assignPageIds([undefined, 's1', undefined])).toEqual(['s1-2', 's1', 's3']);
  });
});

describe('obrázky v lekcích', () => {
  it('odkazy z lekcí patří do balíčku; bez ZIPu je to chyba', () => {
    const l = lessonL2();
    l.stranky[0].bloky = [{ typ: 'text', obsah: '![x](obrazky/x.webp)' }, { typ: 'kroky', kroky: [{ obsah: '![y](obrazky/y.webp)', proc: 'p' }, { obsah: 'b', proc: 'c' }] }] as never;
    const f = withLessons([l]);
    expect(parse(f).errors).toEqual(['Tento materiál obsahuje obrázky – importuj celý balíček .zip.']);
    const refs = collectPackageImageRefs(parse(f, true).data!);
    expect(refs).toEqual([
      { path: 'obrazky/x.webp', location: 'Okruh „Buňka“, lekce „Dýchání“, stránka 1' },
      { path: 'obrazky/y.webp', location: 'Okruh „Buňka“, lekce „Dýchání“, stránka 1' },
    ]);
  });
});
