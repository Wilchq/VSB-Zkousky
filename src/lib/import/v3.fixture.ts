/** Testovací soubor ve formátu verze 3 (lekce se všemi typy bloků). Jen pro testy. */

export const lessonL1 = () => ({
  id: 'bio-l1',
  nazev: 'Proč buňka potřebuje energii',
  cil: ['vysvětlit, k čemu je ATP'],
  navaznosti: ['bio-l2'],
  proc: 'Začínáme energií.',
  minuty: 10,
  obtiznost: 1,
  zdroj: 'Přednáška 2',
  stranky: [
    {
      id: 'energie',
      nadpis: 'Továrna',
      bloky: [
        { typ: 'odhadni', id: 'odhad', otazka: 'Kde vzniká ATP?', odhaleni: 'V mitochondriích.', moznosti: ['Jádro', 'Mitochondrie'] },
        { typ: 'text', obsah: 'Platidlem je **ATP**.' },
        { typ: 'proc', id: 'proc-kristy', otazka: 'Proč kristy?', odpoved: 'Víc plochy.' },
        { typ: 'pomucka', obsah: 'Mito = motor.' },
        { typ: 'hacek', obsah: 'Kristy = hřebínky.' },
      ],
    },
    {
      bloky: [
        { typ: 'kontrola', id: 'k1', druh: 'mcq', otazka: 'Sval?', moznosti: ['Málo', 'Hodně'], spravna: 1, vysvetleni: 'Víc práce.', povinna: true },
        { typ: 'kontrola', id: 'k2', druh: 'truefalse', otazka: 'Tuk má víc?', spravna: false, vysvetleni: 'Ne.' },
        { typ: 'kontrola', id: 'k3', druh: 'open', otazka: 'Proč?', odpoved: 'Energie.', vysvetleni: 'Logika.' },
        { typ: 'vlastnimi-slovy', id: 'v1', zadani: 'Vysvětli.', vzor: 'Vzor.' },
        {
          typ: 'kroky',
          id: 'kr',
          nadpis: 'Plocha',
          zadani: 'Váček 10 µm².',
          kroky: [
            { obsah: '$S_0 = 10$', proc: 'Výchozí.' },
            { obsah: '$S = 5 S_0$', proc: 'Pětkrát.' },
          ],
        },
        { typ: 'rozbal', nadpis: 'Původ', obsah: 'Endosymbióza.' },
      ],
    },
    {
      id: 'shrnuti',
      bloky: [
        { typ: 'shrnuti', body: ['ATP je platidlo.'] },
        { typ: 'pojmy', pojmy: [{ pojem: 'ATP', vyznam: 'nosič energie', stranka: 'energie' }, { pojem: 'kristy', vyznam: 'záhyby' }] },
      ],
    },
  ],
});

export const lessonL2 = () => ({
  id: 'bio-l2',
  nazev: 'Dýchání',
  cil: ['popsat dýchání'],
  predpoklady: ['bio-l1'],
  stranky: [{ id: 'a', bloky: [{ typ: 'text', obsah: 'Glukóza → ATP.' }] }],
});

export const v3File = () => ({
  verze: 3,
  predmet: 'Biologie',
  styl: 'porozumeni',
  stylZduvodneni: 'Procesy na sebe logicky navazují.',
  okruhy: [
    {
      nazev: 'Buňka',
      lekce: [lessonL1(), lessonL2()],
      karty: [
        { id: 'bio-1', typ: 'flashcard', otazka: 'Proč má sval víc mitochondrií?', odpoved: 'Víc ATP.', lekce: 'bio-l1', stranka: 'energie' },
        { id: 'bio-2', typ: 'flashcard', otazka: 'Co je ATP?', odpoved: 'Platidlo.', lekce: 'bio-l2' },
        { id: 'bio-3', typ: 'flashcard', otazka: 'Bez lekce?', odpoved: 'Ano.' },
      ],
    },
  ],
});
