# Studijní balíčky – jak je vytvářet

Studijní balíček je jeden soubor `.zip` s poznámkami, kartami a obrázky. Aplikace ho po přetažení
do okna zkontroluje, ukáže náhled a po potvrzení uloží do prohlížeče (IndexedDB) – funguje offline
a nikam se nenahrává.

```
biologie-prednaska-02.zip
├── balicek.json      (formát verze 3, u kurzu verze 4, s mapou verze 5; verze 1 a 2 se dál přijímají)
└── obrazky/
    ├── bunka-stavba.webp
    └── mitoza-metafaze.webp
```

## Prompty: Balíček s obrázky, Učebnice a Skripta

| Prompt | Co vznikne | Kdy |
|---|---|---|
| **Balíček s obrázky** | poznámky, karty a obrázky po okruzích | rychlé opakování, látka na zapamatování |
| **Učebnice (lekce)** | lekce ke čtení po stránkách s otázkami na porozumění + karty navázané na lekce | výklad, kterému chceš rozumět |
| **Skripta z prezentace** | jedna přednáška = jeden okruh (`"nazev": "03 – Téma"`) s 3–8 poznámkami (V kostce, tabulky, boxy, `{{…}}` k zakrytí), bez karet a lekcí; formát verze 2, s obrázky ZIP, bez nich JSON | rychlé přečtení celé látky (Učebnice → předmět → **Skripta**) |

Pro výklad ke čtení použij prompt Učebnice, pro rychlé přečtení celé látky Skripta, pro rychlé karty
a poznámky Balíček s obrázky. Všechny jsou v `src/lib/import/prompt.ts` (`PACKAGE_PROMPT`, `BOOK_PROMPT`,
`SCRIPT_PROMPT`) a v aplikaci v **Import → Nápověda** (záložky; přímé odkazy `#/import/help?tab=ucebnice`
a `#/import/help?tab=skripta`).

Skripta se skládají z obyčejných poznámek: okruhy v pořadí z detailu předmětu (nové okruhy z importu jdou
na konec, pořadí jde měnit šipkami), poznámky v okruhu podle `id` s čísly (`zgeo-p03-2` před `zgeo-p03-10`).
Druhá část dlouhé přednášky se stejným `predmet` a `nazev` okruhu a navazujícími `id` se doplní do stejného okruhu.

### Jak psát skripta, aby se z nich dalo učit

Pravidla jsou v promptu Skripta (`SCRIPT_WRITING_RULES` v `src/lib/import/prompt.ts`) a platí i pro
ruční poznámky a cestu C:

- Každá poznámka začíná boxem **V kostce** – 1–2 věty, co to je a proč to existuje.
- Krátké podsekce `###`, odstavce nejvýš ~3 řádky, jedna myšlenka na odstavec, výčty jako odrážky.
- Srovnání 2+ pojmů = **tabulka** (pojem | podstata / otázka | příklad | další vlastnost; první sloupec = pojem).
- Přesné definice na zkoušku doslova do boxu **Definice**; definice se společnou kostrou pod sebou ve stejném tvaru.
- Každý pojem má příklad (box **Příklad** nebo sloupec tabulky) – jen z podkladu, nevymýšlet.
- Zaměnitelné pojmy do **Nesplést**, oslí můstky do **Pomůcka**, pasti do **Pozor**.
- Klíčová slova k vybavení do `{{…}}` – 1–3 na odstavec, jen slova nebo krátké fráze, nikdy celé věty;
  v tabulkách hodnoty, které je potřeba umět. `{{odpověď::nápověda}}` ukáže v režimu Zakrýt nápovědu.
- Pořád: převzít všechen věcný obsah, nic si nevymýšlet, nic nepřidávat.

Boxy se píšou jako GitHub alerts – první řádek citace je typ, zbytek obsah:

```markdown
> [!kostka]
> Mitochondrie je „elektrárna“ buňky – vyrábí ATP, ze kterého buňka bere energii.

> [!nesplest]
> **Ribozom × Golgiho aparát:** ribozom bílkoviny {{vyrábí}}, Golgiho aparát je jen {{upravuje a třídí}}.
```

| Typ | Popisek | K čemu |
|---|---|---|
| `kostka` | V kostce | co to je a proč (začátek poznámky) |
| `definice` | Definice | přesné znění na zkoušku |
| `priklad` | Příklad | konkrétní případ |
| `nesplest` | Nesplést | rozdíl snadno zaměnitelných pojmů |
| `pomucka` | Pomůcka | oslí můstek |
| `pozor` | Pozor | častá chyba, past |

Neznámý typ se zobrazí jako obyčejná citace. Ve skriptech, čtení okruhu i lekcích přepne **Zakrýt** (klávesa Z)
místa `{{…}}` na rozmazaná (u starého textu bez `{{…}}` tučné pojmy a sloupce tabulek kromě prvního),
klik nebo Enter je odkryje a na konci sekce jde dát **Umím / Ještě ne**.

**Starší skripta** převede akce **Přepracovat do nové podoby** u okruhu ve Skriptech: zkopíruje prompt s pravidly
a Markdownem poznámek okruhu (s jejich `id`), Claude text jen přestrukturuje a JSON se importuje – poznámky se
nahradí podle `id` (i ruční, podle vlastního id), původní znění zůstane u poznámky (přepínač **Původní znění**)
a náhled importu odhadne, kolik zvýraznění přestane sedět (ta se nesmažou, jsou v panelu „Zvýraznění, která už nesedí“).

Hlavní zásada obou promptů (zadání v3): **vysvětlovat logiku a odvození, ne sepisovat fakta.**
Poznámky a výklad v pořadí proč → intuice / příklad → přesná definice; Claude zvolí styl předmětu
(`porozumeni` / `pamet` / `mix`), zdůvodní ho v `stylZduvodneni` a podle něj volí mix karet.

Karty s polem `lekce` se do opakování zařadí, až když lekci dočteš (nebo je uvolníš ručně
v cestě učení). Ukázka lekce se všemi typy bloků je `LESSON_SAMPLE_JSON` v `src/lib/import/sampleJson.ts`.

## Tři cesty

| Cesta | Kdo zpracuje materiály | Výsledek | Kdy |
|---|---|---|---|
| A | Claude v chatu | ZIP → přetáhnout do aplikace | běžné použití |
| B | Claude Code lokálně (`materialy/`, mimo git) | ZIP v `balicky/` → přetáhnout | hodně materiálů najednou |
| C | Claude Code do `content/` | obsah ve veřejném repozitáři | **jen vlastní texty a obrázky** |

Repozitář je veřejný: texty a obrázky převzaté z přednášek do `content/` nepatří (autorská práva) –
pro ně je cesta A nebo B.

## Cesta A – Claude v chatu

1. V aplikaci otevři **Import → Nápověda a prompt pro AI**, záložka **Balíček s obrázky** nebo
   **Učebnice (lekce)**, a zkopíruj prompt.
2. V chatu s Claudem přilož materiály (PDF, prezentace, fotky poznámek), vlož prompt a na místo
   `[NÁZEV PŘEDMĚTU]` napiš předmět.
3. Stáhni ZIP a přetáhni ho kamkoli do okna aplikace. Zkontroluj náhled a potvrď **Importovat**.

Když Claude nemůže vytvářet soubory, použij prompt **Jen text (JSON)** – odpověď vlož na stránce
Import (`Ctrl+V`). JSON s odkazy na obrázky vložený jako text aplikace odmítne („importuj celý balíček .zip“).

## Cesta B – Claude Code lokálně

Nic z toho se necommituje (`materialy/` a `balicky/` jsou v `.gitignore`).

1. Podklady dej do `materialy/<předmět>/`.
2. Požádej Claude Code, ať podle promptu **Balíček s obrázky** nebo **Učebnice (lekce)**
   (`src/lib/import/prompt.ts`) připraví složku `balicky/<predmet>-<tema>/` s `balicek.json` a `obrazky/`.
3. Kontrola stejnými pravidly jako v aplikaci:

   ```bash
   npm run balicek:check -- balicky/biologie-prednaska-02
   ```

4. Zabalení (zkontroluje a vytvoří `balicky/<název>.zip` jen s použitými obrázky):

   ```bash
   npm run balicek:pack -- balicky/biologie-prednaska-02
   ```

5. ZIP přetáhni do aplikace.

## Cesta C – `content/` v repozitáři

- `content/<předmět>.json` (jen text), nebo složka `content/<název>/balicek.json` + `content/<název>/obrazky/`.
- `id` je u každé karty a poznámky **povinné**, ve tvaru `zkratka-predmetu-okruh-cislo`, a **nikdy se nemění**.
- Před pushem `npm run validate:content` (běží i v CI). Po nasazení aplikace obsah při startu sama sloučí.
- Obrázky z `content/` nejsou v offline cache service workeru – po první synchronizaci jsou v IndexedDB.

## Formát verze 2

Verze 2 = verze 1 + volitelná pole pro obrázky a zdroje. Verze 1 se dál přijímá beze změny.

| Pole | Kde | Pravidlo |
|---|---|---|
| `verze` | kořen | `1` nebo `2`; pole pro obrázky a `zdroj` jen ve verzi 2 |
| `obrazky` | okruh | galerie okruhu – `[{ soubor, popis, zdroj? }]` |
| `soubor` | položka galerie | `obrazky/<název>.<webp\|png\|jpg\|jpeg\|svg>`, název jen `[a-z0-9_-]`, v okruhu unikátní |
| `popis` | položka galerie | povinné, neprázdné – popisek i alternativní text |
| `zdroj` | galerie, poznámka, karta | volitelné, např. „Přednáška 3, str. 12“ |
| `obrazek` | karta | cesta k obrázku zobrazenému u otázky |
| `obrazekPopis` | karta | alternativní text obrázku karty – **nesmí prozradit odpověď** |

Ostatní pole (okruhy, poznámky, karty a jejich typy) jsou stejná jako ve verzi 1 – viz `CLAUDE.md`
a Nápověda v aplikaci.

- Obrázky v Markdownu: `![popis](obrazky/soubor.webp)`. Každá odkazovaná cesta musí v balíčku existovat.
- Soubor, na který nic neodkazuje, se neimportuje (varování).
- Ve formátu JSON musí být každé zpětné lomítko zdvojené (`\\frac`), nový řádek je `\n`.

## Formát verze 3 (styl a lekce)

Verze 3 = verze 2 + styl předmětu, lekce v okruhu a vazba karet na lekci. Úplná pravidla jsou
v `docs/zadani-v3.md` (sekce 4) a v Nápovědě aplikace.

| Pole | Kde | Pravidlo |
|---|---|---|
| `styl`, `stylZduvodneni` | kořen, lekce | `porozumeni` \| `pamet` \| `mix`; zdůvodnění 1–2 věty |
| `lekce` | okruh | pole lekcí |
| `id`, `nazev`, `cil`, `stranky` | lekce | povinné; cíl 1–6 bodů, nejvýš 30 stránek |
| `predpoklady`, `navaznosti` | lekce | id jiných lekcí; předpoklady bez kruhu |
| `proc`, `minuty`, `obtiznost`, `zdroj` | lekce | volitelné; minuty 3–60, obtížnost 1–3 |
| `id`, `nadpis`, `bloky` | stránka | id povinné a v lekci unikátní |
| `lekce`, `stranka` | karta | id lekce a stránky s výkladem |
| `typ: "doplnovacka"`, `text` | karta | doplňovačka – text s mezerami `{{odpověď}}` / `{{odpověď::nápověda}}` (bez `otazka`) |

Typy bloků: `text`, `odhadni`, `proc`, `kontrola` (`druh` mcq / truefalse / open, `povinna`),
`vlastnimi-slovy`, `kroky`, `rozbal`, `pomucka`, `hacek`, `shrnuti`, `pojmy`. Interaktivní bloky
mají `id` unikátní v lekci – podle něj aplikace páruje uložené odpovědi.

**Doplňovačka** (`{ "typ": "doplnovacka", "text": "Hlavní město {{Francie}} je {{Paříž::město}}.", "vysvetleni": "…" }`):
každá mezera je samostatná karta v opakování (mezery jednoho textu nejdou po sobě), na líci je mezera skrytá
jako `[…]` nebo `[nápověda]`, na rubu doplněná a zvýrazněná. V kvízu a testu se chová jako otevřená otázka
se sebehodnocením. Párovací klíč mezery je `id#číslo` – přidaná mezera = nová karta, ostatní si nechají postup.
Mezery uvnitř vzorců (`$…$`) nejsou podporované.

Lekce jde napsat i ručně v aplikaci: **Učebnice → předmět → Přidat lekci** (editor s náhledem).

## Formát verze 4 (kurz)

Verze 4 = verze 3 + volitelný objekt `kurz` v kořeni a blok `ukol`. Soubor s objektem `kurz` založí nebo doplní
**kurz** (sekce Kurzy), ne předmět. Verze 1–3 se přijímají beze změny.

```json
"kurz": {
  "varianta": "Praktická",
  "popis": "2–3 věty, o čem kurz je.",
  "cil": ["co budu umět"],
  "zdroje": [{ "nazev": "The Python Tutorial", "url": "https://docs.python.org/3/tutorial/", "popis": "Oficiální úvod." }]
}
```

| Pole | Kde | Pravidlo |
|---|---|---|
| `varianta`, `popis` | kurz | povinné, neprázdné |
| `cil` | kurz | 1–10 bodů |
| `zdroje` | kurz | 1–30 zdrojů, `url` jen celá adresa `https://…`, `popis` volitelný |
| `typ: "ukol"`, `id`, `zadani`, `reseni` | blok | praktický úkol; `napoveda` volitelná (za tlačítkem) |
| `zdroj` | lekce, karta, poznámka, galerie | text, `https://…` nebo `Název – https://…` (pak je to odkaz); jiné adresy než http(s) jsou chyba |

- Další část kurzu = samostatný JSON se stejným `predmet` a `kurz`, navazujícími id a jen novými lekcemi.
  Moduly (okruhy) a lekce se doplní, zdroje se sloučí podle adresy, nic se nezduplikuje ani nesmaže.
- Kolize názvu kurzu s předmětem (nebo naopak) je chyba v náhledu importu – kurz a předmět se nemíchají.
- Kód v Markdownu piš do bloků ` ```python … ``` ` – aplikace ho zvýrazní a přidá tlačítko Kopírovat, nikdy ho nespouští.

## Formát verze 5 (myšlenková mapa)

Verze 5 = verze 4 + volitelný objekt `mapa` v kořeni. Soubor jen s mapou má `"okruhy": []` (nebo je vynechá)
a doplní mapu existujícího předmětu nebo kurzu se stejným `predmet`. Prompt s osnovou předmětu vytvoří aplikace
(Mapa → **Nechat Clauda propojit**), šablona je v Import → Nápověda.

```json
{
  "verze": 5,
  "predmet": "Biologie",
  "mapa": {
    "uzly": [{ "id": "energie-bunky", "nazev": "Energie v buňce", "popis": "1–2 věty.", "skupina": "okruh:bunka", "odkaz": "lekce:bio-l1" }],
    "vazby": [{ "z": "energie-bunky", "do": "pojem:atp", "typ": "vede-k", "popis": "ukládá se do" }]
  }
}
```

| Pole | Kde | Pravidlo |
|---|---|---|
| `uzly` | mapa | nejvýš 300; `id` `[a-z0-9-]` unikátní, `nazev` povinný, `popis` volitelný |
| `skupina` | uzel | okruh: odkaz `okruh:…` nebo název okruhu |
| `odkaz` | uzel | výklad: `lekce:<id>[#stránka]`, `poznamka:<id>[#nadpis]`, `pojem:<slug>` |
| `vazby` | mapa | nejvýš 800; `z`, `do` = id uzlu ze souboru nebo odkaz, ne do sebe sama |
| `typ` | vazba | `obsahuje`, `vede-k`, `predpoklad`, `priklad`, `protiklad`, `souvisi` |
| `popis` | vazba | krátké sloveso, volitelné |

- Odkazy na obsah: `predmet`, `okruh:<slug názvu>`, `lekce:<id lekce ze souboru>`, `poznamka:<id poznámky>`
  (`#<slug nadpisu>`), `pojem:<slug pojmu z bloku pojmy>`. Dohledávají se až po zápisu obsahu – mapa může být
  ve stejném souboru jako lekce. Odkaz, který v předmětu není, je varování a vazba se přeskočí.
- Uzel se páruje podle `id`, vazba podle `z>do:typ` – opakovaný import aktualizuje text, nic nemaže, nemění
  ruční uzly ani pozice přetažených uzlů.

## Limity a zpracování

- Balíček nejvýš 200 MB, nejvýš 500 obrázků, jeden obrázek nejvýš 10 MB.
- Typ obrázku se ověřuje podle obsahu souboru. Rastr s delší stranou nad 2000 px nebo nad 1,5 MB
  se převede na WebP (2000 px, kvalita 0,85). SVG zůstává beze změny.
- Identita obrázku = SHA-256 obsahu – stejný obrázek je v aplikaci jen jednou.
- Slučování: předmět a okruh podle názvu, karta podle `id` nebo otázky, poznámka podle `id` nebo
  nadpisu, obrázek v galerii podle cesty. Opakovaný import stejného balíčku hlásí 0 změn a zachová postup.
