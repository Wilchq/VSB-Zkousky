/** Ukázkový balíček (formát verze 3 bez lekcí, zadání v3 sekce 9.2) – Nápověda, prompt „Balíček s obrázky“ a testy. */
export const SAMPLE_IMPORT_JSON = `{
  "verze": 3,
  "predmet": "Biologie",
  "styl": "porozumeni",
  "stylZduvodneni": "Buněčné procesy na sebe logicky navazují – většinu jde odvodit z toho, k čemu buňka potřebuje energii.",
  "okruhy": [
    {
      "nazev": "Buňka",
      "obrazky": [
        { "soubor": "obrazky/bunka-stavba.webp", "popis": "Schéma živočišné buňky s popsanými organelami", "zdroj": "Přednáška 2, str. 5" },
        { "soubor": "obrazky/mitoza-metafaze.webp", "popis": "Buňka v metafázi – chromozomy v ekvatoriální rovině", "zdroj": "Přednáška 2, str. 14" }
      ],
      "poznamky": [
        {
          "nadpis": "Stavba buňky",
          "obsah": "## Organely\\n\\n![Schéma živočišné buňky](obrazky/bunka-stavba.webp)\\n\\n- **Mitochondrie** – buněčné dýchání\\n- **Ribozomy** – syntéza bílkovin",
          "zdroj": "Přednáška 2, str. 4–6"
        }
      ],
      "karty": [
        { "typ": "flashcard", "otazka": "Proč má svalová buňka víc mitochondrií než tuková?", "odpoved": "Spotřebuje víc ATP, a mitochondrie ho vyrábějí.", "vysvetleni": "Logika: víc práce → víc energie → víc mitochondrií.", "zdroj": "Přednáška 2, str. 5" },
        { "typ": "mcq", "otazka": "Která fáze mitózy je na obrázku?", "obrazek": "obrazky/mitoza-metafaze.webp", "obrazekPopis": "Dělící se buňka", "moznosti": ["Profáze", "Metafáze", "Anafáze", "Telofáze"], "spravna": 1, "vysvetleni": "Chromozomy jsou seřazené v ekvatoriální rovině." },
        { "typ": "truefalse", "otazka": "Bakterie mají buněčné jádro.", "spravna": false, "vysvetleni": "Bakterie jsou prokaryota, jádro nemají." },
        { "typ": "open", "otazka": "Popiš fáze mitózy.", "odpoved": "Profáze, metafáze, anafáze, telofáze." },
        { "typ": "flashcard", "otazka": "Hardyho–Weinbergova rovnice?", "odpoved": "$p^2 + 2pq + q^2 = 1$" }
      ]
    }
  ]
}`;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const IMAGE_KEYS = new Set(['obrazky', 'obrazek', 'obrazekPopis']);
/** Pole verze 3, která prompt „Jen text“ (verze 2) nepoužívá. */
const V3_KEYS = new Set(['styl', 'stylZduvodneni', 'lekce', 'stranka']);

function stripImages(value: Json): Json {
  if (typeof value === 'string') {
    return value
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/(\n\s*){3,}/g, '\n\n')
      .trim();
  }
  if (Array.isArray(value)) return value.map(stripImages);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => !IMAGE_KEYS.has(k) && !V3_KEYS.has(k))
        .map(([k, v]) => [k, k === 'verze' ? 2 : stripImages(v)]),
    );
  }
  return value;
}

/**
 * Ukázka pro prompt „Jen text (JSON)“: stejná ukázka ve verzi 2 – bez polí obrazky, obrazek,
 * obrazekPopis, bez stylu a bez obrázků v Markdownu. Odvozená kódem, aby ukázky byly vždy ve shodě.
 * Karta, jejíž otázka bez obrázku nedává smysl („…na obrázku?“), se vynechá.
 */
function deriveTextSample(): string {
  const parsed = JSON.parse(SAMPLE_IMPORT_JSON) as Json;
  const stripped = stripImages(parsed) as { okruhy: { karty?: { otazka: string }[] }[] };
  for (const t of stripped.okruhy) t.karty = t.karty?.filter((k) => !/na obrázku/i.test(k.otazka));
  return JSON.stringify(stripped, null, 2);
}

export const TEXT_SAMPLE_JSON = deriveTextSample();

/**
 * Ukázka učebnice (formát verze 3 s lekcemi, zadání v3 sekce 4.2) – prompt „Učebnice (lekce)“,
 * Nápověda a testy. Obsahuje všechny typy bloků a kartu navázanou na lekci.
 */
export const LESSON_SAMPLE_JSON = String.raw`{
  "verze": 3,
  "predmet": "Biologie",
  "styl": "porozumeni",
  "stylZduvodneni": "Buněčné procesy na sebe logicky navazují, většina jde odvodit z toho, k čemu buňka energii potřebuje.",
  "okruhy": [
    {
      "nazev": "Buňka",
      "obrazky": [
        { "soubor": "obrazky/mitochondrie.svg", "popis": "Řez mitochondrií s vnitřní membránou zvrásněnou do krist", "zdroj": "Přednáška 2, str. 6" }
      ],
      "lekce": [
        {
          "id": "bio-bunka-l1",
          "nazev": "Proč buňka potřebuje mitochondrie",
          "cil": ["vysvětlit, k čemu buňka potřebuje ATP", "odvodit, proč mají kristy velký povrch"],
          "predpoklady": [],
          "navaznosti": ["bio-bunka-l2"],
          "proc": "Začínáme energií – bez ní nedává smysl nic dalšího, co buňka dělá.",
          "minuty": 12,
          "obtiznost": 1,
          "zdroj": "Přednáška 2, str. 4–7",
          "stranky": [
            {
              "id": "energie",
              "nadpis": "Buňka je továrna, která potřebuje proud",
              "bloky": [
                { "typ": "odhadni", "id": "odhad-atp", "otazka": "Co myslíš – kde v buňce vzniká nejvíc energie a proč zrovna tam?", "odhaleni": "Většina ATP vzniká v mitochondriích, protože tam probíhá dýchací řetězec." },
                { "typ": "text", "obsah": "Každá činnost buňky stojí energii. Platidlem je **ATP**.\n\n![Řez mitochondrií](obrazky/mitochondrie.svg)" },
                { "typ": "proc", "id": "proc-kristy", "otazka": "Proč je vnitřní membrána zvrásněná?", "odpoved": "Enzymy dýchacího řetězce sedí v membráně. Čím větší plocha, tím víc se jich vejde a tím víc ATP vznikne." },
                { "typ": "hacek", "obsah": "*Kristy* znamená hřebínky – přesně tak záhyby na řezu vypadají." }
              ]
            },
            {
              "id": "overeni",
              "nadpis": "Ověř si to",
              "bloky": [
                { "typ": "kontrola", "id": "kontrola-1", "druh": "mcq", "otazka": "Svalová buňka potřebuje hodně energie. Co u ní čekáš?", "moznosti": ["Málo mitochondrií", "Hodně mitochondrií", "Žádné ribozomy"], "spravna": 1, "vysvetleni": "Víc práce = víc ATP = víc mitochondrií.", "povinna": true },
                { "typ": "kontrola", "id": "kontrola-2", "druh": "truefalse", "otazka": "Hladký váček by vyrobil stejně ATP jako mitochondrie s kristami.", "spravna": false, "vysvetleni": "Menší plocha membrány = méně enzymů = méně ATP." },
                { "typ": "vlastnimi-slovy", "id": "vlastni-1", "zadani": "Vysvětli kamarádovi, proč mitochondrie nemůže být hladký váček.", "vzor": "Protože plocha membrány omezuje, kolik enzymů dýchacího řetězce se do ní vejde – a tím i kolik ATP vznikne." },
                { "typ": "kroky", "id": "kroky-plocha", "nadpis": "Kolikrát víc plochy dají kristy?", "zadani": "Váček o povrchu 10 µm² se zvrásní do krist.", "kroky": [
                  { "obsah": "Plocha bez krist: $S_0 = 10\\,\\mu m^2$", "proc": "To je výchozí stav pro porovnání." },
                  { "obsah": "Kristy zvětší plochu pětkrát: $S = 5 S_0 = 50\\,\\mu m^2$", "proc": "Údaj z přednášky – zvrásnění zvětší plochu asi 5×." }
                ] },
                { "typ": "rozbal", "nadpis": "Odkud se vzaly mitochondrie?", "obsah": "Endosymbiotická teorie: kdysi to byly samostatné bakterie, které pohltila větší buňka." },
                { "typ": "pomucka", "obsah": "**Mito = motor** buňky." }
              ]
            },
            {
              "id": "shrnuti",
              "nadpis": "Shrnutí",
              "bloky": [
                { "typ": "shrnuti", "body": ["ATP je platidlo energie buňky.", "Víc plochy membrány = víc ATP."] },
                { "typ": "pojmy", "pojmy": [
                  { "pojem": "ATP", "vyznam": "molekula, která nese energii", "stranka": "energie" },
                  { "pojem": "kristy", "vyznam": "záhyby vnitřní membrány mitochondrie", "stranka": "energie" }
                ] }
              ]
            }
          ]
        },
        {
          "id": "bio-bunka-l2",
          "nazev": "Buněčné dýchání",
          "cil": ["popsat, odkud se bere energie na výrobu ATP"],
          "predpoklady": ["bio-bunka-l1"],
          "proc": "Navazuje na mitochondrie – teď už víme, kde ATP vzniká, zbývá zjistit z čeho.",
          "stranky": [
            { "id": "glukoza", "nadpis": "Z cukru energie", "bloky": [{ "typ": "text", "obsah": "Glukóza se postupně rozkládá a uvolněná energie se ukládá do ATP." }] }
          ]
        }
      ],
      "karty": [
        { "id": "bio-bunka-10", "typ": "flashcard", "otazka": "Proč má svalová buňka víc mitochondrií než tuková?", "odpoved": "Spotřebuje víc ATP, a ten vzniká v mitochondriích.", "vysvetleni": "Logika: víc práce → víc energie → víc mitochondrií. Viz lekce „Proč buňka potřebuje mitochondrie“.", "lekce": "bio-bunka-l1", "stranka": "energie" },
        { "id": "bio-bunka-11", "typ": "mcq", "otazka": "Co se stane s výrobou ATP, když se kristy poškodí a membrána se vyhladí?", "moznosti": ["Vzroste", "Klesne", "Nezmění se"], "spravna": 1, "vysvetleni": "Menší plocha → méně enzymů dýchacího řetězce → méně ATP.", "lekce": "bio-bunka-l1", "stranka": "overeni" }
      ]
    }
  ]
}`;
