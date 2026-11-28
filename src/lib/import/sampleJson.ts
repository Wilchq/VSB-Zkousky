/** Ukázkový JSON ze zadání – zobrazuje se v Nápovědě, je součástí promptu pro AI a slouží v testech. */
export const SAMPLE_IMPORT_JSON = `{
  "verze": 1,
  "predmet": "Biologie",
  "okruhy": [
    {
      "nazev": "Buňka",
      "poznamky": [
        { "nadpis": "Stavba buňky", "obsah": "## Organely\\n- **Mitochondrie** – buněčné dýchání\\n- **Chloroplast** – fotosyntéza" }
      ],
      "karty": [
        { "typ": "flashcard", "otazka": "Co je mitochondrie?", "odpoved": "Organela zajišťující buněčné dýchání.", "stitky": ["organely"] },
        { "typ": "mcq", "otazka": "Kde probíhá fotosyntéza?", "moznosti": ["Mitochondrie", "Chloroplast", "Ribozom", "Golgiho aparát"], "spravna": 1, "vysvetleni": "Fotosyntéza probíhá v chloroplastech." },
        { "typ": "truefalse", "otazka": "Bakterie mají buněčné jádro.", "spravna": false, "vysvetleni": "Bakterie jsou prokaryota, jádro nemají." },
        { "typ": "open", "otazka": "Popiš fáze mitózy.", "odpoved": "Profáze, metafáze, anafáze, telofáze." },
        { "typ": "flashcard", "otazka": "Hardyho–Weinbergova rovnice?", "odpoved": "$p^2 + 2pq + q^2 = 1$" }
      ]
    }
  ]
}`;
