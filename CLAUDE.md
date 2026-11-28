# CLAUDE.md – konvence projektu VSB-Zkoušky

Webová aplikace na učení ke zkouškám (spaced repetition, kvízy, zkušební testy).
Celé zadání: `docs/zadani.md` – při pochybnostech vždy platí zadání.

- Repozitář: `Wilchq/VSB-Zkousky` → nasazení na `https://wilchq.github.io/VSB-Zkousky/`
- `base` ve `vite.config.ts`: `/VSB-Zkousky/`
- Hosting: GitHub Pages přes GitHub Actions (`.github/workflows/deploy.yml`), push do `main` = nasazení.
  Pull requesty do `main` workflow jen kontroluje (bez nasazení).
- Postup práce: vývoj ve větvi, po každém milníku pull request do `main`, který slučuje uživatel.
- Žádný backend. Všechna data jsou v IndexedDB (Dexie) v prohlížeči uživatele.

## Technologie

Vite + React + TypeScript (strict), Tailwind CSS v4 (`@tailwindcss/vite`, dark mode přes třídu `.dark`
na `<html>`), React Router (`HashRouter`), Zustand, Dexie, zod, react-markdown + remark-gfm +
remark-math + rehype-katex (KaTeX načítat dynamicky), papaparse, vite-plugin-pwa,
`@fontsource-variable/inter` (do `src/assets/fonts/` zkopírované jen latinské subsety kvůli
velikosti offline cache), lucide-react (ikony), Vitest, ESLint.

## Příkazy

| Příkaz | Co dělá |
|---|---|
| `npm run dev` | vývojový server |
| `npm run build` | produkční build (musí projít bez chyb **i varování**) |
| `npm run preview` | náhled buildu (test offline/PWA) |
| `npm test` | Vitest (jednorázově) |
| `npm run typecheck` | `tsc` bez výstupu |
| `npm run lint` | ESLint, nulová tolerance varování |
| `npm run validate:content` | kontrola souborů v `content/` |

Před každým pushem: `typecheck`, `lint`, `test`, `validate:content`, `build`.

## Struktura složek

```
src/
  lib/          čistá logika bez Reactu a Dexie (srs, queue, import/{schema,parse,merge}, csv,
                backup, stats, studyDay, grading, plural, normalize, shuffle, format)
  db/           schéma Dexie (verzované, db.ts), repozitáře (repo/*.ts, testy s fake-indexeddb),
                reaktivní dotazy pro UI (hooks.ts – useLiveQuery)
  store/        Zustand (nastavení, běžící sezení)
  components/   znovupoužitelné komponenty (Card, RatingButtons, Markdown, Heatmap, Modal, …);
                styles.ts = sdílené třídy tlačítek a polí, actions.ts = UI akce (dialog + DB + toast)
  pages/        stránky podle routů (lazy loaded přes React.lazy)
  data/         ukázková data (předmět „Ukázka – Biologie“)
content/        studijní materiály v repozitáři (JSON, jeden soubor = jeden předmět)
scripts/        validate-content.ts
docs/           zadani.md
public/         ikony, statické soubory
```

## Pravidla kódu

- Identifikátory v kódu **anglicky**; česky jen texty v UI a klíče importního formátu (`predmet`, `okruhy`, …).
- Žádné `any` (`@typescript-eslint/no-explicit-any` = error), žádné `@ts-ignore` / `@ts-expect-error`.
- `lib/` jsou čisté funkce: žádný React, žádná Dexie, **žádné `Date.now()` / `new Date()` uvnitř** –
  čas se předává parametrem. Každá funkce v `lib/` má testy.
- Typy entit jako discriminated union podle `type` (karty).
- Import: nejdřív čistá funkce vytvoří **plán sloučení** (`lib/import/merge.ts`), ten se zobrazí v náhledu
  a teprve pak se zapíše do DB v jedné transakci (`db/repo/import.ts`). Import nikdy nic nemaže.
  Zod schéma importu je jedno (`lib/import/schema.ts`) – používá ho import, hromadné přidání,
  `validate:content` i synchronizace `content/` (`db/repo/contentSync.ts`).
- Hlavní balíček hlídej: zod, papaparse, ukázková data a KaTeX se načítají líně (dynamický import).
- **Dexie schéma se nikdy nemění na místě.** Každá změna = nová `db.version(n).stores(...).upgrade(...)`
  a zvýšení `SCHEMA_VERSION` (`lib/schemaVersion.ts`) + migrace záloh v `lib/backup.ts`. Aktualizace nesmí smazat data.
- Studijní den začíná v `dayStartHour` (výchozí 4:00) – pro frontu, série, heatmapu a statistiky
  vždy používat `lib/studyDay`, nikdy kalendářní datum přímo.
- Čeština: tvary podle čísla jen přes `lib/plural` (`Intl.PluralRules('cs')`), data/čísla přes
  `Intl.DateTimeFormat('cs-CZ')` / `Intl.NumberFormat('cs-CZ')`.
- Přístupnost: viditelný focus, `aria-label` u ikonových tlačítek, vlastní modal místo `window.confirm`
  (`confirmDialog()` ze `store/dialog`, oznámení přes `toast()` ze `store/toast`).
- Markdown vždy přes komponentu `<Markdown>` (líně načítá react-markdown + KaTeX).
- Sezení učení (opakování, kvíz, test) běží ve `FocusLayout` bez navigace; stav se po každé odpovědi
  ukládá do `ActiveRun`. Aktuální čas v obsluhách událostí přes `currentTime()` (`components/clock.ts`).
- Barvy předmětů jen z palety (`src/lib/palette.ts`), nikdy libovolná barva.
- Velikost balíčků řešit lazy loadingem, **nezvyšovat** `chunkSizeWarningLimit`.
- Commity česky, konvenční prefix: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`.

## Formát importu (verze 1)

```json
{
  "verze": 1,
  "predmet": "Biologie",
  "okruhy": [
    {
      "nazev": "Buňka",
      "poznamky": [{ "id": "bio-bunka-p1", "nadpis": "Stavba buňky", "obsah": "## Organely\n- ..." }],
      "karty": [
        { "id": "bio-bunka-1", "typ": "flashcard", "otazka": "Co je mitochondrie?", "odpoved": "…", "stitky": ["organely"] },
        { "id": "bio-bunka-2", "typ": "mcq", "otazka": "…", "moznosti": ["A", "B", "C", "D"], "spravna": 1, "vysvetleni": "…" },
        { "id": "bio-bunka-3", "typ": "truefalse", "otazka": "Tvrzení…", "spravna": false, "vysvetleni": "…" },
        { "id": "bio-bunka-4", "typ": "open", "otazka": "…", "odpoved": "vzorová odpověď" }
      ]
    }
  ]
}
```

- `typ`: `flashcard` | `mcq` | `truefalse` | `open`.
- `flashcard`, `open`: povinné `odpoved`. `mcq`: `moznosti` (2–6 unikátních neprázdných) + `spravna`
  (index od 0). `truefalse`: `spravna` = `true`/`false`. `vysvetleni`, `stitky` volitelné.
- Markdown a KaTeX (`$…$`, `$$…$$`) ve všech textových polích.
- **Každé zpětné lomítko v JSON zdvojit** (`\\frac`, `\\sqrt`), nový řádek = `\n`.
- `id`: `[a-z0-9-]+`; v importu z chatu volitelné, **v `content/` povinné a unikátní napříč všemi soubory**.

## Jak přidat nový studijní materiál do `content/`

1. **Převeď poznámky uživatele do formátu výše** – jeden soubor na předmět, např. `content/biologie.json`.
   Pokud soubor předmětu už existuje, **doplň** do něj (nové okruhy / karty), nevytvářej nový.
   Používej jen informace z poznámek. Poměr typů zhruba 50 % flashcard, 25 % mcq, 15 % truefalse,
   10 % open; u mcq střídej pozici správné odpovědi; u mcq a truefalse vždy `vysvetleni`.
2. **`id` ve tvaru `zkratka-predmetu-okruh-cislo`**, např. `bio-bunka-1`, `bio-bunka-2`,
   poznámky `bio-bunka-p1`. Jen malá písmena bez diakritiky, číslice a pomlčky.
   Nová karta dostane další volné číslo v okruhu.
3. **Nikdy neměň existující `id`** – podle něj aplikace páruje karty a drží postup učení.
   Opravit text karty je v pořádku, `id` zůstává. Karty ze souboru nemaž bez výslovného přání
   (aplikace je stejně nesmaže automaticky).
4. **Spusť `npm run validate:content`** a oprav všechny chyby.
5. **Commit a push** (např. `content: biologie – okruh Genetika`). Po nasazení aplikace při startu
   obsah sloučí a ukáže toast s počtem nových karet.

Upozornění: repozitář je veřejný, obsah `content/` uvidí kdokoli.
