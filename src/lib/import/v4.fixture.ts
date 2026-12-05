/** Testovací kurz ve formátu verze 4 (objekt „kurz“, blok „ukol“ s kódem, zdroje jako odkazy). Jen pro testy. */

export const courseL1 = () => ({
  id: 'py-m1-l1',
  nazev: 'Proměnné a typy',
  cil: ['uložit hodnotu do proměnné'],
  minuty: 15,
  zdroj: 'Python docs – https://docs.python.org/3/tutorial/',
  stranky: [
    {
      id: 'promenne',
      nadpis: 'Proč proměnné',
      bloky: [
        { typ: 'text', obsah: 'Proměnná je **jméno** pro hodnotu.\n\n```python\nx = 3\nprint(x * 2)\n```' },
        { typ: 'proc', id: 'proc-jmeno', otazka: 'Proč hodnotu pojmenovat?', odpoved: 'Abychom ji mohli použít znovu.' },
        { typ: 'ukol', id: 'ukol-soucet', zadani: 'Sečti `a = 2` a `b = 5` a výsledek vypiš.', napoveda: 'Použij `print`.', reseni: '```python\na = 2\nb = 5\nprint(a + b)\n```' },
        { typ: 'shrnuti', body: ['Proměnná = jméno pro hodnotu.'] },
      ],
    },
  ],
});

export const v4File = (overrides: Record<string, unknown> = {}) => ({
  verze: 4,
  predmet: 'Python od nuly',
  styl: 'porozumeni',
  kurz: {
    varianta: 'Praktická',
    popis: 'Základy Pythonu přes malé úlohy.',
    cil: ['psát krátké skripty'],
    zdroje: [{ nazev: 'Python tutorial', url: 'https://docs.python.org/3/tutorial/', popis: 'Oficiální úvod.' }],
  },
  okruhy: [
    {
      nazev: '1 – Základy',
      lekce: [courseL1()],
      karty: [
        { id: 'py-m1-1', typ: 'flashcard', otazka: 'Proč pojmenovat hodnotu?', odpoved: 'Kvůli opakovanému použití.', lekce: 'py-m1-l1', stranka: 'promenne', zdroj: 'https://docs.python.org/3/' },
        { id: 'py-m1-2', typ: 'doplnovacka', text: 'Výpis na obrazovku: {{print}}.', lekce: 'py-m1-l1' },
      ],
    },
  ],
  ...overrides,
});
