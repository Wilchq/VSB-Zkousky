/** Ukázkový balíček (formát verze 2, zadání v2 sekce 4.3) – Nápověda, prompt „Balíček s obrázky“ a testy. */
export const SAMPLE_IMPORT_JSON = `{
  "verze": 2,
  "predmet": "Biologie",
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
        { "typ": "flashcard", "otazka": "Co je mitochondrie?", "odpoved": "Organela zajišťující buněčné dýchání.", "zdroj": "Přednáška 2, str. 5" },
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

function stripImages(value: Json): Json {
  if (typeof value === 'string') {
    return value
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/(\n\s*){3,}/g, '\n\n')
      .trim();
  }
  if (Array.isArray(value)) return value.map(stripImages);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).filter(([k]) => !IMAGE_KEYS.has(k)).map(([k, v]) => [k, stripImages(v)]));
  }
  return value;
}

/**
 * Ukázka pro prompt „Jen text (JSON)“: stejná ukázka bez polí obrazky, obrazek, obrazekPopis
 * a bez obrázků v Markdownu. Odvozená kódem, aby ukázky byly vždy ve shodě.
 * Karta, jejíž otázka bez obrázku nedává smysl („…na obrázku?“), se vynechá.
 */
function deriveTextSample(): string {
  const parsed = JSON.parse(SAMPLE_IMPORT_JSON) as Json;
  const stripped = stripImages(parsed) as { okruhy: { karty?: { otazka: string }[] }[] };
  for (const t of stripped.okruhy) t.karty = t.karty?.filter((k) => !/na obrázku/i.test(k.otazka));
  return JSON.stringify(stripped, null, 2);
}

export const TEXT_SAMPLE_JSON = deriveTextSample();
