import type { ImportFile } from '../lib/import/format';

/**
 * Ukázkový kurz „Ukázka – Python“ (formát verze 4, vlastní texty): 2 moduly, 3 lekce,
 * bloky „ukol“ s kódem, zdroje jako odkazy. Načítá se spolu s ukázkovým předmětem.
 */
export const SAMPLE_COURSE: ImportFile = {
  verze: 4,
  predmet: 'Ukázka – Python',
  styl: 'porozumeni',
  stylZduvodneni: 'Programování stojí na pochopení, co se v počítači děje – syntaxe se pak dá dohledat.',
  kurz: {
    varianta: 'Rychlý start',
    popis: 'Malá ukázka kurzu: proč existují proměnné, seznamy a funkce a jak je v Pythonu použít. Každá lekce končí úkolem, který si vyzkoušíš sám.',
    cil: ['uložit a změnit hodnotu v proměnné', 'projít seznam smyčkou for', 'rozdělit program do vlastních funkcí'],
    zdroje: [
      { nazev: 'The Python Tutorial', url: 'https://docs.python.org/3/tutorial/', popis: 'Oficiální úvod do jazyka – přesné definice a příklady.' },
      { nazev: 'Python for Everybody', url: 'https://www.py4e.com/', popis: 'Volně dostupný úvodní kurz pro úplné začátečníky.' },
      { nazev: 'Think Python', url: 'https://allendowney.github.io/ThinkPython/', popis: 'Kniha, která vysvětluje, proč se věci dělají tak, jak se dělají.' },
    ],
  },
  okruhy: [
    {
      nazev: '1 – Proměnné a seznamy',
      lekce: [
        {
          id: 'uk-py-m1-l1',
          nazev: 'Proč program potřebuje proměnné',
          cil: ['vysvětlit, k čemu je proměnná', 'předpovědět, co udělá přiřazení x = x + 1'],
          proc: 'Bez proměnných by si program nic nepamatoval – každý výpočet by začínal od nuly.',
          minuty: 10,
          obtiznost: 1,
          zdroj: 'The Python Tutorial – https://docs.python.org/3/tutorial/introduction.html',
          stranky: [
            {
              id: 'pamet',
              nadpis: 'Program si potřebuje pamatovat',
              bloky: [
                {
                  typ: 'odhadni',
                  id: 'odhad-cena',
                  otazka: 'Počítáš cenu nákupu: 3 rohlíky po 4 Kč a mléko za 25 Kč. Kolik čísel si musíš cestou „držet v hlavě“?',
                  odhaleni: 'Aspoň jedno – mezisoučet. Počítač na tom je stejně: výsledek kroku si musí někam uložit, jinak ho v dalším kroku nemá. K tomu slouží **proměnná**.',
                },
                {
                  typ: 'text',
                  obsah: 'Představ si proměnnou jako **štítek nalepený na hodnotu**. Štítek má jméno, podle kterého hodnotu později najdeš.\n\n```python\nrohliky = 3 * 4\ncelkem = rohliky + 25\nprint(celkem)  # 37\n```\n\nZnak `=` tu neznamená „rovná se“ jako v matematice, ale **„ulož vpravo spočítanou hodnotu pod jméno vlevo“**. Nejdřív se tedy vyhodnotí pravá strana, až pak se přiřadí.',
                },
                {
                  typ: 'kontrola',
                  id: 'kontrola-prirazeni',
                  druh: 'mcq',
                  otazka: 'Co vypíše program `x = 5`, `x = x + 1`, `print(x)`?',
                  moznosti: ['5', '6', 'Chybu – x nemůže být rovno x + 1', '51'],
                  spravna: 1,
                  vysvetleni: 'Pravá strana se spočítá ze staré hodnoty (5 + 1 = 6) a výsledek se uloží zpátky pod jméno `x`. Jako matematická rovnice by to nedávalo smysl – proto je dobré číst `=` jako „ulož“.',
                },
              ],
            },
            {
              id: 'ukol-cena',
              nadpis: 'Vyzkoušej si to',
              bloky: [
                {
                  typ: 'ukol',
                  id: 'ukol-nakup',
                  zadani: 'Napiš program, který spočítá cenu 4 jogurtů po 18 Kč a 2 chlebů po 39 Kč a výsledek vypíše. Mezisoučty ulož do proměnných se srozumitelnými jmény.',
                  napoveda: 'Stačí tři proměnné: dvě pro mezisoučty a jedna pro součet. Na konci `print(...)`.',
                  reseni: '```python\njogurty = 4 * 18\nchleby = 2 * 39\ncelkem = jogurty + chleby\nprint(celkem)  # 150\n```\n\nJména `jogurty` a `chleby` říkají, **co** číslo znamená – za týden program přečteš bez luštění.',
                },
                { typ: 'shrnuti', body: ['Proměnná = jméno pro hodnotu, aby si ji program pamatoval.', '`=` znamená „spočítej pravou stranu a ulož ji pod jméno vlevo“.', 'Srozumitelná jména šetří čas při čtení.'] },
              ],
            },
          ],
        },
        {
          id: 'uk-py-m1-l2',
          nazev: 'Seznamy a smyčka for',
          cil: ['vysvětlit, proč se hodí seznam místo mnoha proměnných', 'projít seznam smyčkou for'],
          predpoklady: ['uk-py-m1-l1'],
          minuty: 12,
          obtiznost: 2,
          zdroj: 'https://docs.python.org/3/tutorial/datastructures.html',
          stranky: [
            {
              id: 'seznam',
              nadpis: 'Když je hodnot hodně',
              bloky: [
                {
                  typ: 'proc',
                  id: 'proc-seznam',
                  otazka: 'Proč nestačí mít pro 30 známek 30 proměnných `znamka1`, `znamka2`, …?',
                  odpoved: 'Protože s nimi nejde pracovat hromadně: průměr bys musel psát jako součet 30 jmen a při 31. známce přepisovat program. Seznam drží libovolný počet hodnot pod **jedním** jménem a jde ho projít smyčkou.',
                },
                {
                  typ: 'text',
                  obsah: 'Seznam zapíšeš do hranatých závorek a smyčkou `for` ho projdeš prvek po prvku:\n\n```python\nznamky = [1, 2, 1, 3]\nsoucet = 0\nfor z in znamky:\n    soucet = soucet + z\nprint(soucet / len(znamky))  # 1.75\n```\n\nOdsazení pod `for` určuje, co se opakuje – Python podle něj pozná tělo smyčky.',
                },
                {
                  typ: 'kroky',
                  id: 'kroky-soucet',
                  nadpis: 'Co se děje uvnitř smyčky',
                  zadani: 'Projdi smyčku pro `znamky = [1, 2, 1, 3]`.',
                  kroky: [
                    { obsah: 'Před smyčkou `soucet = 0`.', proc: 'Součet musí odněkud začít – nula nic nepřidá.' },
                    { obsah: 'Kola smyčky: `z` je postupně 1, 2, 1, 3 a `soucet` roste na 1, 3, 4, 7.', proc: 'Každé kolo přičte jeden prvek ke starému součtu.' },
                    { obsah: 'Po smyčce `7 / 4 = 1.75`.', proc: '`len(znamky)` vrátí počet prvků, takže program funguje pro libovolně dlouhý seznam.' },
                  ],
                },
              ],
            },
            {
              id: 'ukol-seznam',
              nadpis: 'Vyzkoušej si to',
              bloky: [
                {
                  typ: 'ukol',
                  id: 'ukol-maximum',
                  zadani: 'Máš seznam teplot `teploty = [12, 17, 9, 21, 15]`. Bez funkce `max` najdi smyčkou nejvyšší teplotu a vypiš ji.',
                  napoveda: 'Začni tím, že za dosavadní maximum prohlásíš první prvek. V každém kole ho porovnej s aktuální teplotou.',
                  reseni: '```python\nteploty = [12, 17, 9, 21, 15]\nnejvyssi = teploty[0]\nfor t in teploty:\n    if t > nejvyssi:\n        nejvyssi = t\nprint(nejvyssi)  # 21\n```\n\nStejný vzor („pamatuj si zatím nejlepší a průběžně ho vylepšuj“) použiješ i pro minimum nebo nejdelší slovo.',
                },
                { typ: 'shrnuti', body: ['Seznam drží libovolný počet hodnot pod jedním jménem.', '`for x in seznam:` zopakuje odsazený blok pro každý prvek.', 'Vzor „průběžný výsledek“: proměnná před smyčkou, úprava v každém kole.'] },
              ],
            },
          ],
        },
      ],
      karty: [
        { id: 'uk-py-m1-1', typ: 'flashcard', otazka: 'Proč se `=` v Pythonu nečte jako „rovná se“?', odpoved: 'Je to přiřazení: nejdřív se spočítá pravá strana a výsledek se uloží pod jméno vlevo.', lekce: 'uk-py-m1-l1', stranka: 'pamet' },
        { id: 'uk-py-m1-2', typ: 'mcq', otazka: 'Co bude v `a` po `a = 2`, `b = a`, `a = 10`?', moznosti: ['2', '10', '12', 'Chyba'], spravna: 1, vysvetleni: 'Poslední přiřazení uložilo pod jméno `a` hodnotu 10; `b` drží dál 2.', lekce: 'uk-py-m1-l1' },
        { id: 'uk-py-m1-3', typ: 'flashcard', otazka: 'Proč je pro 30 známek lepší seznam než 30 proměnných?', odpoved: 'Seznam jde zpracovat hromadně smyčkou a funguje pro libovolný počet hodnot bez přepisování programu.', lekce: 'uk-py-m1-l2', stranka: 'seznam' },
        { id: 'uk-py-m1-4', typ: 'doplnovacka', text: 'Počet prvků seznamu vrátí funkce {{len}}, seznam projdeš smyčkou {{for::klíčové slovo}}.', lekce: 'uk-py-m1-l2' },
      ],
    },
    {
      nazev: '2 – Funkce',
      lekce: [
        {
          id: 'uk-py-m2-l1',
          nazev: 'Proč si psát vlastní funkce',
          cil: ['vysvětlit, kdy se vyplatí funkce', 'napsat funkci s parametrem a návratovou hodnotou'],
          predpoklady: ['uk-py-m1-l2'],
          minuty: 12,
          obtiznost: 2,
          zdroj: 'Think Python – https://allendowney.github.io/ThinkPython/',
          stranky: [
            {
              id: 'funkce',
              nadpis: 'Pojmenovaný postup',
              bloky: [
                {
                  typ: 'odhadni',
                  id: 'odhad-funkce',
                  otazka: 'Průměr počítáš na pěti místech programu a najdeš v něm chybu. Kolik míst musíš opravit?',
                  odhaleni: 'Pět – pokud je postup pětkrát zkopírovaný. Když je jednou v **funkci** a jinde se jen volá, opravuješ jedno místo.',
                },
                {
                  typ: 'text',
                  obsah: 'Funkce je **pojmenovaný postup**: dostane vstupy (parametry), něco spočítá a výsledek vrátí přes `return`.\n\n```python\ndef prumer(cisla):\n    return sum(cisla) / len(cisla)\n\nprint(prumer([1, 2, 1, 3]))  # 1.75\nprint(prumer([4, 5]))        # 4.5\n```\n\n`def` funkci jen **definuje** – kód uvnitř se spustí až při zavolání `prumer(...)`.',
                },
                {
                  typ: 'kontrola',
                  id: 'kontrola-return',
                  druh: 'truefalse',
                  otazka: 'Funkce bez `return` vrátí výsledek posledního výpočtu.',
                  spravna: false,
                  vysvetleni: 'Bez `return` vrací funkce `None` – výsledek, který jen spočítá nebo vypíše, se ven nedostane. Proto `print` uvnitř funkce nenahrazuje `return`.',
                },
              ],
            },
            {
              id: 'ukol-funkce',
              nadpis: 'Vyzkoušej si to',
              bloky: [
                {
                  typ: 'ukol',
                  id: 'ukol-sleva',
                  zadani: 'Napiš funkci `po_sleve(cena, procenta)`, která vrátí cenu po slevě. Ověř ji na `po_sleve(200, 15)`.',
                  napoveda: 'Sleva 15 % znamená zaplatit 85 % ceny, tedy `cena * (100 - procenta) / 100`.',
                  reseni: '```python\ndef po_sleve(cena, procenta):\n    return cena * (100 - procenta) / 100\n\nprint(po_sleve(200, 15))  # 170.0\n```\n\nVýpočet je na jednom místě – když se změní pravidlo slevy, opravíš jen funkci.',
                },
                { typ: 'shrnuti', body: ['Funkce = pojmenovaný postup, opravuje se na jednom místě.', 'Parametry jsou vstupy, `return` předá výsledek ven.', '`def` jen definuje, spustí se až voláním.'] },
              ],
            },
          ],
        },
      ],
      karty: [
        { id: 'uk-py-m2-1', typ: 'flashcard', otazka: 'Kdy se vyplatí vytáhnout kód do funkce?', odpoved: 'Když se stejný postup opakuje – oprava i změna jsou pak na jednom místě a kód se lépe čte.', lekce: 'uk-py-m2-l1', stranka: 'funkce' },
        { id: 'uk-py-m2-2', typ: 'truefalse', otazka: 'Kód uvnitř `def` se spustí hned při definici funkce.', spravna: false, vysvetleni: '`def` funkci jen vytvoří; tělo se provede až při zavolání.', lekce: 'uk-py-m2-l1' },
        { id: 'uk-py-m2-3', typ: 'doplnovacka', text: 'Výsledek funkce předáš ven příkazem {{return}}.', lekce: 'uk-py-m2-l1' },
      ],
    },
  ],
};
