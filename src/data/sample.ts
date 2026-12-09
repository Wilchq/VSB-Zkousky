import type { ImportFile } from '../lib/import/format';

export const SAMPLE_SUBJECT_NAME = 'Ukázka – Biologie';

/** Ukázkový předmět – načítá se jen na vyžádání a má příznak isSample. */
export const SAMPLE_DATA: ImportFile = {
  verze: 3,
  predmet: SAMPLE_SUBJECT_NAME,
  okruhy: [
    {
      nazev: 'Buňka',
      poznamky: [
        {
          nadpis: 'Stavba buňky',
          obsah: [
            '> [!kostka]',
            '> Buňka je nejmenší jednotka života. Uvnitř má oddělené „dílny“ – **organely** – a každá dělá jednu práci; proto se stavba buňky učí podle toho, k čemu která organela je.',
            '',
            '## Organely',
            '',
            '![Schéma živočišné buňky s jádrem, mitochondriemi a ribozomy](obrazky/bunka.svg)',
            '',
            '| Organela | K čemu je | Kde ji najdeš |',
            '|---|---|---|',
            '| Jádro | uchovává {{genetickou informaci (DNA)}} | eukaryotické buňky |',
            '| Mitochondrie | {{buněčné dýchání}}, vzniká {{ATP}} | eukaryotické buňky |',
            '| Chloroplast | {{fotosyntéza}} | {{jen rostliny a řasy}} |',
            '| Ribozom | {{syntéza bílkovin}} | všechny buňky |',
            '| Golgiho aparát | {{úprava a třídění bílkovin}} | eukaryotické buňky |',
            '',
            '> [!nesplest]',
            '> **Ribozom × Golgiho aparát:** ribozom bílkoviny {{vyrábí}}, Golgiho aparát je jen {{upravuje a třídí}}.',
            '',
            '> [!pomucka]',
            '> **M**itochondrie = **M**otor buňky (energie), **Ch**loroplast = **Ch**ytá světlo.',
            '',
            '## Prokaryota × eukaryota',
            '',
            '> [!definice]',
            '> **Prokaryota** jsou buňky {{bez jádra::co jim chybí?}} – DNA leží v {{nukleoidu}}.',
            '>',
            '> **Eukaryota** jsou buňky {{s jádrem}}.',
            '',
            '| | Prokaryota | Eukaryota |',
            '|---|---|---|',
            '| Jádro | {{ne (nukleoid)}} | {{ano}} |',
            '| Příklad | {{bakterie}} | {{rostliny, živočichové, houby}} |',
            '',
            '> [!priklad]',
            '> Bakterie je prokaryota; buňka listu, svalu i houby je eukaryota.',
          ].join('\n'),
        },
        {
          nadpis: 'Buněčné dělení',
          obsah:
            '**Mitóza** vytváří dvě geneticky shodné dceřiné buňky.\n\nFáze: *profáze → metafáze → anafáze → telofáze*.\n\n**Meióza** vytváří čtyři haploidní buňky (gamety).',
        },
      ],
      karty: [
        { typ: 'flashcard', otazka: 'Co je mitochondrie?', odpoved: 'Organela zajišťující buněčné dýchání (vzniká v ní ATP).', stitky: ['organely'] },
        {
          typ: 'mcq',
          otazka: 'Kde probíhá fotosyntéza?',
          moznosti: ['Mitochondrie', 'Chloroplast', 'Ribozom', 'Golgiho aparát'],
          spravna: 1,
          vysvetleni: 'Fotosyntéza probíhá v chloroplastech.',
        },
        { typ: 'truefalse', otazka: 'Bakterie mají buněčné jádro.', spravna: false, vysvetleni: 'Bakterie jsou prokaryota, jádro nemají.' },
        { typ: 'open', otazka: 'Popiš fáze mitózy.', odpoved: 'Profáze, metafáze, anafáze, telofáze.' },
        { typ: 'flashcard', otazka: 'Jaká organela syntetizuje bílkoviny?', odpoved: 'Ribozom.', stitky: ['organely'] },
        {
          typ: 'mcq',
          otazka: 'Kolik buněk vznikne meiózou z jedné buňky?',
          moznosti: ['1', '2', '4', '8'],
          spravna: 2,
          vysvetleni: 'Meióza má dvě dělení, vzniknou čtyři haploidní buňky.',
        },
        { typ: 'truefalse', otazka: 'Mitózou vznikají geneticky shodné buňky.', spravna: true, vysvetleni: 'Dceřiné buňky mají stejnou genetickou informaci jako mateřská.' },
      ],
    },
    {
      nazev: 'Genetika',
      poznamky: [
        {
          nadpis: 'Základní pojmy',
          obsah:
            '- **Gen** – úsek DNA nesoucí informaci pro jeden znak\n- **Alela** – varianta genu\n- **Genotyp** × **fenotyp** – zápis alel × projev znaku\n\n### Hardyho–Weinbergův zákon\nV ideální populaci platí pro frekvence alel $p + q = 1$ a pro genotypy:\n\n$$p^2 + 2pq + q^2 = 1$$',
        },
      ],
      karty: [
        { typ: 'flashcard', otazka: 'Co je alela?', odpoved: 'Varianta (forma) genu.' },
        {
          typ: 'doplnovacka',
          text: 'Varianta genu je {{alela}}. Zápis alel jedince je {{genotyp::zápis}}, pozorovatelný projev znaku je {{fenotyp::projev}}.',
          vysvetleni: 'Genotyp je „recept“, fenotyp je to, co z receptu vidíme.',
        },
        { typ: 'flashcard', otazka: 'Hardyho–Weinbergova rovnice?', odpoved: '$p^2 + 2pq + q^2 = 1$' },
        {
          typ: 'flashcard',
          otazka: 'Jaká je frekvence heterozygotů, když $p = 0{,}6$?',
          odpoved: '$q = 1 - p = 0{,}4$, takže $2pq = 2 \\cdot 0{,}6 \\cdot 0{,}4 = 0{,}48$.',
        },
        {
          typ: 'mcq',
          otazka: 'Jaký je poměr fenotypů v F2 generaci u monohybridního křížení (úplná dominance)?',
          moznosti: ['1 : 1', '1 : 2 : 1', '3 : 1', '9 : 3 : 3 : 1'],
          spravna: 2,
          vysvetleni: 'Dominantní fenotyp mají genotypy AA a Aa (3/4), recesivní aa (1/4).',
        },
        { typ: 'truefalse', otazka: 'Fenotyp je soubor alel, které jedinec nese.', spravna: false, vysvetleni: 'To je genotyp. Fenotyp je pozorovatelný projev znaku.' },
        { typ: 'flashcard', otazka: 'Kolik chromozomů má tělní buňka člověka?', odpoved: '46 (23 párů).' },
        { typ: 'open', otazka: 'Vysvětli rozdíl mezi dominantní a recesivní alelou.', odpoved: 'Dominantní alela se projeví i v heterozygotní sestavě, recesivní jen v homozygotní (aa).' },
      ],
    },
    {
      nazev: 'Fotosyntéza',
      poznamky: [
        {
          nadpis: 'Průběh fotosyntézy',
          obsah:
            'Souhrnná rovnice:\n\n$$6\\,CO_2 + 6\\,H_2O \\xrightarrow{\\text{světlo}} C_6H_{12}O_6 + 6\\,O_2$$\n\n1. **Světelná fáze** – tylakoidy, fotolýza vody, vzniká ATP a NADPH, uvolňuje se $O_2$.\n2. **Temnostní fáze (Calvinův cyklus)** – stroma, fixace $CO_2$ a vznik glukózy.',
        },
      ],
      karty: [
        { typ: 'flashcard', otazka: 'Napiš souhrnnou rovnici fotosyntézy.', odpoved: '$6\\,CO_2 + 6\\,H_2O \\rightarrow C_6H_{12}O_6 + 6\\,O_2$' },
        {
          typ: 'mcq',
          otazka: 'Odkud pochází kyslík uvolněný při fotosyntéze?',
          moznosti: ['Z oxidu uhličitého', 'Z glukózy', 'Z vody', 'Ze vzduchu'],
          spravna: 2,
          vysvetleni: 'Kyslík vzniká fotolýzou vody ve světelné fázi.',
        },
        { typ: 'truefalse', otazka: 'Calvinův cyklus probíhá v tylakoidech.', spravna: false, vysvetleni: 'Calvinův cyklus probíhá ve stromatu chloroplastu.' },
        { typ: 'flashcard', otazka: 'Jaký pigment pohlcuje světlo při fotosyntéze?', odpoved: 'Chlorofyl.' },
        { typ: 'flashcard', otazka: 'Co vzniká ve světelné fázi fotosyntézy?', odpoved: 'ATP, NADPH a kyslík.' },
        {
          typ: 'mcq',
          otazka: 'Který faktor fotosyntézu přímo NEovlivňuje?',
          moznosti: ['Intenzita světla', 'Koncentrace CO₂', 'Teplota', 'Obsah dusíku ve vzduchu'],
          spravna: 3,
          vysvetleni: 'Dusík ze vzduchu rostlina při fotosyntéze nevyužívá.',
        },
      ],
    },
  ],
};
