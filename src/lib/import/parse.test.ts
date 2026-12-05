import { describe, expect, it } from 'vitest';
import { cleanInput, parseCardListText, parseImportText, repairBackslashes } from './parse';
import { TEXT_SAMPLE_JSON as SAMPLE_IMPORT_JSON } from './sampleJson';

const wrap = (karty: unknown[], extra: Record<string, unknown> = {}) =>
  JSON.stringify({ verze: 1, predmet: 'Bio', okruhy: [{ nazev: 'A', karty: [] }, { nazev: 'Buňka', karty }], ...extra });

describe('parseImportText – platné vstupy', () => {
  it('ukázkový JSON ze zadání projde bez chyb a varování', () => {
    const r = parseImportText(SAMPLE_IMPORT_JSON);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    expect(r.data?.predmet).toBe('Biologie');
    expect(r.data?.okruhy[0].karty).toHaveLength(4);
    expect(r.data?.okruhy[0].karty?.[1]).toMatchObject({ typ: 'truefalse', spravna: false });
  });

  it('odstraní ```json obalení a text okolo', () => {
    const text = 'Tady je tvůj JSON:\n\n```json\n' + SAMPLE_IMPORT_JSON + '\n```\n\nDej vědět, kdyby…';
    expect(parseImportText(text).errors).toEqual([]);
    expect(cleanInput('Úvod {"a":1} konec')).toBe('{"a":1}');
  });

  it('vzorec se zdvojenými lomítky zůstane správně', () => {
    const json = String.raw`{"verze":1,"predmet":"M","okruhy":[{"nazev":"A","karty":[{"typ":"flashcard","otazka":"Zlomek?","odpoved":"$\\frac{a}{b} + \\sqrt{2}$"}]}]}`;
    const r = parseImportText(json);
    expect(r.errors).toEqual([]);
    expect(r.warnings).toEqual([]);
    const card = r.data?.okruhy[0].karty?.[0];
    expect(card?.typ === 'flashcard' && card.odpoved).toBe(String.raw`$\frac{a}{b} + \sqrt{2}$`);
  });

  it('nezdvojená lomítka opraví a varuje', () => {
    const json = String.raw`{"verze":1,"predmet":"M","okruhy":[{"nazev":"A","karty":[{"typ":"flashcard","otazka":"Q","odpoved":"$\frac{1}{2} \cdot \sqrt{x}$"}]}]}`;
    const r = parseImportText(json);
    expect(r.errors).toEqual([]);
    const card = r.data?.okruhy[0].karty?.[0];
    expect(card?.typ === 'flashcard' && card.odpoved).toBe(String.raw`$\frac{1}{2} \cdot \sqrt{x}$`);
    expect(r.warnings.length).toBeGreaterThanOrEqual(2); // \c, \s opraveno + \f (form feed) opraveno
  });

  it('repairBackslashes nechá platné escape sekvence', () => {
    expect(repairBackslashes(String.raw`{"a":"x\ny\"z\\wá"}`).repaired).toBe(0);
    expect(repairBackslashes(String.raw`{"a":"\alpha"}`)).toEqual({ text: String.raw`{"a":"\\alpha"}`, repaired: 1 });
  });
});

describe('parseImportText – české chyby s cestou', () => {
  const errorsFor = (karty: unknown[]) => parseImportText(wrap(karty)).errors;

  it('mcq bez možností', () => {
    expect(errorsFor([{ typ: 'flashcard', otazka: 'a', odpoved: 'b' }, {}, {}, {}, { typ: 'mcq', otazka: 'Q', spravna: 0 }])).toContain(
      'Okruh 2 („Buňka“), karta 5: typ „mcq“ vyžaduje pole „moznosti“.',
    );
  });

  it('chybějící odpověď u flashcard a open', () => {
    const e = errorsFor([
      { typ: 'flashcard', otazka: 'Q' },
      { typ: 'open', otazka: 'Q2', odpoved: '  ' },
    ]);
    expect(e).toContain('Okruh 2 („Buňka“), karta 1: typ „flashcard“ vyžaduje pole „odpoved“.');
    expect(e).toContain('Okruh 2 („Buňka“), karta 2: pole „odpoved“ nesmí být prázdné.');
  });

  it('neznámý typ', () => {
    expect(errorsFor([{ typ: 'kviz', otazka: 'Q' }])).toContain(
      'Okruh 2 („Buňka“), karta 1: neznámý typ "kviz" – povolené jsou flashcard, mcq, truefalse, open.',
    );
  });

  it('chybějící otázka', () => {
    expect(errorsFor([{ typ: 'flashcard', odpoved: 'A' }])).toContain('Okruh 2 („Buňka“), karta 1: chybí povinné pole „otazka“.');
  });

  it('mcq: index mimo rozsah, duplicitní a prázdné možnosti, počet', () => {
    const e = errorsFor([
      { typ: 'mcq', otazka: 'Q', moznosti: ['a', 'b'], spravna: 2 },
      { typ: 'mcq', otazka: 'Q2', moznosti: ['a', 'a', ''], spravna: 0 },
      { typ: 'mcq', otazka: 'Q3', moznosti: ['a'], spravna: 0 },
      { typ: 'mcq', otazka: 'Q4', moznosti: ['a', 'b'], spravna: true },
    ]);
    expect(e).toContain('Okruh 2 („Buňka“), karta 1: „spravna“ je 2, ale možností je jen 2 (počítá se od 0).');
    expect(e).toContain('Okruh 2 („Buňka“), karta 2: položky v „moznosti“ se nesmí opakovat.');
    expect(e).toContain('Okruh 2 („Buňka“), karta 2: položky v „moznosti“ nesmí být prázdné.');
    expect(e).toContain('Okruh 2 („Buňka“), karta 3: pole „moznosti“ musí mít 2–6 položek (má 1).');
    expect(e).toContain('Okruh 2 („Buňka“), karta 4: „spravna“ u typu „mcq“ musí být celé číslo od 0 (je true).');
  });

  it('truefalse se špatnou hodnotou', () => {
    expect(errorsFor([{ typ: 'truefalse', otazka: 'T', spravna: 'ano' }])).toContain(
      'Okruh 2 („Buňka“), karta 1: „spravna“ u typu „truefalse“ musí být true nebo false (je "ano").',
    );
  });

  it('chyby v kořeni a v okruhu', () => {
    const r = parseImportText(JSON.stringify({ verze: 5, okruhy: [{ karty: [] }] }));
    expect(r.errors).toContain('Pole „verze“ musí být číslo 1, 2, 3 nebo 4 (je 5).');
    expect(r.errors).toContain('Chybí povinné pole „predmet“.');
    expect(r.errors).toContain('Okruh 1: chybí povinné pole „nazev“.');
    expect(parseImportText(JSON.stringify({ verze: 1, predmet: 'X', okruhy: [] })).errors).toContain(
      'Pole „okruhy“ musí obsahovat aspoň 1 položku.',
    );
  });

  it('poznámka bez nadpisu, špatné id', () => {
    const r = parseImportText(
      JSON.stringify({ verze: 1, predmet: 'X', okruhy: [{ nazev: 'A', poznamky: [{ obsah: 'x' }], karty: [{ id: 'Bad Id', typ: 'flashcard', otazka: 'q', odpoved: 'a' }] }] }),
    );
    expect(r.errors).toContain('Okruh 1 („A“), poznámka 1: chybí povinné pole „nadpis“.');
    expect(r.errors).toContain('Okruh 1 („A“), karta 1: id "Bad Id" smí obsahovat jen malá písmena bez diakritiky, číslice a pomlčky.');
  });

  it('zobrazí všechny chyby najednou', () => {
    expect(errorsFor([{ typ: 'flashcard', otazka: 'Q' }, { typ: 'mcq', otazka: 'Q' }, { typ: 'truefalse', otazka: 'T' }]).length).toBeGreaterThanOrEqual(4);
  });

  it('neplatný JSON s řádkem', () => {
    const r = parseImportText('{\n  "verze": 1,\n  "predmet": "X"\n  "okruhy": []\n}');
    expect(r.errors[0]).toMatch(/^Neplatný JSON na řádku 4/);
  });

  it('useknutý JSON', () => {
    expect(parseImportText('{"verze": 1, "predmet": "X", "okruhy": [').errors[0]).toMatch(/useknutý/);
  });

  it('povinné id v content/ a duplicitní id', () => {
    const text = JSON.stringify({
      verze: 1,
      predmet: 'X',
      okruhy: [{ nazev: 'A', karty: [{ typ: 'flashcard', otazka: 'q', odpoved: 'a' }, { id: 'x-1', typ: 'flashcard', otazka: 'q2', odpoved: 'a' }, { id: 'x-1', typ: 'flashcard', otazka: 'q3', odpoved: 'a' }] }],
    });
    const r = parseImportText(text, { requireIds: true });
    expect(r.errors).toContain('Okruh 1 („A“), karta 3: id „x-1“ už je použité (Okruh 1 („A“), karta 2).');
    expect(parseImportText(text).errors).toHaveLength(1);
  });
});

describe('parseImportText – varování', () => {
  it('neznámé pole, pole navíc u typu, duplicitní otázka', () => {
    const r = parseImportText(
      wrap([
        { typ: 'flashcard', otazka: 'Co je DNA?', odpoved: 'a', obtiznost: 3 },
        { typ: 'flashcard', otazka: '  co je  DNA? ', odpoved: 'b', moznosti: ['x'] },
      ], { autor: 'AI' }),
    );
    expect(r.errors).toEqual([]);
    expect(r.warnings).toContain('Neznámé pole „autor“ bude ignorováno.');
    expect(r.warnings).toContain('Okruh 2 („Buňka“), karta 1: neznámé pole „obtiznost“ bude ignorováno.');
    expect(r.warnings).toContain('Okruh 2 („Buňka“), karta 2: pole „moznosti“ se u typu „flashcard“ nepoužívá.');
    expect(r.warnings).toContain('Okruh 2 („Buňka“), karta 2: stejná otázka už v souboru je (okruh 2 („Buňka“), karta 1).');
  });

  it('mcq se správnou odpovědí vždy na stejné pozici', () => {
    const mcq = (q: string) => ({ typ: 'mcq', otazka: q, moznosti: ['a', 'b', 'c'], spravna: 0 });
    const r = parseImportText(wrap([mcq('1'), mcq('2'), mcq('3')]));
    expect(r.errors).toEqual([]);
    expect(r.warnings.some((w) => w.includes('stejné pozici'))).toBe(true);
  });
});

describe('parseCardListText', () => {
  it('pole i objekt s kartami', () => {
    expect(parseCardListText('[{"typ":"flashcard","otazka":"a","odpoved":"b"}]').data).toHaveLength(1);
    expect(parseCardListText('```json\n{"karty":[{"typ":"truefalse","otazka":"a","spravna":true}]}\n```').data?.[0]).toMatchObject({
      typ: 'truefalse',
      spravna: true,
    });
  });
  it('chyby s cestou karty', () => {
    expect(parseCardListText('{"karty":[{"typ":"mcq","otazka":"a"}]}').errors).toContain('Karta 1: typ „mcq“ vyžaduje pole „moznosti“.');
  });
});

describe('doplňovačka ve formátu', () => {
  const v3 = (karty: unknown[]) => JSON.stringify({ verze: 3, predmet: 'Zeměpis', okruhy: [{ nazev: 'Evropa', karty }] });

  it('platná doplňovačka ve verzi 3', () => {
    const r = parseImportText(v3([{ typ: 'doplnovacka', text: 'Hlavní město {{Francie}} je {{Paříž::město}}.', vysvetleni: 'x' }]));
    expect(r.errors).toEqual([]);
    expect(r.data?.okruhy[0].karty?.[0]).toMatchObject({ typ: 'doplnovacka', text: 'Hlavní město {{Francie}} je {{Paříž::město}}.' });
    expect(r.warnings).toEqual([]);
    expect(parseImportText(v3([{ typ: 'doplnovacka', text: 'A {{b}}', odpoved: 'b' }])).warnings).toEqual([
      'Okruh 1 („Evropa“), karta 1: pole „odpoved“ se u typu „doplnovacka“ nepoužívá.',
    ]);
  });

  it('chyby: bez mezery, chybějící text, otázka navíc, verze 2', () => {
    const e = parseImportText(v3([{ typ: 'doplnovacka', text: 'Bez mezery' }, { typ: 'doplnovacka' }, { typ: 'doplnovacka', text: 'A {{b}}', otazka: 'Q' }])).errors;
    expect(e).toEqual([
      'Okruh 1 („Evropa“), karta 1: text musí mít aspoň jednu mezeru ve tvaru {{odpověď}}.',
      'Okruh 1 („Evropa“), karta 2: typ „doplnovacka“ vyžaduje pole „text“ s mezerami {{…}}.',
      'Okruh 1 („Evropa“), karta 3: typ „doplnovacka“ nemá pole „otazka“ – celý text patří do „text“.',
    ]);
    const v2 = parseImportText(JSON.stringify({ verze: 2, predmet: 'Z', okruhy: [{ nazev: 'E', karty: [{ typ: 'doplnovacka', text: 'A {{b}}' }] }] })).errors;
    expect(v2[0]).toMatch(/typ „doplnovacka“ je jen ve formátu verze 3/);
  });
});
