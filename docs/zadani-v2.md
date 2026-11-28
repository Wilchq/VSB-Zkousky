# Zadání v2: VŠB Zkoušky – verze pro počítač, studijní balíčky s obrázky a dokončení MVP

Toto zadání navazuje na `docs/zadani.md` (dál „zadání v1“). Milníky 1–5 ze zadání v1 jsou hotové a sloučené v `main`.

- **Co zadání v2 výslovně nemění, platí dál podle zadání v1 a `CLAUDE.md`.**
- Když si zadání v1 a v2 odporují, platí v2.
- Fáze 2 ze zadání v1 (studijní plán, pomodoro, vyhledávání, hvězdička, rychlé opakování) zůstává na později. Obrázky v kartách se z fáze 2 přesouvají sem.

---

## 0. Než začneš

1. Ulož toto zadání jako `docs/zadani-v2.md`. `docs/zadani.md` nech beze změny.
2. Projdi kód a spusť `typecheck`, `lint`, `test`, `validate:content` a `build`. Ověř, že stav odpovídá sekci 1. Pokud něco nesedí, napiš mi to dřív, než začneš.
3. Uprav `CLAUDE.md`: odkaz na obě zadání, formát importu verze 2, studijní balíčky, obrázky, postup zpracování materiálů (sekce 4.10), nové příkazy a tabulky.
4. **Ukaž mi plán milníků A–F (sekce 9) včetně změn schématu Dexie a počkej na schválení.**
5. Postup práce zůstává: vývoj ve větvi, po každém milníku pull request do `main`, slučuju já.

---

## 1. Současný stav (hotové – neměnit bez důvodu)

Ověřeno 28. 11. 2026 na `main`: 34 souborů testů / 175 testů prochází, `build` bez chyb a varování.

- **Kostra:** Vite + React 19 + TypeScript (strict), Tailwind v4 (třída `.dark`), `HashRouter`, Zustand, Dexie (schéma verze 1), PWA (`registerType: 'prompt'`), CI (pull requesty se kontrolují, z `main` se nasazuje), `base` `/VSB-Zkousky/`.
- **Správa obsahu:** předměty, okruhy, poznámky, karty, editor poznámek s náhledem, režim čtení, hromadné přidání karet.
- **Import:** JSON verze 1, CSV a vložení textu, náhled, validace s českými hláškami, plán sloučení (`lib/import/*`), zápis v transakci (`db/repo/import.ts`). Nápověda k importu s promptem (`lib/import/prompt.ts`).
- **Obsah z repozitáře:** `content/*.json`, synchronizace (`db/contentFiles.ts`, `db/repo/contentSync.ts`), `validate:content`.
- **Data:** záloha a obnova (JSON), připomínka zálohy, informace o úložišti, smazání všech dat, ukázková data.
- **Učení:** kartičky SM-2, denní fronta, vrácení hodnocení, rozpracované sezení (`ActiveRun`), kvíz, zkušební test, historie testů v detailu předmětu.

### Nedokončené ze zadání v1
- **Statistiky** – stránka `StatsPage` je jen zástupná → sekce 7.1.
- **Nastavení učení a testu** – limity karet, začátek studijního dne, stupnice známek a výchozí délka a počet otázek testu jsou v modelu (`Settings`), ale chybí v UI → sekce 7.2.
- **Série dní na nástěnce** → sekce 7.3.
- **Plné README, kontrola přístupnosti a offline režimu** → milník F.

---

## 2. Co přináší v2 (přehled)

1. **Aplikace je primárně pro počítač** (sekce 3).
2. **Studijní balíčky:** Claude zpracuje moje materiály do jednoho souboru `.zip` (poznámky, karty a obrázky), který přetáhnu do aplikace (sekce 4).
3. **Obrázky k tématům** v poznámkách, u karet a v galerii okruhu (sekce 5).
4. **Záloha jako ZIP** včetně obrázků (sekce 6).
5. **Dokončení** statistik, nastavení a nástěnky (sekce 7).

---

## 3. Primárně pro počítač

Cíl je obrazovka 1280–1920 px v Chrome nebo Edge na Windows, Firefox musí fungovat také. Mobil zůstane použitelný (spodní navigace i PWA zůstávají), ale nic dalšího pro něj nepřidávej. Při rozhodování má přednost počítač.

### 3.1 Rozvržení
- **Boční navigace** (od 1024 px, už existuje) je hlavní. Přidej do ní položku **Import** (ikona `Upload`) mezi Předměty a Statistiky. Spodní mobilní navigace zůstává s 5 položkami.
- **Šířka obsahu:**
  - přehledové stránky (nástěnka, předměty, detail předmětu, statistiky, nastavení) až ~1200 px (`max-w-6xl`) s mřížkou,
  - text poznámek nejvýš ~72 znaků na řádek,
  - sezení učení vycentrované, karta široká ~760–860 px (kvůli obrázkům).
- **Nástěnka a Předměty:** karty předmětů v mřížce o 2–3 sloupcích.
- **Okruh:** záložky **Poznámky / Karty / Obrázky**. Při čtení poznámek na šířce ≥ 1280 px je vpravo obsah (nadpisy `##` a `###`). Zůstává viditelný při rolování a zvýrazňuje aktuální sekci.
- **Editor poznámky:** editace a náhled vedle sebe (už je), editor na celou výšku okna.
- **Import:** velká zóna pro přetažení souboru. Náhled ve dvou sloupcích: vlevo strom okruhů s počty, vpravo detail vybraného okruhu včetně náhledů obrázků.

### 3.2 Myš a klávesnice
- **Přetažení souboru kamkoli do okna** (`.zip`, `.json`, `.csv`) zobrazí překryv „Pusť soubor pro import“ a otevře import s náhledem. Během sezení učení se přetažení ignoruje.
- **`Ctrl+V`**: na stránce importu vloží JSON ze schránky, v editoru poznámky a karty vloží obrázek ze schránky (sekce 5.4).
- **`?`** otevře dialog s přehledem klávesových zkratek. Stávající zkratky v učení zachovej.
- Ikonová tlačítka mají `title` (bublina při najetí myší) i `aria-label`. Všechny klikatelné prvky mají stav při najetí.

### 3.3 Instalace a data na PC
- V Nastavení tlačítko **„Nainstalovat aplikaci“** přes událost `beforeinstallprompt` (Chrome/Edge). Když událost není k dispozici, zobraz krátký návod: ikona instalace v adresním řádku. Když aplikace už běží nainstalovaná (`display-mode: standalone`), sekci skryj.
- Upozornění na data uprav pro PC: data jsou jen v tomto prohlížeči a profilu. Vymazání dat prohlížeče (soubory cookie a data webů) smaže i data aplikace a v jiném prohlížeči jsou jiná data. Upozornění pro iPhone zkrať na jednu vedlejší větu.

---

## 4. Studijní balíčky

### 4.1 Jak to funguje
1. Pošlu Claudovi materiály: PDF přednášek, prezentace, fotky poznámek, text.
2. Claude je podle promptu z aplikace (sekce 4.10) zpracuje do **studijního balíčku** – jednoho souboru `.zip` s poznámkami, kartami a obrázky. Když Claude nemůže vytvářet soubory, vypíše jen JSON bez obrázků (sekce 4.11), který jde vložit jako text.
3. Balíček přetáhnu do aplikace → náhled s obrázky → **Importovat**.
4. Všechno se uloží do IndexedDB: funguje offline, nikam se nenahrává a nic se nedostane do veřejného repozitáře.

**Slučování:** víc balíčků se stejným názvem předmětu (např. jeden za každou přednášku) skončí v jednom předmětu. Opakovaný import stejného nebo opraveného balíčku nevytvoří duplikáty a zachová postup učení (pravidla slučování ze zadání v1 platí dál).

**Tři cesty:**

| Cesta | Kdo materiály zpracuje | Výsledek | Kdy |
|---|---|---|---|
| A | Claude v chatu | ZIP → import v aplikaci | běžné použití |
| B | Claude Code lokálně ve složce `materialy/` (mimo git) | ZIP → import v aplikaci | hodně materiálů najednou |
| C | Claude Code do `content/` v repozitáři | obsah v repozitáři | jen vlastní texty bez cizích obrázků (repozitář je veřejný) |

### 4.2 Struktura balíčku
```
biologie-prednaska-02.zip
├── balicek.json
└── obrazky/
    ├── bunka-stavba.webp
    └── mitoza-metafaze.webp
```
- `balicek.json` je v kořeni ZIPu. Toleruj i celý obsah v jedné složce nejvyšší úrovně (když někdo zabalí celou složku). Když `balicek.json` chybí, přijmi jediný soubor `.json` v kořeni.
- Ignoruj `__MACOSX/`, `.DS_Store` a `Thumbs.db`.
- **Bezpečnost:** cesty s `..`, absolutní cesty a cesty mimo kořen se nezpracují a v náhledu se ukážou jako chyba.

### 4.3 Formát verze 2
Verze 2 = verze 1 + volitelná pole pro obrázky a zdroje. **Verze 1 se dál přijímá beze změny** (starší soubory, `content/*.json`).

```json
{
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
          "obsah": "## Organely\n\n![Schéma živočišné buňky](obrazky/bunka-stavba.webp)\n\n- **Mitochondrie** – buněčné dýchání\n- **Ribozomy** – syntéza bílkovin",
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
}
```

### 4.4 Nová pole a pravidla

| Pole | Kde | Pravidlo |
|---|---|---|
| `verze` | kořen | `1` nebo `2`; pole pro obrázky a `zdroj` jen ve verzi 2 |
| `obrazky` | okruh | volitelné; galerie okruhu – pole objektů `{ soubor, popis, zdroj? }` |
| `soubor` | položka galerie | povinné; `obrazky/<název>.<webp\|png\|jpg\|jpeg\|svg>`, název jen `[a-z0-9_-]`; v jednom okruhu unikátní |
| `popis` | položka galerie | povinné, neprázdné; co je na obrázku (popisek a alternativní text) |
| `zdroj` | položka galerie, poznámka, karta | volitelné; odkud informace pochází, např. „Přednáška 3, str. 12“ |
| `obrazek` | karta | volitelné; cesta k obrázku zobrazenému u otázky |
| `obrazekPopis` | karta | volitelné; alternativní text obrázku karty, **nesmí prozradit odpověď**. Když chybí: `popis` z galerie, pokud tam stejný soubor je, jinak „Obrázek k otázce“ |

- Obrázky v Markdownu (poznámky, otázky, odpovědi, možnosti, vysvětlení): `![popis](obrazky/soubor.webp)`. Obrázek v poznámce nemusí být v galerii (prompt ho tam ale dává).
- Každá odkazovaná cesta musí v ZIPu existovat, jinak chyba s místem, např. „Okruh „Buňka“, poznámka „Stavba buňky“: obrázek obrazky/bunka.webp v balíčku chybí.“
- **JSON s odkazy na obrázky vložený jako text** (bez ZIPu) → chyba s vysvětlením: „Tento materiál obsahuje obrázky – importuj celý balíček .zip.“
- Soubor v ZIPu, na který nic neodkazuje → varování a soubor se neimportuje.
- Galerie s více než 30 obrázky v jednom okruhu → varování.

### 4.5 Import balíčku – chování
- ZIP rozbaluj knihovnou **`fflate`** asynchronně (UI nesmí zamrznout) a u velkých balíčků zobraz průběh. `fflate` načítej líně jen na stránce importu a při záloze.
- **Limity:** balíček nejvýš 200 MB, nejvýš 500 obrázků, jeden obrázek nejvýš 10 MB. Nad limit se import zastaví s chybou.
- **Zpracování obrázku:**
  - typ ověř podle obsahu souboru (magic bytes), ne jen podle přípony,
  - rastrový obrázek, který má delší stranu > 2000 px nebo velikost > 1,5 MB, převeď v prohlížeči na WebP (delší strana 2000 px, kvalita 0,85),
  - ulož rozměry a vytvoř náhled (WebP, delší strana 400 px) pro galerii a náhled importu,
  - SVG ponech beze změny a zobrazuj ho vždy jen přes `<img>`.
- **Identita obrázku = SHA-256 jeho obsahu** (po případném převodu). Stejný obrázek je v databázi jen jednou, i když je ve více předmětech nebo balíčcích.
- **Přepis odkazů:** při importu se cesty přepíšou na interní tvar `obrazek:<id>`, a to v Markdownu i v poli `obrazek` u karty. Porovnání „beze změny / aktualizováno“ v plánu sloučení dělej až po přepsání, aby opakovaný import stejného balíčku hlásil 0 změn.
- **Galerie** se páruje podle okruhu a `soubor` (uloženo jako `sourceKey`). Když se pod stejnou cestou změní obrázek, položka galerie se aktualizuje.
- **Náhled importu** doplň o: počet nových a už uložených obrázků, celkovou velikost, náhledy obrázků u okruhů a možnost rozkliknout poznámku s vykreslenými obrázky.
- Plán sloučení zůstává čistá funkce (`lib/import/merge.ts`). Práce s obrázky (dekódování, převod, hash) je v samostatné vrstvě s rozhraním, kterou jde v testech nahradit.
- **Zápis:** obrázky i data v jedné transakci Dexie. Když cokoli selže, nezapíše se nic.

### 4.6 Obsah v repozitáři (cesta C)
- Kromě `content/*.json` podporuj balíčky jako složky: `content/<název>/balicek.json` + `content/<název>/obrazky/`.
- `validate:content` kontroluje i existenci obrázků, nepoužité soubory a limity.
- Obrázky se při synchronizaci uloží do IndexedDB stejně jako při importu ZIPu. Pokud to rozumně jde, ať nejsou zároveň v offline cache service workeru.
- **Upozornění v `CLAUDE.md` a v Nápovědě:** repozitář je veřejný. Texty a obrázky převzaté z přednášek do `content/` nepatří (autorská práva), pro ně je cesta A nebo B.

### 4.7 Lokální zpracování přes Claude Code (cesta B)
- Do `.gitignore` přidej `materialy/` a `balicky/`.
- Skripty:
  - `npm run balicek:check -- <složka nebo .zip>` zkontroluje balíček stejným zod schématem a pravidly jako aplikace a vypíše české chyby,
  - `npm run balicek:pack -- <složka>` balíček zkontroluje a zabalí do `balicky/<název>.zip`.
- Postup do `CLAUDE.md`: materiály jsou v `materialy/<předmět>/`, rozpracovaný balíček v `balicky/<název>/`, zpracování podle promptu v sekci 4.10, pak `balicek:check` a `balicek:pack`. **Nic z toho necommitovat.**

### 4.8 Stránka „Nápověda k importu“
- Nahoře tři kroky: pošli materiály Claudovi s promptem → stáhni ZIP → přetáhni ho sem.
- Dvě záložky s promptem a tlačítkem **„Zkopírovat“**: **Balíček s obrázky (doporučeno)** (sekce 4.10) a **Jen text (JSON)** (sekce 4.11).
- Tipy: velké materiály zpracovávat po přednáškách, u všech balíčků držet stejný název předmětu, po importu namátkou zkontrolovat fakta.
- Formát: ukázka verze 2, tabulka pravidel (verze 1 + nová pole), upozornění na zdvojená zpětná lomítka.
- Texty promptů jsou v `lib/import/prompt.ts`. Stejný postup zapiš do `docs/balicek.md` a odkaž ho z `CLAUDE.md`. Test hlídá, že oba prompty obsahují aktuální ukázkový JSON a jsou platné.

### 4.9 Ukázkový JSON v aplikaci
`lib/import/sampleJson.ts` aktualizuj na ukázku verze 2 ze sekce 4.3. Prompt pro „Jen text“ používá stejnou ukázku bez polí `obrazky`, `obrazek` a `obrazekPopis` a bez obrázků v Markdownu (odvoď ji kódem, ať jsou ukázky vždy ve shodě).

### 4.10 Prompt „Balíček s obrázky“
Vlož ho do aplikace přesně takto; místo `[UKÁZKOVÝ JSON]` se doplní ukázka ze sekce 4.3.

```text
Zpracuj přiložené studijní materiály do studijního balíčku pro mou aplikaci VŠB Zkoušky.

VÝSTUP
Jeden soubor ZIP s názvem ve tvaru <predmet>-<tema>.zip (malá písmena bez diakritiky, pomlčky). Obsahuje:
- balicek.json v kořeni ZIPu (formát níže),
- složku obrazky/ s obrázky, na které balicek.json odkazuje.
Pokud nemůžeš vytvářet soubory, napiš mi to a vypiš jen obsah balicek.json bez obrázků (bez polí "obrazky", "obrazek", "obrazekPopis" a bez obrázků v Markdownu).

POSTUP
1. Projdi všechny materiály a rozděl látku do okruhů podle kapitol, přednášek nebo témat. "predmet" je: [NÁZEV PŘEDMĚTU]. "verze" je 2.
2. Ke každému okruhu napiš poznámky v Markdownu: nadpisy ##, odrážky, tučně klíčové pojmy, vzorce v KaTeXu. Shrnuj vlastními slovy, nepřepisuj materiály doslova.
3. Vyber obrázky, které pomáhají látku pochopit: schémata, diagramy, grafy, nákresy, postupy a tabulky, které existují jen jako obrázek. Nevybírej loga, ozdoby, fotky lidí ani celé slidy s textem, který už je v poznámkách.
   - Z PDF vezmi vložené obrázky. Když je schéma nakreslené vektorově, vykresli stránku aspoň ve 200 DPI a ořízni jen schéma.
   - Fotky poznámek nebo tabule ořízni a narovnej.
   - Ulož jako WebP (kvalita kolem 80), delší strana nejvýš 1600 px, ideálně do 300 kB.
   - Název souboru podle obsahu, např. obrazky/bunka-stavba.webp (malá písmena, číslice, pomlčky).
   - Každý obrázek zařaď do galerie okruhu ("obrazky") s polem "popis" (jedna věta, co je na obrázku) a "zdroj" (odkud je, např. "Přednáška 3, str. 12").
   - V poznámkách ho vlož tam, kam patří: ![popis](obrazky/bunka-stavba.webp)
4. Vytvoř karty:
   - "flashcard": "otazka" + krátká "odpoved"
   - "mcq": "otazka", "moznosti" (4 možnosti), "spravna" = index správné možnosti od 0, "vysvetleni"
   - "truefalse": "otazka" je tvrzení, "spravna" = true nebo false, "vysvetleni"
   - "open": "otazka" + vzorová "odpoved"
   - Poměr zhruba 50 % flashcard, 25 % mcq, 15 % truefalse, 10 % open.
   - Jedna karta = jedna myšlenka. Odpovědi stručné a přesné.
   - U mcq střídej pozici správné odpovědi a špatné možnosti dělej věrohodné. U truefalse ať je zhruba polovina tvrzení nepravdivých.
   - Ke každé kartě mcq a truefalse přidej vysvětlení (1–2 věty). "zdroj" uveď, když ho znáš.
   - Kartu s obrázkem (pole "obrazek") udělej jen tam, kde obrázek neprozradí odpověď – například neoznačené schéma a otázka „Která fáze mitózy je na obrázku?“, ne schéma s popisky, které odpověď obsahují. "obrazekPopis" také nesmí odpověď prozradit.
5. Používej jen informace z materiálů, nic si nevymýšlej. Co je nečitelné nebo nejasné, vynech a napiš mi to ve zprávě.
6. Vzorce piš v LaTeXu mezi $…$ a v JSON KAŽDÉ zpětné lomítko zdvoj (\\frac, \\sqrt). Nové řádky v textu piš jako \n. Pole "id" nepoužívej.
7. Před zabalením zkontroluj: balicek.json je platný JSON, každý odkazovaný obrázek ve složce obrazky/ existuje, žádný obrázek není navíc a každý obrázek v galerii má "popis".
8. Na konci mi stručně napiš, kolik balíček obsahuje okruhů, poznámek, karet a obrázků a co jsi případně vynechal.

Když tě požádám o doplnění existujícího balíčku, udělej nový balíček jen s novými kartami a obrázky, se stejným názvem předmětu a stejnými názvy okruhů.

FORMÁT balicek.json:
[UKÁZKOVÝ JSON]

Moje materiály jsou v příloze.
```

### 4.11 Prompt „Jen text (JSON)“
Stávající prompt z `lib/import/prompt.ts` uprav:
- `"verze"` je 2 a obrázky se nepoužívají (žádná pole `obrazky`, `obrazek`, `obrazekPopis` ani obrázky v Markdownu),
- pole `"zdroj"` je u poznámek a karet volitelné,
- ukázka podle sekce 4.9,
- ostatní pravidla zůstávají.

---

## 5. Obrázky v aplikaci

### 5.1 Uložení
- Obrázky se ukládají do IndexedDB jako `ArrayBuffer` a MIME typ (spolehlivější než `Blob` napříč prohlížeči i ve `fake-indexeddb`). Pro zobrazení se z nich vytvoří `Blob`.
- **Metadata a data jsou v oddělených tabulkách**, aby seznamy a statistiky nenačítaly obrázky do paměti (sekce 8).

### 5.2 Zobrazení v Markdownu (`components/MarkdownRenderer.tsx`)
- react-markdown ve výchozím stavu odstraní adresy s neznámým protokolem. Přidej vlastní `urlTransform`, který u obrázků povolí `obrazek:<id>` a pro všechno ostatní použije `defaultUrlTransform`.
- Vlastní komponenta pro `img`: vykreslí `<figure>` s obrázkem a s popiskem z `alt`. Obrázek se načítá líně (`loading="lazy"`, `decoding="async"`), má pevný poměr stran podle uložených rozměrů (bez poskakování stránky), kurzor lupy a po kliknutí otevře prohlížeč (sekce 5.3).
- Object URL spravuj sdíleně: jeden URL na obrázek, počítání odkazů a `URL.revokeObjectURL`, když už ho nic nezobrazuje.
- Chybějící obrázek: šedý rámeček „Obrázek chybí“, nikdy chyba stránky.
- Obrázky fungují i v inline režimu (otázky a odpovědi karet), tam je velikost omezená (max. výška 45 % okna).

### 5.3 Prohlížeč obrázků
- Přes celé okno, obrázek přizpůsobený oknu, pod ním popis a zdroj.
- Přiblížení kolečkem myši, tlačítky `+` / `−` a dvojklikem, posun tažením, `0` = přizpůsobit oknu.
- `←` / `→` přepíná mezi obrázky stejné poznámky, případně stejné galerie. `Esc` zavře.
- Přístupný dialog: zachycení fokusu, `aria-label`, po zavření se fokus vrátí na obrázek.

### 5.4 Ruční přidání obrázku
- **Editor poznámky:** obrázek vložený přes `Ctrl+V`, přetažený do editoru nebo vybraný tlačítkem „Vložit obrázek“ se zpracuje jako při importu (převod, náhled, hash), zeptá se na popis (předvyplněný názvem souboru) a na místo kurzoru vloží `![popis](obrazek:<id>)`.
- **Editor karty:** pole „Obrázek u otázky“ – vložit, přetáhnout nebo vybrat, náhled, popis, odebrat. Do Markdownu polí karty jde obrázek vložit stejně jako u poznámky.
- **Galerie okruhu:** tlačítko „Přidat obrázky“ (i víc najednou a přetažením) s popisem a zdrojem.

### 5.5 Karty s obrázkem
- V opakování, kvízu i zkušebním testu je obrázek nad otázkou, vycentrovaný, nejvýš 45 % výšky okna. Kliknutím nebo klávesou **`O`** se otevře v prohlížeči. Zkratku `O` přidej do přehledu zkratek.
- Obrázek je vidět už před otočením karty (patří k otázce). Obrázky v odpovědi se ukážou až po otočení.

### 5.6 Galerie okruhu (záložka „Obrázky“)
- Mřížka náhledů s popisem a zdrojem. Zahrnuje položky galerie a obrázky z poznámek okruhu, které v galerii nejsou (bez duplicit). Obrázky jen z karet se tu **nezobrazují**, aby neprozrazovaly odpovědi.
- Kliknutím se otevře prohlížeč s procházením celé galerie.
- U položky galerie jde upravit popis a zdroj, změnit pořadí (šipkami) a odebrat ji z galerie. Zobraz „Použito v: poznámka X, karta Y“ s odkazy.
- Prázdný stav: „Zatím tu nejsou žádné obrázky – importuj balíček nebo je přidej ručně.“

### 5.7 Mazání a úklid
- Po smazání poznámky, karty, položky galerie, okruhu, předmětu nebo ukázkových dat se ve stejné transakci smažou obrázky, na které už nic neodkazuje (žádná poznámka, karta ani galerie). Obrázek použitý jinde zůstane.
- V Nastavení sekce **Obrázky**: počet, celková velikost a tlačítko „Uklidit nepoužité obrázky“ (s počtem a velikostí v potvrzení).

### 5.8 Ukázková data
Do ukázkového předmětu přidej 2 vlastní jednoduché obrázky ve formátu SVG, které nakreslíš sám (např. schéma buňky a buňka v metafázi). Jeden dej do poznámky a galerie, druhý ke kartě typu mcq. Nesmí být převzaté odjinud.

---

## 6. Záloha s obrázky

- **Export:** `studijni-zaloha-YYYY-MM-DD.zip`:
  - `zaloha.json` – `format`, `verzeSchematu: 2`, `exportovano` a data všech tabulek kromě binárních dat obrázků,
  - `obrazky/<id>.<přípona>` – originály obrázků (náhledy se při obnově vytvoří znovu).
- Balení bez zamrznutí UI a s ukazatelem průběhu. Nenačítej všechny obrázky do paměti najednou, pokud to jde (streamované balení přes `fflate`).
- **Obnova** přijímá `.zip` (nový formát) i `.json` (staré zálohy verze 1, bez obrázků, převedou se migrací). Ověř, že ke každému záznamu obrázku je v ZIPu soubor a že sedí hash, jinak obnovu zastav s chybou.
- Před obnovou se dál automaticky stáhne záloha aktuálního stavu, teď jako ZIP.
- Po importu balíčku zobraz toast s akcí „Stáhnout zálohu“. Připomínka zálohy na nástěnce zůstává.
- V Nastavení u zálohy ukaž přibližnou velikost zálohy.

---

## 7. Dokončení MVP

### 7.1 Statistiky
Výpočty jsou čisté funkce v `lib/stats.ts` s testy a vždy počítají se studijním dnem (`lib/studyDay`).
- **Filtr:** všechny předměty nebo jeden předmět.
- **Dlaždice nahoře:** dnes zopakováno (karty), úspěšnost za 30 dní (%), série dní (aktuální / nejdelší), naučené karty (počet z celku a %), čas učení za 30 dní (ze `StudySession`).
- **Heatmapa** za posledních 53 týdnů: sloupce = týdny, řádky = Po–Ne, popisky měsíců, 5 odstínů akcentu podle počtu odpovědí, bublina „12. 11. 2026: 34 odpovědí“. Textová alternativa: souhrn po měsících v rozbalovacím `<details>`.
- **Sloupcový graf** odpovědí za posledních 30 dní, rozlišené správně / chybně, osa s rozumnými kroky, bublina s počty a úspěšností.
- **Úspěšnost po okruzích:** tabulka (předmět, okruh, počet odpovědí, úspěšnost, % naučených karet, poslední učení). Řadí se kliknutím na záhlaví, výchozí je od nejslabšího okruhu. Okruhy s méně než 5 odpověďmi mají štítek „málo dat“. Tlačítko „Procvičit“ otevře kvíz s předvybraným okruhem (doplň parametr `?topic=` do nastavení kvízu).
- **Zkušební testy:** spojnicový graf % v čase po předmětech a seznam posledních pokusů s odkazem do detailu předmětu.
- Grafy jsou vlastní SVG komponenty s `role="img"` a popisem. Prázdný stav: „Statistiky se objeví po prvním učení.“

### 7.2 Nastavení
Na šířce ≥ 1280 px je vlevo menu sekcí s odkazy na kotvy. Změny se ukládají hned s validací přímo u pole.
- **Vzhled:** motiv (už je).
- **Učení:** nové karty za den (0–200), maximum opakování za den (10–1000), začátek studijního dne (0–6 h). Při změně začátku dne upozorni, že se přepočítá, co je „dnes“.
- **Zkušební test:** výchozí délka (5–240 min), výchozí počet otázek (5–200), stupnice známek (4 klesající hranice, náhled „1: ≥ 90 %, 2: ≥ 75 %…“, tlačítko „Obnovit výchozí“).
- **Data a záloha:** ZIP (sekce 6), informace o úložišti, upozornění pro PC (sekce 3.3).
- **Obrázky:** sekce 5.7.
- **Instalace:** sekce 3.3.
- **Import, ukázková data, smazání všech dat:** už je. Smazání všech dat maže i obrázky.

### 7.3 Nástěnka
- Nahoře „Začít dnešní učení“ (už je) a vedle dlaždice: k opakování dnes, série dní, zopakováno dnes.
- **Nejbližší zkoušky:** předměty seřazené podle data zkoušky (nejbližší první, předměty bez data na konci).
- **Slabá místa:** 3 nejslabší okruhy za 30 dní (aspoň 5 odpovědí) s tlačítkem „Procvičit“. Když data nejsou, sekce se nezobrazí.
- Mřížka předmětů o 2–3 sloupcích, banner zálohy (už je).

---

## 8. Datový model a migrace (Dexie verze 2)

Podle pravidla v `CLAUDE.md`: nové `db.version(2)`, `SCHEMA_VERSION = 2`, migrace záloh 1 → 2.

### Nové tabulky
- **`images`** (jen metadata): `id` (SHA-256 hex), `mime`, `width`, `height`, `bytes`, `createdAt`.
- **`imageBlobs`**: `id`, `data: ArrayBuffer`.
- **`imageThumbs`**: `id`, `data: ArrayBuffer` (WebP, delší strana 400 px; u SVG kopie originálu).
- **`topicImages`** (galerie okruhu): `id`, `topicId`, `imageId`, `caption`, `source?`, `order`, `sourceKey?`. Indexy: `topicId`, `imageId`, `[topicId+order]`, `sourceKey`.

### Změny existujících entit
- **Card:** `image?: { imageId: string; alt: string }`, `source?: string`, `imageRefs: string[]` (všechna id obrázků použitá v kartě – pole `image` i Markdown; multiEntry index `*imageRefs`).
- **Note:** `source?: string`, `imageRefs: string[]` (z Markdownu; multiEntry index `*imageRefs`).
- `imageRefs` se přepočítává při každém uložení čistou funkcí `collectImageRefs` v `lib/images.ts`. Slouží k úklidu a k „Použito v“.

### Migrace
- `upgrade()` doplní `imageRefs: []` všem existujícím kartám a poznámkám.
- Test (fake-indexeddb): databáze ve verzi 1 s daty se otevře ve verzi 2 a nic se neztratí.
- Migrace záloh 1 → 2: přidá prázdné tabulky obrázků a `imageRefs: []`.

---

## 9. Milníky

Každý milník = pull request do `main`. Před jeho otevřením musí projít `typecheck`, `lint`, `test`, `validate:content` a `build` bez chyb a varování. K pull requestu napiš krátké shrnutí, co je hotové a co jsem si mám vyzkoušet.

- **A – Rozvržení pro počítač:** sekce 3.1, 3.2 (bez importu přetažením, ten je v C) a 3.3, přehled zkratek `?`.
- **B – Obrázky a záloha ZIP:** sekce 5, 6 a 8. **Záloha ZIP musí přijít ve stejném milníku jako obrázky**, jinak by záloha obrázky ztrácela.
- **C – Studijní balíčky:** sekce 4 celá – formát v2, import ZIP, přetažení kamkoli do okna, Nápověda s oběma prompty, `content/` se složkami, skripty `balicek:check` a `balicek:pack`, `docs/balicek.md`.
- **D – Statistiky:** sekce 7.1.
- **E – Nastavení a nástěnka:** sekce 7.2 a 7.3.
- **F – Dokončení:**
  - README (sekce 11),
  - kontrola přístupnosti (klávesnice, fokus, kontrast, čtečka),
  - test offline (`npm run preview` + offline v DevTools, včetně obrázků),
  - výkon: import balíčku se 300 obrázky nezamrzne UI a galerie se 100 obrázky se plynule posouvá,
  - kontrola vzhledu na 1280 a 1920 px ve světlém i tmavém režimu.

---

## 10. Testy (Vitest) – nové

- **Formát v2:** ukázka projde, každá nová chyba dává českou hlášku se správným místem, verze 1 dál projde, vložený JSON s odkazem na obrázek dá chybu „importuj celý balíček .zip“.
- **ZIP:** `balicek.json` v kořeni i v jedné složce, ignorované systémové soubory, cesty s `..` a absolutní cesty, chybějící a nepoužité obrázky, limity, nepodporovaný typ podle obsahu.
- **Obrázky:** `collectImageRefs` (víc obrázků, titulky, mezery v alt, `obrazek:` i cesty z balíčku), přepis odkazů, deduplikace podle hash; vrstva pro zpracování obrázků je v testech nahrazená.
- **Slučování s obrázky:** opakovaný import stejného balíčku = 0 změn, změněný obrázek pod stejnou cestou = aktualizace, úklid smaže jen obrázky, na které nic neodkazuje.
- **Záloha:** ZIP tam a zpět včetně obrázků, obnova staré zálohy JSON verze 1, nesedící hash = chyba, upgrade databáze 1 → 2.
- **Statistiky:** série přes hranici studijního dne, rozdělení heatmapy do týdnů, úspěšnost po okruzích, „málo dat“, nejslabší okruhy.
- **Nastavení:** validace stupnice (klesající hranice) a rozsahů.
- **Skripty:** `balicek:check` na testovacích balíčcích (platný, chybějící obrázek, nepoužitý obrázek).

---

## 11. README.md (česky, plná verze)

- Co aplikace umí (se snímky obrazovky z počítače).
- Spuštění lokálně, testy, build, nasazení (ruční krok Settings → Pages).
- Instalace na PC (Chrome/Edge).
- **Jak přidávat materiály:** cesta A (prompt z aplikace → Claude → ZIP → přetáhnout), B (`materialy/` + Claude Code) a C (`content/` – jen vlastní texty, repozitář je veřejný).
- Formát balíčku s odkazem na `docs/balicek.md` a Nápovědu v aplikaci.
- Kde jsou data uložená, proč zálohovat a že záloha je ZIP včetně obrázků.

---

## 12. Kritéria hotové verze 2

- Na počítači (1920×1080 i 1280×720) je aplikace přehledná, používá šířku obrazovky a jde nainstalovat přes Chrome nebo Edge.
- Pošlu Claudovi PDF přednášky s promptem z aplikace, dostanu ZIP, přetáhnu ho do okna aplikace a vidím náhled s obrázky. Po importu jsou obrázky v poznámkách, v galerii okruhu i u karet, jdou přiblížit a fungují offline.
- Opakovaný import stejného balíčku hlásí 0 změn a obrázky se neduplikují. Opravený balíček aktualizuje obsah a zachová postup učení.
- Obrázek jde do poznámky i karty vložit přes `Ctrl+V`.
- Záloha je ZIP včetně obrázků. Obnova v čistém prohlížeči vrátí všechno, stará záloha JSON jde obnovit.
- Aktualizace z verze 1 na verzi 2 nesmaže žádná data.
- Statistiky, Nastavení a Nástěnka odpovídají sekci 7.
- `typecheck`, `lint`, `test`, `validate:content` a `build` projdou bez chyb a varování a CI nasazuje jen při zeleném buildu.
