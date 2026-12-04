import type { ImportCard, ImportLesson } from '../lib/import/format';

/**
 * Ukázkové lekce předmětu „Ukázka – Biologie“ (vlastní texty). Dohromady pokrývají všechny typy bloků.
 * Klíč = název okruhu v SAMPLE_DATA.
 */
export const SAMPLE_LESSONS: Record<string, { lessons: ImportLesson[]; cards: ImportCard[] }> = {
  Buňka: {
    lessons: [
      {
        id: 'uk-bunka-l1',
        nazev: 'Proč buňka potřebuje mitochondrie',
        cil: ['vysvětlit, k čemu buňka potřebuje ATP', 'odvodit, proč mají mitochondrie zvrásněnou vnitřní membránu'],
        proc: 'Začínáme energií – bez ní nefunguje nic dalšího, co se o buňce naučíš.',
        minuty: 6,
        obtiznost: 1,
        styl: 'porozumeni',
        zdroj: 'Ukázková data',
        stranky: [
          {
            id: 'energie',
            nadpis: 'Buňka platí energií',
            bloky: [
              {
                typ: 'odhadni',
                id: 'odhad-1',
                otazka: 'Svalová buňka a tuková buňka – která z nich má víc mitochondrií?',
                moznosti: ['Svalová', 'Tuková', 'Obě stejně'],
                odhaleni: 'Svalová. Sval pořád pracuje a spotřebuje mnohem víc energie než buňka, která tuk jen skladuje.',
              },
              {
                typ: 'text',
                obsah:
                  'Každá činnost buňky něco stojí: stažení svalu, výroba bílkoviny, přenos látky přes membránu. Buňka za to platí jednou „měnou“ – molekulou **ATP**.\n\nATP se v buňce skoro neskladuje, musí se vyrábět průběžně. Většinu ho vyrobí **mitochondrie**.',
              },
              {
                typ: 'proc',
                id: 'proc-1',
                otazka: 'Proč se buňce vyplatí jedna společná „měna“ místo mnoha různých zdrojů energie?',
                odpoved: 'Stačí jeden způsob výroby a každý proces v buňce umí ATP použít. Jinak by každý děj potřeboval vlastní zdroj energie.',
              },
            ],
          },
          {
            id: 'kristy',
            nadpis: 'Proč je membrána zvrásněná',
            bloky: [
              {
                typ: 'text',
                obsah:
                  'ATP vyrábějí enzymy usazené ve **vnitřní membráně** mitochondrie. Čím větší plocha membrány, tím víc enzymů se do ní vejde.\n\n![Řez mitochondrií se zvrásněnou vnitřní membránou](obrazky/mitochondrie.svg)\n\nProto je vnitřní membrána zvrásněná do záhybů – **krist**. Na stejný objem se tak vejde mnohem víc membrány.',
              },
              {
                typ: 'kroky',
                id: 'kroky-1',
                nadpis: 'Od plochy membrány k ATP',
                kroky: [
                  { obsah: 'ATP vzniká na enzymech ve vnitřní membráně.', proc: 'Enzymy dýchacího řetězce jsou do membrány zabudované.' },
                  { obsah: 'Víc membrány = víc enzymů.', proc: 'Každý enzym potřebuje své místo v membráně.' },
                  { obsah: 'Záhyby zvětší plochu bez zvětšení mitochondrie.', proc: 'Stejně jako zmačkaný papír se vejde do menší krabice.' },
                ],
              },
              {
                typ: 'kontrola',
                id: 'kontrola-1',
                druh: 'mcq',
                otazka: 'Co by se stalo, kdyby vnitřní membrána mitochondrie byla hladká?',
                moznosti: ['Mitochondrie by vyrobila víc ATP', 'Mitochondrie by vyrobila méně ATP', 'Nic by se nezměnilo', 'Buňka by přestala dýchat úplně'],
                spravna: 1,
                vysvetleni: 'Hladká membrána má menší plochu, vejde se do ní méně enzymů, a proto vznikne méně ATP. Dýchání se ale nezastaví.',
                povinna: true,
              },
              {
                typ: 'rozbal',
                nadpis: 'Pro zvídavé: mitochondrie byla kdysi bakterie',
                obsah: 'Mitochondrie má vlastní DNA a dvě membrány. Vysvětluje to endosymbiotická teorie: kdysi to byla samostatná bakterie, kterou pohltila větší buňka.',
              },
            ],
          },
          {
            id: 'shrnuti',
            nadpis: 'Shrnutí',
            bloky: [
              { typ: 'shrnuti', body: ['Buňka platí za práci molekulou ATP.', 'ATP vyrábějí enzymy ve vnitřní membráně mitochondrie.', 'Kristy zvětšují plochu membrány, a tím i výrobu ATP.'] },
              {
                typ: 'pojmy',
                pojmy: [
                  { pojem: 'ATP', vyznam: 'molekula, kterou buňka platí za práci', stranka: 'energie' },
                  { pojem: 'kristy', vyznam: 'záhyby vnitřní membrány mitochondrie', stranka: 'kristy' },
                ],
              },
            ],
          },
        ],
      },
    ],
    cards: [
      {
        typ: 'flashcard',
        otazka: 'Proč mají mitochondrie vnitřní membránu zvrásněnou do krist?',
        odpoved: 'Zvětší se plocha membrány, vejde se do ní víc enzymů a vznikne víc ATP.',
        vysvetleni: 'Logika: výroba ATP je omezená plochou membrány. Viz lekce „Proč buňka potřebuje mitochondrie“.',
        lekce: 'uk-bunka-l1',
        stranka: 'kristy',
      },
      {
        typ: 'truefalse',
        otazka: 'Tuková buňka má obvykle víc mitochondrií než svalová.',
        spravna: false,
        vysvetleni: 'Sval spotřebuje víc energie, a proto potřebuje víc mitochondrií.',
        lekce: 'uk-bunka-l1',
        stranka: 'energie',
      },
    ],
  },
  Genetika: {
    lessons: [
      {
        id: 'uk-genetika-l1',
        nazev: 'Odkud se bere rovnice p² + 2pq + q² = 1',
        cil: ['odvodit Hardyho–Weinbergovu rovnici', 'spočítat podíl heterozygotů z frekvence alely'],
        predpoklady: ['uk-bunka-l1'],
        proc: 'Rovnici nemusíš memorovat – stačí pochopit, jak vzniká, a odvodíš si ji kdykoli.',
        minuty: 7,
        obtiznost: 2,
        styl: 'porozumeni',
        zdroj: 'Ukázková data',
        stranky: [
          {
            id: 'odvozeni',
            nadpis: 'Odvození',
            bloky: [
              {
                typ: 'text',
                obsah:
                  'Gen má v populaci dvě alely: **A** s frekvencí $p$ a **a** s frekvencí $q$. Jiné alely nejsou, takže $p + q = 1$.\n\nKaždý jedinec dostane jednu alelu od matky a jednu od otce – jako dvě nezávislá losování z „osudí“ alel.',
              },
              {
                typ: 'kroky',
                id: 'kroky-1',
                nadpis: 'Od dvou losování k rovnici',
                kroky: [
                  { obsah: 'Pravděpodobnost AA je $p \\cdot p = p^2$.', proc: 'Obě losování musí dát A a jsou nezávislá, proto se pravděpodobnosti násobí.' },
                  { obsah: 'Pravděpodobnost aa je $q^2$.', proc: 'Stejná úvaha pro alelu a.' },
                  { obsah: 'Pravděpodobnost Aa je $2pq$.', proc: 'Heterozygot vznikne dvěma způsoby: A od matky a a od otce, nebo naopak.' },
                  { obsah: '$p^2 + 2pq + q^2 = (p + q)^2 = 1$', proc: 'Jiné genotypy nejsou, takže součet musí být 1 – a je to přesně druhá mocnina $p + q$.' },
                ],
              },
              {
                typ: 'vlastnimi-slovy',
                id: 'vlastni-1',
                zadani: 'Vysvětli kamarádovi, proč je u heterozygotů ve vzorci dvojka.',
                vzor: 'Heterozygot Aa může vzniknout dvěma cestami – A od matky a a od otce, nebo obráceně. Každá cesta má pravděpodobnost pq, dohromady 2pq.',
              },
            ],
          },
          {
            id: 'priklad',
            nadpis: 'Řešený příklad',
            bloky: [
              {
                typ: 'text',
                obsah: 'Je-li $p = 0{,}6$, pak $q = 1 - 0{,}6 = 0{,}4$ a podíl heterozygotů je\n\n$$2pq = 2 \\cdot 0{,}6 \\cdot 0{,}4 = 0{,}48.$$',
              },
              {
                typ: 'kontrola',
                id: 'kontrola-1',
                druh: 'open',
                otazka: 'Jaký je podíl homozygotů aa, když $p = 0{,}7$?',
                odpoved: '$q = 0{,}3$, takže $q^2 = 0{,}09$ (9 %).',
                vysvetleni: 'Nejdřív dopočítej $q = 1 - p$, pak ho umocni – aa vznikne dvěma losováními alely a.',
              },
            ],
          },
        ],
      },
    ],
    cards: [
      {
        typ: 'flashcard',
        otazka: 'Proč je ve vzorci Hardyho–Weinbergova zákona člen $2pq$, a ne $pq$?',
        odpoved: 'Heterozygot vznikne dvěma způsoby (A od matky a a od otce, nebo naopak).',
        vysvetleni: 'Viz lekce „Odkud se bere rovnice p² + 2pq + q² = 1“, krok 3.',
        lekce: 'uk-genetika-l1',
        stranka: 'odvozeni',
      },
    ],
  },
  Fotosyntéza: {
    lessons: [
      {
        id: 'uk-foto-l1',
        nazev: 'Dvě fáze fotosyntézy',
        cil: ['rozlišit světelnou a temnostní fázi', 'říct, odkud pochází uvolněný kyslík'],
        predpoklady: ['uk-bunka-l1'],
        proc: 'Fotosyntéza je opak dýchání v mitochondriích – navazuje na lekci o energii.',
        minuty: 5,
        obtiznost: 1,
        styl: 'mix',
        zdroj: 'Ukázková data',
        stranky: [
          {
            id: 'faze',
            nadpis: 'Světlo a pak cukr',
            bloky: [
              {
                typ: 'text',
                obsah:
                  'Rostlina potřebuje dvě věci: **energii** a **stavební materiál**. Proto má fotosyntéza dvě fáze:\n\n| Fáze | Kde | Co dělá |\n|---|---|---|\n| světelná | tylakoidy | ze světla vyrobí ATP a NADPH, rozštěpí vodu |\n| temnostní (Calvinův cyklus) | stroma | za tu energii zabuduje $CO_2$ do cukru |',
              },
              { typ: 'pomucka', obsah: '**T**ylakoid = **T**ěžba energie, **S**troma = **S**tavba cukru.' },
              { typ: 'hacek', obsah: '„Temnostní“ neznamená, že probíhá jen ve tmě. Jen nepotřebuje světlo přímo – stačí jí ATP a NADPH ze světelné fáze.' },
            ],
          },
          {
            id: 'kyslik',
            nadpis: 'Odkud je kyslík',
            bloky: [
              {
                typ: 'odhadni',
                id: 'odhad-1',
                otazka: 'Kyslík, který rostlina uvolní – pochází z vody, nebo z oxidu uhličitého?',
                odhaleni: 'Z vody. Ve světelné fázi se voda štěpí (fotolýza) a kyslík je odpad. Uhlík z $CO_2$ končí v cukru.',
              },
              {
                typ: 'kontrola',
                id: 'kontrola-1',
                druh: 'truefalse',
                otazka: 'Calvinův cyklus probíhá v tylakoidech.',
                spravna: false,
                vysvetleni: 'V tylakoidech se těží energie ze světla. Cukr se staví ve stromatu.',
              },
            ],
          },
        ],
      },
    ],
    cards: [],
  },
};
