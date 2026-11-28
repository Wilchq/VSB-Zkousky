# Úkol: Webová aplikace na učení ke zkouškám

Jsi zkušený frontend vývojář. Postav mi webovou aplikaci, přes kterou se budu učit do školy na zkoušky. Aplikace bude v GitHub repozitáři a poběží zdarma na GitHub Pages. Celé rozhraní bude v češtině.

**Hlavní cíl:** vložím do aplikace studijní materiály (poznámky, otázky, kartičky). Aplikace mě pak naučí látku pomocí opakování v rozestupech (spaced repetition), kvízů a zkušebních testů a bude mi ukazovat, jak jsem připravený na konkrétní zkoušku. Materiály si budu generovat přes Clauda – buď v chatu (zkopíruju JSON a vložím ho do aplikace), nebo přes Claude Code přímo do repozitáře (složka `content/`).

---

## 0. Než začneš

1. Ulož toto zadání do repozitáře jako `docs/zadani.md`.
2. Vytvoř `CLAUDE.md` s konvencemi projektu: struktura složek, pravidla kódu, příkazy (`dev`, `build`, `test`, `typecheck`, `lint`, `validate:content`), formát importu a **postup, jak přidat nový studijní materiál do `content/`** (viz sekce 6). Každá další session vychází z tohoto souboru.
3. Uživatelské jméno a název repozitáře zjisti z `git remote get-url origin`. Pokud remote není nastavený, zeptej se mě. `base` ve `vite.config.ts`: když se repozitář jmenuje `<username>.github.io`, je `base` `/`, jinak `/<název-repozitáře>/`.
4. **Než začneš psát kód, ukaž mi plán:** strukturu složek, hlavní komponenty, schéma Dexie a pořadí milníků. Počkej na moje schválení.

---

## 1. Technologie

- **Vite + React + TypeScript** – `strict: true`, žádné `any` (ESLint pravidlo `@typescript-eslint/no-explicit-any` jako chyba).
- **Tailwind CSS v4** přes `@tailwindcss/vite`. Tmavý režim s ručním přepínačem: `@custom-variant dark (&:where(.dark, .dark *));`, třída `.dark` na `<html>`, malý inline skript v `index.html`, aby motiv při načtení neproblikl.
- **React Router s `HashRouter`** (kvůli GitHub Pages).
- **Zustand** na stav aplikace (nastavení, běžící sezení).
- **Dexie.js (IndexedDB)** na ukládání dat. Žádný backend, žádné přihlašování. Schéma **verzuj** (`db.version(n).stores(...).upgrade(...)`) – každá změna schématu je nová verze s migrací, aktualizace aplikace nikdy nesmí smazat moje data.
- **zod** – jedno sdílené schéma pro import, validaci obsahu v `content/` a pro zálohy.
- **react-markdown + remark-gfm + remark-math + rehype-katex** – Markdown a vzorce v poznámkách **i v kartách** (otázka, odpověď, možnosti, vysvětlení).
- **papaparse** na CSV.
- **Grafy**: vlastní jednoduché SVG komponenty (heatmapa, sloupcový graf), žádná těžká knihovna.
- **vite-plugin-pwa** – instalace na mobil a offline režim.
- **Písmo** hostované přímo v aplikaci (např. `@fontsource-variable/inter`) s podporou české diakritiky – žádné Google Fonts z CDN (kvůli offline).
- **Vitest** na testy.
- **GitHub Actions** na automatické nasazení.

---

## 2. Nasazení a PWA

### GitHub Actions (`.github/workflows/deploy.yml`)
- Spouští se při pushi do `main` a ručně (`workflow_dispatch`).
- Kroky: `npm ci` → `typecheck` → `lint` → `test` → `validate:content` → `build` → `actions/upload-pages-artifact` → `actions/deploy-pages`.
- Když cokoli selže, nic se nenasadí.
- V README popiš jediný ruční krok: **Settings → Pages → Source = „GitHub Actions“**.

### PWA
- Manifest: `name`, `short_name`, `lang: "cs"`, `display: "standalone"`, `start_url` a `scope` odpovídající `base`, `theme_color` a `background_color` pro světlý režim.
- Vygeneruj ikony: 192×192, 512×512, 512×512 maskable a `apple-touch-icon` 180×180 (např. z jednoduché SVG ikony přes `@vite-pwa/assets-generator`). Doplň meta tagy pro iOS.
- `workbox.globPatterns`: `**/*.{js,css,html,ico,png,svg,woff2,json}` – musí se přednačíst i fonty KaTeXu, jinak vzorce offline nebudou fungovat.
- `registerType: 'prompt'` – při nové verzi zobraz lištu „Je k dispozici nová verze“ s tlačítkem „Aktualizovat“.
- Po prvním spuštění zavolej `navigator.storage.persist()`.

### Build
- `npm run build` musí projít bez chyb a varování.
- Velikost balíčků řeš **lazy loadingem stránek** (`React.lazy`) a dynamickým importem KaTeXu – **nezvyšuj** `chunkSizeWarningLimit`.

---

## 3. Ukládání dat, záloha a obnova

- Data jsou jen v tomto zařízení a prohlížeči. V Nastavení to srozumitelně vysvětli a přidej upozornění pro iPhone: „Nainstaluj si aplikaci na plochu. Safari může smazat data webu, který 7 dní neotevřeš, a nainstalovaná aplikace má jiné úložiště než Safari.“
- V Nastavení zobraz využití úložiště (`navigator.storage.estimate()`) a jestli je úložiště trvalé (`navigator.storage.persisted()`).
- **Připomínka zálohy:** pokud mám vlastní data a poslední export je starší než 7 dní (nebo žádný není), ukaž na nástěnce nenápadnou lištu s tlačítkem „Zálohovat“.
- **Export zálohy:** jeden JSON soubor `studijni-zaloha-YYYY-MM-DD.json` s poli `format: "studijni-zaloha"`, `verzeSchematu`, `exportovano` a obsahem všech tabulek včetně nastavení a postupu učení.
- **Obnova ze zálohy:** validace přes zod → náhled (počty předmětů, karet, záznamů) → potvrzení → **automaticky stáhni zálohu aktuálního stavu** → nahraď všechna data obsahem zálohy (v jedné transakci). Starší verze schématu v záloze se při obnově převedou migrací.

---

## 4. Datový model

Identifikátory v kódu anglicky, česky jen texty v UI a klíče v importním formátu. Data ukládej v Dexie; typy jako discriminated union podle `type`.

- **Subject (předmět)**: `id`, `name`, `color` (klíč z palety, viz Design), `examDate?` (YYYY-MM-DD), `examNote?`, `isSample` (ukázková data), `createdAt`.
- **Topic (okruh)**: `id`, `subjectId`, `name`, `order`.
- **Note (poznámka)**: `id`, `topicId`, `title`, `content` (Markdown), `sourceKey?`, `updatedAt`.
- **Card (karta)**: `id`, `topicId`, `type` (`flashcard` | `mcq` | `truefalse` | `open`), `question`, `explanation?`, `tags: string[]`, `starred: boolean` (pro fázi 2), `sourceKey?`, `createdAt`, `updatedAt`, a podle typu:
  - `flashcard`, `open`: `answer`
  - `mcq`: `options: string[]`, `correctIndex: number`
  - `truefalse`: `correctBool: boolean`
- **ReviewState (stav opakování, 1 na kartu)**: `cardId`, `ease` (výchozí 2,5), `intervalDays` (vypočítaný interval **před** zkrácením kvůli zkoušce), `reps`, `lapses`, `dueDay` (studijní den YYYY-MM-DD), `lastReviewedAt?`, `state` (`new` | `learning` | `review`).
- **ReviewLog (záznam odpovědi)**: `id`, `cardId`, `topicId`, `subjectId`, `timestamp`, `studyDay`, `mode` (`srs` | `quiz` | `exam`), `rating?` (1–4, jen `srs`), `correct: boolean`, `wasNew: boolean`, `durationMs`.
- **StudySession (studijní sezení)**: `id`, `mode`, `subjectId?`, `startedAt`, `endedAt`, `cardsReviewed`, `correctCount`.
- **ExamAttempt (pokus o zkušební test)**: `id`, `subjectId`, `startedAt`, `finishedAt`, `timeLimitMin`, `questionCount`, `correctCount`, `percent`, `grade`, `answers: { cardId, correct }[]`.
- **ActiveRun (rozpracované sezení/kvíz/test)**: `id`, `kind`, `state` (serializovaný stav), `updatedAt`.
- **ContentSync (synchronizace obsahu z repozitáře)**: `fileKey`, `hash`, `syncedAt`.
- **Settings**: `theme` (`light` | `dark` | `system`, výchozí `system`), `newCardsPerDay` (20), `maxReviewsPerDay` (200), `dayStartHour` (4), `gradeScale` (viz Zkušební test), `defaultExamMinutes` (30), `defaultExamQuestions` (20), `lastBackupAt?`.

### Definice stavů karty
- **nová** – ještě nikdy opakovaná,
- **rozpracovaná** – aspoň jednou opakovaná, `intervalDays < 7`,
- **naučená („umím“)** – `intervalDays ≥ 7`.

**Připravenost na předmět** = počet naučených karet / počet všech karet předmětu × 100 (zaokrouhleně).

### Studijní den
Den začíná v `dayStartHour` místního času (výchozí 4:00), takže učení po půlnoci se počítá ještě do předchozího dne. Používej to pro frontu, série dní, heatmapu i statistiky.

---

## 5. Algoritmus opakování (`lib/srs`)

SM-2 ve variantě se čtyřmi tlačítky (podobně jako Anki). Čisté funkce bez závislosti na Reactu a Dexie, čas se předává parametrem (žádné `Date.now()` uvnitř).

**Ease:** začíná na 2,5. Znovu −0,20, Těžké −0,15, Dobré beze změny, Snadné +0,15. Minimum 1,3.

**Intervaly (I = předchozí `intervalDays`):**

| Stav karty | Znovu | Těžké | Dobré | Snadné |
|---|---|---|---|---|
| nová / po chybě (`reps = 0`) | znovu v tomto sezení | 1 d | 1 d | 4 d |
| `reps = 1` | chyba | 3 d | 6 d | 8 d |
| `reps ≥ 2` | chyba | max(I+1, round(I × 1,2)) | max(I+1, round(I × ease)) | max(I+1, round(I × ease × 1,3)) |

- **Chyba (Znovu)** u opakované karty: `reps = 0`, `lapses + 1`, ease −0,20, karta se vrátí do aktuálního sezení (zařaď ji asi o 3 karty dál, případně na konec). Až ji pak ohodnotím jinak než Znovu, naplánuje se podle prvního řádku tabulky.
- Po úspěchu `reps + 1`. Maximální interval 365 dní.
- **Datum zkoušky:** pokud má předmět budoucí datum zkoušky, `dueDay` se zkrátí tak, aby karta přišla nejpozději den před zkouškou (minimálně zítra). `intervalDays` se ukládá **nezkrácený** – zkrácení nesmí shodit karty ze stavu „naučená“.
- **Náhled pod tlačítky** počítá stejná funkce. Formát: „dnes“, „1 d“ … „13 d“, „3 týd.“, „2 měs.“, „1 r.“.

### Denní fronta (`lib/queue`)
- Nejdřív karty k opakování (`dueDay ≤ dnes`), seřazené podle `dueDay`, nejvýše `maxReviewsPerDay`.
- Potom nové karty: nejvýše `newCardsPerDay` minus počet nových karet, které jsem dnes už začal (z `ReviewLog.wasNew`). Pořadí podle pořadí okruhů a data vytvoření karty.
- Na nástěnce „k opakování dnes“ = karty k opakování + dnes dostupné nové karty.

### Chování typů karet v opakování
- **flashcard**: otázka → otočení (mezerník / Enter / klepnutí) → odpověď → hodnocení 1–4.
- **open**: stejně jako flashcard; před otočením můžu volitelně napsat vlastní odpověď, zobrazí se vedle správné.
- **mcq**: možnosti zobrazené v **náhodném pořadí** (při každém zobrazení jiném). Po výběru se ukáže správnost a vysvětlení. Špatná odpověď = automaticky Znovu (tlačítko „Pokračovat“). Správná odpověď → vyberu Těžké / Dobré / Snadné (Enter = Dobré).
- **truefalse**: tlačítka Pravda / Nepravda, dál stejně jako mcq.
- Klávesy: před odpovědí čísla 1–9 vybírají možnost, po odpovědi 1–4 hodnotí.
- **Vrátit poslední hodnocení** (tlačítko „Zpět“ v sezení) – obnoví předchozí stav karty a smaže poslední záznam. Na mobilu se snadno ukliknu.

---

## 6. Import, formát a obsah v repozitáři

### Formát JSON (verze 1)

Formát musí zůstat jednoduchý, protože ho bude generovat AI.

```json
{
  "verze": 1,
  "predmet": "Biologie",
  "okruhy": [
    {
      "nazev": "Buňka",
      "poznamky": [
        { "nadpis": "Stavba buňky", "obsah": "## Organely\n- **Mitochondrie** – buněčné dýchání\n- **Chloroplast** – fotosyntéza" }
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
}
```

### Pravidla formátu

| Pole | Kde | Pravidlo |
|---|---|---|
| `verze` | kořen | povinné, číslo `1` |
| `predmet` | kořen | povinné, neprázdný text |
| `okruhy` | kořen | povinné, aspoň 1 okruh |
| `nazev` | okruh | povinné |
| `poznamky`, `karty` | okruh | volitelné (výchozí prázdné) |
| `nadpis`, `obsah` | poznámka | povinné; `obsah` je Markdown |
| `id` | poznámka, karta | v importu volitelné, v `content/` povinné; `[a-z0-9-]+`, unikátní |
| `typ` | karta | `flashcard` \| `mcq` \| `truefalse` \| `open` |
| `otazka` | karta | povinné u všech typů |
| `odpoved` | karta | povinné u `flashcard` a `open` |
| `moznosti` | karta | povinné u `mcq`, 2–6 neprázdných a unikátních položek |
| `spravna` | karta | `mcq`: celé číslo od 0 (index v `moznosti`); `truefalse`: `true` / `false` |
| `vysvetleni`, `stitky` | karta | volitelné u všech typů |

- Markdown a KaTeX (`$…$` v řádku, `$$…$$` jako blok) fungují ve všech textových polích.
- **V JSON musí být každé zpětné lomítko zdvojené** (`\\frac`, `\\sqrt`) a nový řádek se píše jako `\n`.
- Převod do modelu: `spravna` u mcq → `correctIndex`, `spravna` u truefalse → `correctBool`, `odpoved` → `answer` atd.

### Jak import funguje
- **Vstup:** nahrání souboru (`.json`, `.csv`) **nebo vložení textu** do pole „Vlož JSON“ a tlačítko „Vložit ze schránky“ (kde to prohlížeč umí).
- **Před parsováním vyčisti vstup:** odstraň obalení ```` ```json … ``` ```` a text před první `{` a za poslední `}` – AI to tam často přidá.
- **Validace přes zod** s českými hláškami a **přesným místem chyby**, např. „Okruh 2 („Buňka“), karta 5: typ „mcq“ vyžaduje pole „moznosti“.“ Zobraz všechny chyby najednou, ne jen první.
  - **Chyby** import zablokují.
  - **Varování** (neznámé pole, duplicitní otázka v souboru, `spravna` u mcq je ve všech kartách na stejné pozici) import nezablokují.
- **Náhled před uložením:** u každého okruhu, jestli je nový nebo existující, a počty: nové karty / aktualizované / beze změny, nové a aktualizované poznámky. Seznam karet jde rozbalit.
- **Slučování:**
  - Předmět a okruh se páruje podle názvu – bez ohledu na velikost písmen a mezery na okrajích či vícenásobné mezery, diakritika se rozlišuje. Existující se nevytváří znovu.
  - Karta se páruje podle `id` (uloženého jako `sourceKey`), a když chybí, podle normalizovaného textu otázky v rámci okruhu. Poznámka podle `id`, jinak podle nadpisu.
  - Spárovaná karta se aktualizuje a **zachová si postup v opakování, záznamy i hvězdičku**.
  - Import **nikdy nic nemaže**. Celý import proběhne v jedné transakci.
- Po importu shrnutí a tlačítko „Začít se učit“.

### CSV
- Před importem vyberu (nebo vytvořím) předmět a okruh.
- Oddělovač `;`, automaticky rozpoznej i `,` a tabulátor. První řádek je hlavička, pokud odpovídá `otázka;odpověď` (s diakritikou i bez). Uvozovky podle RFC 4180.
- Volitelný 3. sloupec = vysvětlení. Všechny řádky jsou typu `flashcard`.
- Kódování: zkus UTF-8. Když text obsahuje znak `�`, dekóduj ho jako `windows-1250` (český Excel) a oznam mi to.

### Hromadné přidávání karet
V okruhu textové pole, jedna karta na řádek ve tvaru `otázka ; odpověď` (stejný parser jako CSV), se živým náhledem počtu karet. Druhá záložka: vložit JSON jen s polem `karty`.

### Obsah v repozitáři (`content/`)
- Složka `content/` v kořeni repozitáře, jeden JSON soubor na předmět (např. `content/biologie.json`), stejný formát, ale **`id` je povinné** u každé karty a poznámky a musí být unikátní napříč všemi soubory.
- Skript `npm run validate:content` (`scripts/validate-content.ts`, stejné zod schéma) zkontroluje všechny soubory a vypíše české chyby. Běží i v CI.
- Aplikace soubory načítá přes `import.meta.glob('/content/*.json')` (mimo hlavní balíček). Při startu porovná hash každého souboru s `ContentSync`, a když se změnil, sloučí ho stejně jako import (podle `id`) a ukáže toast, např. „Přidáno 12 nových karet do předmětu Biologie“.
- Karty, které ze souboru zmizely, se automaticky nemažou. V Nastavení ukaž jejich počet s možností je smazat.
- Do `CLAUDE.md` napiš postup pro přidání materiálu: (1) převést moje poznámky do formátu, (2) `id` ve tvaru `zkratka-predmetu-okruh-cislo`, (3) **nikdy neměnit existující `id`**, (4) spustit `npm run validate:content`, (5) commit a push.
- Na začátku nech složku prázdnou (jen `.gitkeep`). Ukázková data do ní nepatří.

### Stránka „Nápověda k importu“
- Formát s tabulkou pravidel a ukázkou, výrazné upozornění na zdvojená zpětná lomítka.
- Tlačítka „Zkopírovat prompt pro AI“ a „Zkopírovat ukázkový JSON“ (Clipboard API se záložním řešením).
- Krátký popis obou cest: vložení z chatu a `content/` přes Claude Code.
- **Prompt pro AI** (vlož ho do aplikace přesně takto, na konec doplň celý ukázkový JSON):

```text
Z mých poznámek níže vytvoř studijní materiál pro mou aplikaci na učení.
Odpověz POUZE platným JSON objektem v uvedeném formátu, bez jakéhokoli dalšího textu.

Pravidla:
- Piš česky. "verze" je vždy 1, "predmet" je: [NÁZEV PŘEDMĚTU].
- Rozděl látku do okruhů podle témat v poznámkách.
- Ke každému okruhu přidej 1–3 stručné poznámky v Markdownu (shrnutí) a karty.
- Typy karet:
  - "flashcard": "otazka" + krátká "odpoved"
  - "mcq": "otazka", "moznosti" (4 možnosti), "spravna" = index správné možnosti od 0, "vysvetleni"
  - "truefalse": "otazka" je tvrzení, "spravna" = true nebo false, "vysvetleni"
  - "open": "otazka" + vzorová "odpoved"
- Poměr zhruba 50 % flashcard, 25 % mcq, 15 % truefalse, 10 % open.
- Jedna karta = jedna myšlenka. Odpovědi stručné a přesné.
- U mcq střídej pozici správné odpovědi a špatné možnosti dělej věrohodné.
- U truefalse ať je zhruba polovina tvrzení nepravdivých.
- Ke každé kartě mcq a truefalse přidej vysvětlení (1–2 věty).
- Používej jen informace z mých poznámek, nic si nevymýšlej.
- Vzorce piš v LaTeXu mezi $…$ a KAŽDÉ zpětné lomítko zdvoj (\\frac, \\sqrt), jinak JSON nebude platný. Nové řádky v textu piš jako \n.
- Pole "id" nepoužívej.
- Když tě požádám o doplnění existující sady, vypiš jen nové karty, které v ní ještě nejsou.

Formát:
[UKÁZKOVÝ JSON]

Moje poznámky:
[SEM VLOŽ POZNÁMKY]
```

---

## 7. Funkce – fáze 1 (MVP)

### 7.1 Nástěnka
- Seznam předmětů: barva, název, odpočet do zkoušky („Zkouška za 12 dní“, „zítra“, „dnes“, „proběhla“), počet karet k opakování dnes, připravenost v % (ukazatel průběhu) a rozpad nové / rozpracované / naučené.
- Velké tlačítko **„Začít dnešní učení“** (všechny předměty) a menší tlačítko u každého předmětu.
- Aktuální série dní v řadě.
- Lišta připomínky zálohy (viz sekce 3).
- Prázdný stav: „Zatím nemáš žádné předměty“ + tlačítka „Načíst ukázková data“, „Importovat“, „Vytvořit předmět“.

### 7.2 Učit se (rozcestník)
- Dnešní opakování (vše / vybraný předmět), Kvíz, Zkušební test.
- Pokud existuje rozpracované sezení, kvíz nebo test: „Pokračovat“ / „Zahodit“.
- Na konci sezení shrnutí: počet karet, úspěšnost, čas, kolik zbývá na dnešek.

### 7.3 Předměty – správa obsahu
- Vytváření, úprava a mazání předmětů (barva z palety, datum a poznámka ke zkoušce), okruhů (řazení šipkami nahoru/dolů), poznámek a karet.
- Režim čtení poznámek okruhu (vykreslený Markdown + KaTeX).
- Editor poznámek: na mobilu přepínač Upravit / Náhled, na širší obrazovce vedle sebe.
- Editor karty s poli podle typu.
- Úprava karty zachová postup učení. Zvlášť nabídni „Resetovat postup karty“.
- Mazání vždy s potvrzením a s počty (např. „Smazat okruh Buňka a 24 karet?“), mazání je kaskádové.
- Hromadné přidávání karet (sekce 6).

### 7.4 Import a export
Viz sekce 3 a 6. Import je dostupný z nástěnky, z detailu předmětu i z Nastavení.

### 7.5 Kartičky se spaced repetition
Viz sekce 5. Velké písmo, plynulá animace otočení, pod každým hodnoticím tlačítkem interval do dalšího zobrazení.

### 7.6 Kvízový režim
- Vyberu předmět, okruhy (vícenásobný výběr), počet otázek a typy otázek.
- Karty typu `flashcard` se v kvízu chovají jako otevřená otázka.
- Otevřená otázka: napíšu odpověď, zobrazí se správná a sám vyhodnotím „Měl jsem pravdu“ / „Neměl jsem pravdu“.
- Po každé otázce se zobrazí vysvětlení.
- Na konci výsledek, seznam chyb s vysvětlením a tlačítko „Zopakovat jen chybné“.
- Kvíz **neovlivňuje plán opakování**, jen se zapisuje do `ReviewLog` (režim `quiz`).

### 7.7 Zkušební test (simulace zkoušky)
- Nastavení: předmět, okruhy (výchozí všechny), počet otázek (výchozí 20) a časový limit (výchozí 30 min).
- Otázky se vybírají náhodně a poměrně napříč okruhy (z každého okruhu aspoň jedna, pokud to počet dovolí).
- Během testu žádné nápovědy ani vysvětlení. Můžu se vracet k otázkám a označit si je „vrátit se“, mám přehled zodpovězených otázek.
- Časovač počítá podle skutečného času (časové značky, ne tiky `setInterval`), takže funguje i po uspání telefonu. Po vypršení se test automaticky odevzdá.
- Odevzdání s potvrzením a upozorněním na nezodpovězené otázky. Otevřené otázky (a flashcardy) po odevzdání sám vyhodnotím.
- Výsledek: %, známka, úspěšnost po okruzích, seznam chyb s vysvětlením. Uloží se jako `ExamAttempt`, v detailu předmětu je historie pokusů.
- **Výchozí stupnice** (upravitelná v Nastavení): 1 ≥ 90 %, 2 ≥ 75 %, 3 ≥ 60 %, 4 ≥ 45 %, jinak 5. Validace: hranice musí klesat.

### 7.8 Statistiky
- Filtr: všechny předměty / vybraný předmět.
- **Úspěšnost po okruzích** za posledních 30 dní ze všech režimů, seřazená od nejslabšího. Okruhy s méně než 5 odpověďmi označ „málo dat“.
- **Heatmapa** dní učení za posledních ~6 měsíců jako na GitHubu (5 odstínů podle počtu odpovědí). Klepnutí / najetí ukáže datum a počet, k dispozici je i textová alternativa.
- **Série dní v řadě**: aktuální a nejdelší. Den se počítá, když jsem v něm odpověděl aspoň na 1 kartu (podle studijního dne).
- **Sloupcový graf** zopakovaných karet za posledních 30 dní.
- Historie zkušebních testů.

### 7.9 Nastavení
- Motiv: Světlý / Tmavý / Podle systému.
- Limit nových karet za den, maximum opakování za den, začátek studijního dne.
- Stupnice známek, výchozí délka a počet otázek zkušebního testu.
- Záloha a obnova, informace o úložišti, upozornění pro iPhone (sekce 3).
- Karty, které už nejsou v `content/` (sekce 6).
- Smazat ukázková data.
- Smazat všechna data – s potvrzením napsáním slova „SMAZAT“.
- Odkaz na Nápovědu k importu, verze aplikace.

### 7.10 Přerušení učení
Telefon se v MHD zamyká a prohlížeč zavírá karty. Stav rozpracovaného sezení, kvízu i testu ukládej po každé odpovědi do `ActiveRun` a při návratu nabídni „Pokračovat“. Hodnocení karet v opakování se ukládá hned.

---

## 8. Funkce – fáze 2 (až bude hotové MVP)

- **Studijní plán**: denní cíl = (nové + rozpracované karty) / počet dní do zkoušky, zaokrouhleno nahoru; zobrazený na nástěnce u předmětu.
- **Pomodoro časovač** zabudovaný do učení.
- **Vyhledávání** napříč poznámkami a kartami (bez ohledu na diakritiku a velikost písmen).
- **Hvězdička** u karty („tohle mi nejde“) a režim učení jen označených karet. Pole `starred` je v modelu už od MVP.
- **Rychlé opakování před zkouškou**: všechny karty okruhu bez ohledu na plán; plán opakování neovlivňuje, jen zapisuje statistiky.
- **Obrázky v kartách** uložené offline v databázi. V MVP fungují jen obrázky přes URL v Markdownu, a to pouze online.

---

## 9. Design a UX

### Celkový vzhled
- Čistý, moderní a klidný vzhled pro dlouhé učení bez únavy očí. Měkké neutrální pozadí (ne čistě bílá ani černá), hodně prostoru, šířka textu poznámek max. ~70 znaků.
- Světlý i tmavý režim, výchozí podle systému, ruční přepínač v Nastavení.
- Primárně pro mobil (učím se v MHD), ale pohodlné i na notebooku: na mobilu **spodní navigace** Nástěnka / Učit se / Předměty / Statistiky / Nastavení (ikona + popisek, respektuje `safe-area-inset-bottom`), od šířky ~1024 px boční navigace.

### Barvy předmětů
- Připravená **paleta ~10 barev**, každá ve variantě pro světlý a tmavý režim s ověřeným kontrastem (WCAG AA: 4,5 : 1 pro text, 3 : 1 pro prvky UI). Žádný libovolný výběr barvy.
- Barva předmětu se propisuje do UI: proužek na kartě předmětu, ukazatel průběhu, akcent v sezení učení.

### Učení
- Velké, dobře čitelné písmo na kartách (otázka aspoň 22–24 px na mobilu).
- Plynulá 3D animace otočení (~350 ms). Při `prefers-reduced-motion` jen prolnutí.
- Hodnoticí tlačítka dole na dosah palce, aspoň 48 px vysoká, barevně odlišená (Znovu / Těžké / Dobré / Snadné) **a vždy s textem**, ne jen barvou. Pod každým interval.
- Klávesnice: mezerník / Enter = otočit, 1–4 = hodnocení, 1–9 = výběr možnosti, Esc = ukončit sezení (s potvrzením).

### Čeština
- Správné tvary podle čísla přes `Intl.PluralRules('cs')` – „1 karta / 3 karty / 5 karet“, „1 den / 2 dny / 5 dní“. Napiš na to pomocnou funkci s testy.
- Data a čísla přes `Intl.DateTimeFormat('cs-CZ')` a `Intl.NumberFormat('cs-CZ')`. `<html lang="cs">`.

### Prázdné stavy
Vždy vysvětlení a akce, například:
- „Zatím nemáš žádné karty – importuj je nebo přidej ručně.“
- „Pro dnešek máš hotovo 🎉 Další karty přijdou zítra.“
- „Statistiky se objeví po prvním učení.“

### Přístupnost
Kontrast AA, viditelný focus, všechno ovladatelné klávesnicí, `aria-label` u tlačítek s ikonou, `aria-live` pro výsledek odpovědi a časovač testu (ohlašovat po minutách a v poslední minutě, ne každou sekundu). Potvrzovací dialogy jako vlastní přístupný modal, ne `window.confirm`.

---

## 10. Ukázková data

- Při prvním spuštění (prázdná databáze) nabídni načtení ukázkového předmětu – nenačítej ho automaticky.
- Předmět „Ukázka – Biologie“: 3 okruhy (např. Buňka, Genetika, Fotosyntéza), 1–2 poznámky na okruh, celkem ~20 karet všech typů, z toho aspoň 2 se vzorcem v KaTeXu. Datum zkoušky = dnes + 14 dní, aby byl vidět odpočet.
- Ukázková data mají příznak `isSample`. Tlačítko „Smazat ukázková data“ (na nástěnce a v Nastavení) smaže jen je i se vším navázaným (okruhy, poznámky, karty, stavy, záznamy).

---

## 11. Struktura kódu

```
src/
  lib/          čistá logika bez Reactu: srs, queue, import (schema, parse, merge), csv,
                backup, stats, studyDay, grading, plural, normalize, shuffle
  db/           schéma Dexie, migrace, repozitáře (přístup k datům)
  store/        Zustand (nastavení, běžící sezení)
  components/   znovupoužitelné komponenty (Card, RatingButtons, Markdown, Heatmap, …)
  pages/        stránky podle routů
  data/         ukázková data
content/        studijní materiály v repozitáři (JSON)
scripts/        validate-content.ts
docs/           zadani.md
```

- Logika importu: nejdřív čistá funkce vytvoří „plán sloučení“ (co se přidá a aktualizuje), teprve pak se plán zapíše do databáze. Plán se dá otestovat bez databáze a zároveň slouží pro náhled.
- Žádné `any`, žádné potlačování chyb TypeScriptu.

---

## 12. Testy (Vitest)

- **SRS:** každé hodnocení u nové karty, u `reps = 1` i `reps ≥ 2`; chyba a návrat; minimum ease 1,3; maximum 365 dní; zkrácení kvůli zkoušce (a že `intervalDays` zůstává nezkrácený); formát náhledu intervalů; hranice studijního dne ve 4:00.
- **Fronta:** limit nových karet za den, napřed opakování, karta „Znovu“ se vrátí do sezení.
- **Import:** ukázkový JSON projde; každý typ chyby dá českou hlášku se správnou cestou; odstranění ```` ```json ````; vzorec se zdvojenými lomítky; párování předmětů a okruhů podle normalizovaného názvu; párování karet podle `id` i podle otázky; zachování postupu; import nic nemaže.
- **CSV:** oddělovače `;`, `,` a tabulátor, rozpoznání hlavičky, uvozovky, kódování windows-1250.
- **Záloha:** export → obnova vrátí identická data; migrace starší verze zálohy.
- **Ostatní:** stupnice známek, české tvary čísel, výpočet série dní, připravenost.
- **validate:content** na testovacích souborech (platný, chybějící `id`, duplicitní `id`).

---

## 13. Jak postupovat

Stavěj po milnících. Po každé ucelené části udělej commit se srozumitelnou zprávou v češtině (např. `feat: algoritmus SM-2 s testy`). Na konci každého milníku spusť `typecheck`, `lint`, `test` a `build` (bez chyb a varování), pushni do `main` a krátce mi shrň, co je hotové.

1. **Kostra a nasazení:** Vite + TS + Tailwind + router + rozvržení s navigací + přepínač motivu + PWA + workflow. Pushni a **počkej, až potvrdím**, že prázdná aplikace běží na `https://<username>.github.io/<repozitář>/` a jde nainstalovat na mobil. (Předtím mi připomeň nastavení Settings → Pages → Source = GitHub Actions.)
2. **Databáze a správa obsahu:** model, migrace, CRUD předmětů, okruhů, poznámek a karet, Markdown + KaTeX, ukázková data.
3. **Import a export:** JSON, CSV, vložení textu, náhled, validace, slučování, záloha a obnova, Nápověda k importu, `content/` + `validate:content`.
4. **Kartičky:** SRS, denní fronta, sezení, vrácení hodnocení, rozpracované sezení.
5. **Kvíz a zkušební test.**
6. **Nástěnka, statistiky a Nastavení** (dokončení).
7. **Dokončení:** README, kontrola přístupnosti, test offline režimu (`npm run preview` + offline v DevTools), kontrola na šířce mobilu.

Když narazíš na rozhodnutí, které zadání neřeší a má vliv na to, jak budu aplikaci používat, zeptej se. Drobnosti rozhodni sám a zmiň je ve shrnutí milníku.

---

## 14. README.md (česky)

- Co aplikace umí.
- Spuštění lokálně (`npm install`, `npm run dev`), testy, build.
- Nasazení na GitHub Pages včetně ručního kroku v Settings → Pages.
- **Jak přidávat materiály**: (a) prompt z aplikace → Claude v chatu → vložit JSON; (b) přes Claude Code do `content/`. Upozornění: na bezplatném GitHub účtu je repozitář veřejný, takže obsah `content/` uvidí kdokoli.
- Formát importu s odkazem na Nápovědu v aplikaci.
- Kde jsou data uložená, proč zálohovat a upozornění pro iPhone.

---

## 15. Kritéria hotového MVP

- Aplikace běží na `https://<username>.github.io/<repozitář>/`, funguje offline (včetně vzorců) a jde nainstalovat na mobil.
- Umím vytvořit předmět, vložit JSON z chatu s Claudem, zkontrolovat náhled a naimportovat ho. Opakovaný import stejného souboru nevytvoří duplikáty.
- Materiál přidaný do `content/` a pushnutý do `main` se po aktualizaci objeví v aplikaci.
- Umím se učit kartičky se SM-2 (všechny 4 typy karet, denní limit, hodnocení klávesnicí), udělat kvíz i zkušební test se známkou a vidět statistiky.
- Data přežijí zavření prohlížeče i aktualizaci aplikace a jdou exportovat a obnovit ze zálohy.
- `typecheck`, `lint`, `test` a `build` projdou bez chyb a varování; CI nasazuje jen při zeleném buildu.
