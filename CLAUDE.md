# CLAUDE.md – konvence projektu VSB-Zkoušky

Webová aplikace na učení ke zkouškám (učebnice s lekcemi, spaced repetition, kvízy, zkušební testy,
studijní balíčky s obrázky) a kurzy vlastních témat postavené z webových zdrojů.

- **Zadání:** `docs/zadani.md` (v1), `docs/zadani-v2.md` (v2 – verze pro počítač, studijní balíčky,
  obrázky, záloha ZIP, dokončení MVP) a `docs/zadani-v3.md` (v3 – Učebnice: lekce, cesta učení, čtečka,
  otázky na porozumění, editor lekcí, styl předmětu). **Když si odporují, platí novější verze.**
- **Hlavní zásada obsahu (v3):** vysvětlovat logiku a odvození, ne sepisovat fakta – pořadí
  proč → intuice / příklad → přesná definice. Platí pro prompty, ukázková data i texty v aplikaci.
- Postup tvorby studijních balíčků (prompt, formát, skripty, cesty A/B/C): **`docs/balicek.md`**.
- Aplikace je **primárně pro počítač** (1280–1920 px, Chrome/Edge/Firefox); mobil musí zůstat použitelný.

- Repozitář: `Wilchq/VSB-Zkousky` → nasazení na `https://wilchq.github.io/VSB-Zkousky/`
- `base` ve `vite.config.ts`: `/VSB-Zkousky/`
- Hosting: GitHub Pages přes GitHub Actions (`.github/workflows/deploy.yml`), push do `main` = nasazení.
  Pull requesty do `main` workflow jen kontroluje (bez nasazení).
- Postup práce: vývoj ve větvi, po každém milníku pull request do `main`, který slučuje uživatel.
- Žádný backend. Všechna data jsou v IndexedDB (Dexie) v prohlížeči uživatele.

## Technologie

Vite + React + TypeScript (strict), Tailwind CSS v4 (`@tailwindcss/vite`, dark mode přes třídu `.dark`
na `<html>`), React Router (`HashRouter`), Zustand, Dexie, zod, react-markdown + remark-gfm +
remark-math + rehype-katex (KaTeX načítat dynamicky), papaparse, `fflate` (ZIP – jen líně na importu
a při záloze), vite-plugin-pwa,
`@fontsource-variable/inter` (do `src/assets/fonts/` zkopírované jen latinské subsety kvůli
velikosti offline cache), lucide-react (ikony), highlight.js (jen `lib/core` + líně jednotlivé gramatiky),
Vitest, ESLint.

## Příkazy

| Příkaz | Co dělá |
|---|---|
| `npm run dev` | vývojový server |
| `npm run build` | produkční build (musí projít bez chyb **i varování**) |
| `npm run preview` | náhled buildu (test offline/PWA) |
| `npm test` | Vitest (jednorázově) |
| `npm run typecheck` | `tsc` bez výstupu |
| `npm run lint` | ESLint, nulová tolerance varování |
| `npm run validate:content` | kontrola `content/*.json` i balíčků-složek `content/<název>/` (obrázky, limity) |
| `npm run balicek:check -- <složka nebo .zip>` | kontrola studijního balíčku stejnými pravidly jako aplikace |
| `npm run balicek:pack -- <složka>` | kontrola + zabalení do `balicky/<název>.zip` |

Před každým pushem: `typecheck`, `lint`, `test`, `validate:content`, `build`.

## Struktura složek

```
src/
  lib/          čistá logika bez Reactu a Dexie (srs, queue, import/{schema,parse,merge}, csv,
                backup, stats, studyDay, grading, plural, normalize, shuffle, format, cloze,
                toc, script = skripta: obsah přes okruhy a pozice čtení, markdownCallouts / markdownCloze = boxy a {{…}},
                recall = režim Zakrýt a Umím / Ještě ne, scriptRework = Přepracovat do nové podoby, codeLanguage = jazyk bloku kódu);
                lib/course/ = kurzy (url = odkazy jen http(s), zdroj „Název – URL“; kind = oddělení od předmětů;
                prompt = Nový kurz a Doplnit modul);
                lib/lesson/ = cesta učení, stránky čtečky, bloky a odpovědi, odhad času,
                graf předpokladů, kontrola a úpravy v editoru (path, pages, blocks, estimate,
                graph, book, validate, edit);
                lib/map/ = myšlenková mapa (graph = typy a skládání, skeleton = kostra ze struktury,
                layout = strom / radiální rozvržení, query = sousedé, hledání, karty, „na zkoušku“, geometry)
  db/           schéma Dexie (verzované, db.ts), repozitáře (repo/*.ts, testy s fake-indexeddb),
                reaktivní dotazy pro UI (hooks.ts – useLiveQuery)
  store/        Zustand (nastavení, běžící sezení)
  components/   znovupoužitelné komponenty (Card, RatingButtons, Markdown, Heatmap, Modal, …);
                styles.ts = sdílené třídy tlačítek a polí, actions.ts = UI akce (dialog + DB + toast);
                components/reader/ = čtečka lekce a bloky (LessonReader, BlockView, ExplainDialog …),
                components/lessonEditor/ = formuláře editoru lekce, components/book/ = učebnice
  pages/        stránky podle routů (lazy loaded přes React.lazy)
  data/         ukázková data (předmět „Ukázka – Biologie“, ukázkové lekce, vlastní SVG obrázky)
content/        studijní materiály v repozitáři: `*.json` nebo složky `<název>/balicek.json + obrazky/`
scripts/        validate-content.ts, balicek-check.ts, balicek-pack.ts
docs/           zadani.md, zadani-v2.md, balicek.md
public/         ikony, statické soubory
materialy/      (mimo git) podklady pro lokální zpracování přes Claude Code – cesta B
balicky/        (mimo git) rozpracované a zabalené balíčky – cesta B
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
  `validate:content` i synchronizace `content/` (`db/repo/contentSync.ts`). Balíček (ZIP / složka)
  čte `lib/import/package.ts` (`readPackage` – stejně v aplikaci, `validate:content` i `balicek:check`),
  obrázky připraví `db/repo/packageImport.ts`, plán sloučení přepíše cesty na `obrazek:<id>` před porovnáním.
- Prompty pro AI jsou v `lib/import/prompt.ts` (balíček s obrázky, učebnice, skripta z prezentace, jen text); ukázky v `sampleJson.ts`
  (`SAMPLE_IMPORT_JSON` verze 3, `LESSON_SAMPLE_JSON` s lekcí se všemi bloky), textová ukázka (verze 2)
  se odvozuje kódem.
- Lekce: čtečka i editor se načítají líně. Odpovědi na bloky jsou v `blockResponses` pod `id` bloku
  (proto interaktivní bloky mají id). Karty s `lessonId` jdou do fronty až po dočtení / uvolnění lekce.
  Lekce se nezamykají – aplikace jen doporučuje pořadí podle předpokladů (bez kruhů, `lib/lesson/graph`).
- Skripta (`pages/ScriptPage.tsx`, route `book/:subjectId/skripta`): všechny poznámky předmětu za sebou,
  okruhy podle `order` (prázdné vynechat), poznámky podle `compareScriptNotes` (importované podle id s čísly,
  ruční podle názvu – stejně i čtení okruhu). Obsah a kotvy jen z `lib/script.ts` (`buildScript`, `scriptToc`).
  Volba „Lekce | Skripta“ = `Subject.bookView`, poslední sekce = `Subject.scriptPosition` (nepovinná neindexovaná
  pole, bez migrace). Markdown poznámek se vykresluje líně (IntersectionObserver s předstihem + v nečinnosti okno
  poznámek kolem místa čtení), skok z obsahu poznámku vynutí, před tiskem (`beforeprint`) se vykreslí vše.
  Plynulost: vykreslené poznámky mají `content-visibility: auto` (`.script-note-body`), aktuální sekce je mimo stav
  stránky (překresluje se jen obsah vlevo), sekce jsou `memo`, aktuální sekce se hledá půlením, rozměry obrázků
  se načtou předem (`primeImageMeta`). `MarkdownRenderer` výstup memoizuje – nikdy v něm nevytvářet komponenty
  při každém renderu (obrázky by se odpojily a ztratily výšku). Prvky, které se nemají tisknout, mají `print:hidden`.
  Prompt „Skripta z prezentace“ (`SCRIPT_PROMPT`, pravidla psaní `SCRIPT_WRITING_RULES`) je text od uživatele – neměnit bez jeho přání.
- **Kurzy**: kurz = `Subject` s `kind: 'course'` (předmět `kind: 'subject'`, index od DB v5) a údaji v `Subject.course`
  (`variant`, `description`, `goals`, `sources`, `inReview`) – neindexované pole předmětu, maže se a zálohuje s ním.
  Import verze 4: objekt `kurz` v kořeni = soubor je kurz (`buildMergePlan` → `plan.subject.kind`, `plan.course`
  přes `mergeCourseInfo`: varianta/popis/cíle podle souboru, zdroje sjednocené podle URL, `inReview` zůstane).
  Shoda názvu kurzu s předmětem (i se zvoleným cílem jiného druhu) = chyba v plánu, `applyMergePlan` ji odmítne.
  Blok `ukol` = model `task` (`prompt`, `hint?`, `solution`), odpověď `kind: 'task'` se sebehodnocením, je známkovaný.
  Odkazy: v Markdownu jen http(s) (`urlTransform` → `safeLinkUrl`, jinak text), vždy `target="_blank" rel="noopener noreferrer"`;
  pole „zdroj“ vykresluj přes `<SourceText>` (`parseSourceLink`). Zdroj s jinou adresou než http(s) je chyba importu.
  Bloky kódu: `pre` v rendereru → `CodeBlock` (popisek jazyka, Kopírovat s `data-hl-ignore`, zvýraznění přes
  `components/codeHighlight.ts` – každý jazyk z `CODE_LANGUAGES` je vlastní chunk; nový jazyk = položka v `LOADERS`).
  Kód se nikdy nespouští. Ukázkový kurz `data/sampleCourse.ts` se načítá přes plán sloučení (`loadSampleCourse`).
  Oddělení od předmětů jen přes `lib/course/kind.ts` (`onlySubjects`, `onlyCourses`, `inScope`, `inDailyReview`):
  `useSubjects()` / `useBooks()` / `useSubjectOverviews()` vrací jen předměty, kurzy `useCourseBooks()`; test jen předměty,
  kvíz a Učit se `'all'`. Kurz s `inReview: false` nejde do společné fronty, ve frontě kurzu (`?subject=`) ano.
  Stránky `pages/CoursesPage` (`/courses`), `NewCoursePage` (`/courses/new`, koncept v localStorage přes
  `normalizeCourseForm`), `CourseDetailPage` (`/courses/:courseId`); `/book/:id` a `/subjects/:id` kurz přesměrují.
  Cesta lekcí je sdílená `components/book/LessonPath`. Prompt „Nový kurz“ = `COURSE_PROMPT_TEMPLATE` (`lib/course/prompt.ts`)
  – text od uživatele, neměnit bez jeho přání; „Doplnit modul“ = `buildModulePrompt` z `loadCourseOutline`.
  Ctrl+V na stránkách kurzů → `usePasteToImport` → `usePendingImport.text` → Import.
- **Myšlenková mapa** (`pages/MapPage.tsx`, route `book/:subjectId/mapa`, líně; v Učebnici volba „Lekce | Skripta | Mapa“,
  u kurzu tlačítko Mapa). Kostra se **vždy počítá** ze struktury (`buildSkeleton`, `lib/map/skeleton.ts`): předmět → okruhy
  → lekce (+ pojmy z bloků `pojmy`) a poznámky (+ nadpisy ##), vazby „předpoklad“ mezi lekcemi. Id uzlů kostry jsou odvozená
  (`a:s:`, `a:t:`, `a:l:`, `a:n:`, `a:h:<noteId>:<slug>`, `a:p:<subjectId>:<slug>`, vazby `autoEdgeId`). Uložené jsou jen
  řádky v `mapNodes` / `mapEdges` (DB v6): úprava kostry pod stejným id (`origin: 'auto'`, text, pozice, `deleted` = skryto)
  a celé uzly / vazby `import` | `manual`. Skládá `composeMap` – kostra se přepočítá s obsahem a úpravy nepřepíše.
  Typy vazeb `MapEdgeType` (contains, leadsTo, prerequisite, example, contrast, related); popisky jen z `EDGE_TYPE_LABELS`,
  barvy a čáry z `components/map/edgeStyle.ts`. Rozvržení je vlastní čistá funkce (`layoutMap`, bez knihovny), uložená
  pozice má přednost (`resolvePositions`), „Srovnat znovu“ = `resetMapPositions`. Každá úprava v `db/repo/map.ts` vrací
  `MapUndo` (stav řádků před změnou) → toast „Vrátit“ = `undoMapChange`. Smazání předmětu / okruhu maže jeho mapu,
  smazání lekce / poznámky smaže jen úpravy jejích uzlů kostry a u ručních uzlů zruší odkaz (`unlinkMapContent`
  v `db/repo/content.ts` – v kaskádových transakcích jen přímé dotazy, vnořené async pomocníky způsobí PrematureCommitError).
  Plátno = SVG (`components/map/MapCanvas`), uzly i vazby `memo`, barva skupiny přes `.subject-color` + `groupColors`.
  Odkaz na výklad: lekce → `lessonUrl` (stránka = index + 2), poznámka → skripta `?sekce=<kotva>` (`scriptSectionAnchor`).
  Volby zobrazení (strom/radiálně, sbalené větve) v localStorage `map:<subjectId>`; od 120 uzlů se lekce a poznámky sbalí.
  Import verze 5 (`mapa` v kořeni): odkazy na obsah jen z `lib/map/refs.ts` (`predmet`, `okruh:`, `lekce:`, `poznamka:`, `pojem:`),
  plán `buildMapImportPlan` (`lib/map/importPlan.ts`) páruje uzly podle `sourceKey` = id ze souboru, vazby `z>do:typ`;
  odkazy se dohledají až v `applyMergePlan` po zápisu obsahu (`mapRefIndex`), nedohledané = varování. Import nikdy
  nemaže, nemění ruční uzly ani x/y. Soubor jen s mapou (`okruhy` prázdné) doplní existující předmět / kurz.
  „Nechat Clauda propojit“ = `buildMapPrompt(buildMapOutline(…))` (`lib/import/prompt.ts`, `lib/map/outline.ts`, načítat líně),
  šablona `MAP_PROMPT_TEMPLATE` je i v Nápovědě (`?tab=mapa`). Režimy stránky: `explore` | `path` (`lib/map/path.ts` –
  nejkratší cesta, při shodě bez kořene a s méně „obsahuje“, `describePath`) | `assemble` (`AssembleView`) | `recall`
  (`RecallPanel`, `maskedIds`); cvičení v `lib/map/exercise.ts` (větev ≤ 24 uzlů), výsledky v `mapResults` (skóre 0–1,
  `studyDay`). Export PNG / SVG / tisk přes `components/map/exportMap.ts` (`standaloneSvg` vepíše vypočtené styly,
  prvky `data-export-skip` vynechá). Ukázková mapa `data/sampleMap.ts` se načítá plánem sloučení v `loadSampleData`.
- **Zvýrazňování** (skripta i čtení okruhu): data zvlášť od Markdownu v tabulce `highlights` (DB v4), poznámka se nikdy
  nemění. Ukotvení jako W3C TextQuoteSelector: `noteId` + `exact` + `prefix`/`suffix` (32 znaků) + `start` jako nápověda,
  hledání je čistá funkce `anchorSelector` (`lib/anchor.ts`: přesná shoda podle kontextu a vzdálenosti → shoda bez
  ohledu na mezery → nový text mezi zachovaným kontextem → `null`). `placeHighlights` (`lib/highlights.ts`) vrací
  změny k uložení: posunutý citát přepíše selektor, nenalezený dostane `lost` – **nikdy se nemaže**, ukáže se v panelu
  „Zvýraznění, která už nesedí“ (smazat / `lostIgnored`). Text pro ukotvení skládá `components/highlights/dom.ts`
  z vykresleného DOM (vzorec KaTeX = jeden úsek s TeX zdrojem, výběr uvnitř se rozšíří na celý vzorec; mezi bloky
  oddělovač) – pro vytvoření i ukotvení vždy stejně. Kreslí se přes CSS Custom Highlight API (`::highlight(hl-<barva>)`,
  registr `components/highlights/registry.ts`), DOM se nemění; bez API náhradní obdélníky. `HighlightLayer` obaluje
  `<Markdown>`, ukotvuje až po vykreslení rendereru (`data-md-ready`) a po každé změně DOM. Lišta, nabídka a panel
  se načítají líně (`HighlightTools`). Barvy s pevným významem jen z `HIGHLIGHT_COLORS`. Mazání poznámky / okruhu /
  předmětu maže zvýraznění i `sectionMarks` ve stejné transakci (`deleteNoteMarks`).
- **Vymezení na zkoušku** (skripta): priority sekcí v `sectionMarks` (`exam` | `minor` | `skip`), sekce = poznámka
  (`slug` '') nebo nadpis ##/###. Sekce, ukotvení (slug, při přejmenování pořadí, jinak `lost` – nemaže se), dědění
  a souhrn jsou v `lib/sections.ts`. Renderer s `headingIdPrefix` obalí nadpisy do `<section data-sec-line>`
  (`lib/markdownSections.ts`, text se nemění); `SectionDecorations` jim nastaví `data-own` / `data-eff` / `data-open`
  (CSS: pruh, sbalení, filtr `script-filter-exam`) a přidá volbu priority na okraj – Markdown se znovu nevykresluje.
  Sekce poznámek v `ScriptPage` jsou `memo` s porovnáním priorit podle podpisu (`NoteMarks.sig`). Filtr „Jen zvýrazněné“
  = `HighlightedList` (nadpis sekce u zvýraznění = `Highlight.heading`, doplní ho `HighlightLayer`), skok na zvýraznění
  přes `scrollToHighlight` (poznámku nejdřív vykreslí). „Udělat kartu“ otevře `cards/new?answer=…&back=…`
  (editor karty bere `question`, `answer`, `source`, `back`, `backLabel`; `back` jen interní cesta).
- **Boxy a `{{…}}` v Markdownu** (všude, kde je `<Markdown>`): rehype pluginy v `MarkdownRenderer` v pořadí
  `rehypeCallouts` (`lib/markdownCallouts.ts` – citace začínající `[!typ]` → `aside.md-callout[data-callout]`, typy jen
  z `CALLOUT_TYPES`: kostka, definice, priklad, nesplest, pomucka, pozor; neznámý typ = citace), `rehypeCloze`
  (`lib/markdownCloze.ts` – `{{odpověď}}` / `{{odpověď::nápověda}}` → `span.md-cloze[data-hint]`, ne v kódu a vzorcích),
  KaTeX, sekce. Popisek boxu má `data-hl-ignore`. Barvy boxů jen v `index.css` (`--c` podle typu, světlé i `.dark`, tisk).
- **Režim Zakrýt** (skripta, čtení okruhu, lekce): stav `store/cover.ts`, klávesa Z `useCoverShortcut`, tlačítko `CoverToggle`.
  `CoverLayer` jen přidává atributy (`data-cover`, `data-revealed`, `tabindex`, `role`) – Markdown se znovu nevykresluje,
  zvýraznění zůstanou. Co zakrýt určuje `coverStrategy` (`lib/recall.ts`): `{{…}}`, jinak tučné pojmy a sloupce tabulek
  kromě prvního (`COVER_SELECTORS`). **Umím / Ještě ne** = tabulka `sectionStates` (DB v7, `db/repo/sectionStates.ts`),
  jednotky `recallUnits` (## nadpisy, jinak ###, jinak celá poznámka), ukotvení jako priority (`anchorSectionRows`
  v `lib/sections.ts`, `placeSectionStates`), tlačítka vkládá `RecallDecorations` portálem; souhrn `recallSummary`
  (jen sekce na zkoušku, pokud nějaké jsou), filtr „Jen ještě neumím“. Mazání poznámky maže i `sectionStates`.
- **Přepracovat do nové podoby** (okruh ve skriptech): `ReworkDialog` (líně) → `buildReworkPrompt` (`lib/scriptRework.ts`,
  pravidla `SCRIPT_WRITING_RULES` sdílená se „Skripta z prezentace“, id poznámky = `sourceKey ?? id`). Plán sloučení
  páruje ruční poznámku i podle vlastního id (zůstane ruční). `applyMergePlan` při změně obsahu uloží `Note.previousContent`
  / `previousAt` (přepínač „Původní znění“, `components/script/PreviousVersion.tsx`; `imageRefs` počítá i obrázky
  původního znění). Náhled importu odhadne ztracená zvýraznění (`estimateLostHighlights`).
- Doplňovačka (`ClozeCard`, `lib/cloze.ts`): `question` = celý text s mezerami, `clozeIndex` = zkoušená mezera (od 1).
  Import ji rozepíše na kartu na mezeru (`importCardToContents`, klíč `id#n`), editor ukládá celou skupinu
  (`saveClozeGroup`), sourozenci (stejný text v okruhu) nejdou ve frontě po sobě (`spreadSiblings`).
  Pro zobrazení otázky karty vždy `cardFront(card)`, ne `card.question`.
- Hlavní balíček hlídej: zod, papaparse, fflate, ukázková data a KaTeX se načítají líně (dynamický import).
- Rozvržení: přehledové stránky až `max-w-6xl` s mřížkou, text poznámek max ~72 znaků, sezení učení
  vycentrované s kartou ~760–860 px. Ikonová tlačítka mají `title` i `aria-label`, klikatelné prvky stav při najetí.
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
- **Obrázky** (od milníku B): metadata v `images`, data v `imageBlobs` (`ArrayBuffer` + MIME, ne `Blob`),
  náhledy v `imageThumbs`, galerie okruhu v `topicImages`. Id obrázku = SHA-256 obsahu (deduplikace).
  V Markdownu a v `card.image` se na obrázek odkazuje `obrazek:<id>`. `Card.imageRefs` a `Note.imageRefs`
  se přepočítávají při každém uložení přes `collectImageRefs` (`lib/images.ts`). Po smazání čehokoli
  se ve stejné transakci smažou obrázky, na které už nic neodkazuje. Dekódování, převod a hash obrázků
  jsou za rozhraním, které jde v testech nahradit. SVG zobrazovat vždy jen přes `<img>`.
- Velikost balíčků řešit lazy loadingem, **nezvyšovat** `chunkSizeWarningLimit`.
- Commity česky, konvenční prefix: `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`.

## Formát importu (verze 1–5)

Verze 2 = verze 1 + volitelná pole pro obrázky a zdroje (`zadani-v2.md`, sekce 4.3–4.4). Verze 1 se dál
přijímá beze změny. Ukázka verze 1:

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

- `typ`: `flashcard` | `mcq` | `truefalse` | `open` (+ `doplnovacka` od verze 3).
- `flashcard`, `open`: povinné `odpoved`. `mcq`: `moznosti` (2–6 unikátních neprázdných) + `spravna`
  (index od 0). `truefalse`: `spravna` = `true`/`false`. `vysvetleni`, `stitky` volitelné.
- Markdown a KaTeX (`$…$`, `$$…$$`) ve všech textových polích.
- **Každé zpětné lomítko v JSON zdvojit** (`\\frac`, `\\sqrt`), nový řádek = `\n`.
- `id`: `[a-z0-9-]+`; v importu z chatu volitelné, **v `content/` povinné a unikátní napříč všemi soubory**.

Nová pole verze 2 (`"verze": 2`):

| Pole | Kde | Pravidlo |
|---|---|---|
| `obrazky` | okruh | galerie `[{ soubor, popis, zdroj? }]` |
| `soubor` | galerie | `obrazky/<název>.<webp\|png\|jpg\|jpeg\|svg>`, název `[a-z0-9_-]`, v okruhu unikátní |
| `popis` | galerie | povinný, neprázdný (popisek i alt) |
| `zdroj` | galerie, poznámka, karta | volitelné, např. „Přednáška 3, str. 12“ |
| `obrazek` | karta | cesta k obrázku u otázky |
| `obrazekPopis` | karta | alt obrázku karty – **nesmí prozradit odpověď** |

- Obrázky v Markdownu: `![popis](obrazky/soubor.webp)`. Každá odkazovaná cesta musí v balíčku existovat.
- JSON s odkazy na obrázky vložený jako text (bez ZIPu) = chyba „importuj celý balíček .zip“.

Verze 3 (`"verze": 3`, `zadani-v3.md` sekce 4) = verze 2 + styl a lekce:

| Pole | Kde | Pravidlo |
|---|---|---|
| `styl`, `stylZduvodneni` | kořen (styl i lekce) | `porozumeni` \| `pamet` \| `mix` |
| `lekce` | okruh | `[{ id, nazev, cil, predpoklady?, navaznosti?, proc?, minuty?, obtiznost?, styl?, zdroj?, stranky }]` |
| `stranky` | lekce | `[{ id, nadpis?, bloky }]`, 1–30 stránek |
| `bloky` | stránka | `text`, `odhadni`, `proc`, `kontrola`, `vlastnimi-slovy`, `kroky`, `rozbal`, `pomucka`, `hacek`, `shrnuti`, `pojmy` |
| `lekce`, `stranka` | karta | vazba karty na lekci a stránku s výkladem |
| `typ: "doplnovacka"`, `text` | karta | doplňovačka: `{{odpověď}}` / `{{odpověď::nápověda}}`, každá mezera = karta |

Ukázka se všemi bloky: `LESSON_SAMPLE_JSON` (`lib/import/sampleJson.ts`), prompt „Učebnice (lekce)“.

Verze 4 (`"verze": 4`) = verze 3 + kurz (`docs/balicek.md`, sekce Formát verze 4):

| Pole | Kde | Pravidlo |
|---|---|---|
| `kurz` | kořen | `{ varianta, popis, cil: [1–10], zdroje: [{ nazev, url, popis? }] (1–30) }` – soubor založí / doplní kurz |
| `url` | zdroj kurzu | jen celá adresa `https://…` |
| `typ: "ukol"` | blok | `id`, `zadani`, `reseni` (Markdown), `napoveda?` |
| `zdroj` | lekce, karta, poznámka, galerie | text, `https://…` nebo `Název – https://…` (odkaz); jiné schéma = chyba |

Verze 5 (`"verze": 5`) = verze 4 + myšlenková mapa (`docs/balicek.md`, sekce Formát verze 5):

| Pole | Kde | Pravidlo |
|---|---|---|
| `mapa` | kořen | `{ uzly: [{ id, nazev, popis?, skupina?, odkaz? }] (≤ 300), vazby: [{ z, do, typ, popis? }] (≤ 800) }` |
| `okruhy` | kořen | ve verzi 5 s mapou může být prázdné / chybět – soubor jen doplní mapu předmětu |
| `typ` | vazba | `obsahuje`, `vede-k`, `predpoklad`, `priklad`, `protiklad`, `souvisi` |
| odkazy | `z`, `do`, `skupina`, `odkaz` | `predmet`, `okruh:<slug>`, `lekce:<id>[#stránka]`, `poznamka:<id>[#slug]`, `pojem:<slug>` |

## Studijní balíček (ZIP)

```
biologie-prednaska-02.zip
├── balicek.json      (formát verze 2)
└── obrazky/          (webp/png/jpg/svg)
```

Limity: ZIP ≤ 200 MB, ≤ 500 obrázků, obrázek ≤ 10 MB. Typ obrázku se ověřuje podle obsahu.
Velké rastry (> 2000 px nebo > 1,5 MB) se převedou na WebP. Tři cesty (zadání v2, 4.1):
**A** Claude v chatu → ZIP → import v aplikaci; **B** Claude Code lokálně v `materialy/` → `balicky/`;
**C** Claude Code do `content/` (jen vlastní texty, repozitář je veřejný).

### Cesta B – lokální zpracování přes Claude Code (nic z toho necommitovat)

1. Podklady jsou v `materialy/<předmět>/` (PDF, prezentace, fotky – vše mimo git).
2. Balíček připrav ve složce `balicky/<předmet>-<tema>/` (`balicek.json` + `obrazky/`) **přesně podle
   promptu „Balíček s obrázky“** (`lib/import/prompt.ts`, zadání v2 sekce 4.10 a v3 sekce 9.2), nebo pro výklad
   ke čtení podle promptu **„Učebnice (lekce)“** (v3 sekce 9.3): okruhy podle kapitol,
   poznámky vlastními slovy, jen užitečné obrázky (WebP, ≤ 1600 px), karty v poměru 50/25/15/10,
   karta s obrázkem jen když obrázek neprozradí odpověď, nic si nevymýšlet, zdvojená zpětná lomítka.
3. `npm run balicek:check -- balicky/<název>` a oprav všechny chyby.
4. `npm run balicek:pack -- balicky/<název>` → `balicky/<název>.zip`, ten uživatel přetáhne do aplikace.

## Jak přidat nový studijní materiál do `content/` (cesta C)

**Jen vlastní texty uživatele.** Texty a obrázky převzaté z přednášek do `content/` nepatří
(repozitář je veřejný, autorská práva) – pro ně je cesta A nebo B. Kromě `content/*.json` jde použít
i složku `content/<název>/balicek.json` + `content/<název>/obrazky/` (jen vlastní obrázky).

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
