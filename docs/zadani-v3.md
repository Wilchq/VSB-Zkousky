# Zadání v3: VŠB Zkoušky – Učebnice (výklad ke čtení a řízené učení s porozuměním)

Toto zadání navazuje na `docs/zadani.md` (v1) a `docs/zadani-v2.md` (v2). Všechny milníky v2 jsou hotové a sloučené v `main`.

- **Co zadání v3 výslovně nemění, platí dál podle v2, v1 a `CLAUDE.md`.** Když si odporují, platí novější zadání.
- Konvence zůstávají: čisté funkce v `lib/` s testy, Dexie se nikdy nemění na místě, čeština v UI, líné načítání, `confirmDialog` / `toast`, `lib/studyDay`, `lib/plural`, barvy jen z palety.

---

## 0. Než začneš

1. Toto zadání je v `docs/zadani-v3.md`. Starší zadání se nemění.
2. Zadání je schválené, rozhodnutí jsou v sekci 12.
3. Postup práce zůstává: vývoj ve větvi, po každém milníku (sekce 10) pull request do `main`, slučuje uživatel.

---

## 1. Hlavní princip: logika přednostně, paměť tam, kde to jinak nejde

Uživatel se nerad učí nazpaměť – chce vidět logiku a souvislosti. Některé předměty se ale bez paměti neobejdou. Proto má **předmět výchozí styl** a **lekce ho může přepsat**.

| Styl | Klíč | Výklad | Bloky (doporučené) | Karty |
|---|---|---|---|---|
| Porozumění | `porozumeni` | pořadí **proč → intuice / analogie → řešený příklad → přesná definice**; vzorce a pravidla odvozovat krok za krokem; u definic vysvětlit, proč jsou takhle; protipříklady; časté chyby v úvaze | hodně „Odhadni“, „Proč?“, „Vysvětli vlastními slovy“, „Krok za krokem“ | méně karet, převážně „proč / jak / co když“ a použití na nový příklad |
| Paměť | `pamet` | krátký výklad, přehledné tabulky a seznamy | „Pomůcka“ (mnemotechnika, seskupení, příběh), „Logický háček“ (1–3 věty, proč je to uspořádané / pojmenované právě takhle, pokud to jde) | hlavní práce je v kartách a SRS: hodně krátkých karet, jedna informace na kartu, oba směry tam, kde to dává smysl (pojem → význam i význam → pojem) |
| Mix | `mix` | podle povahy jednotlivých částí | podle části | podle části |

**Vždy platí:**
- Nic se nepodává jako holý fakt, když to jde zdůvodnit. I paměťová karta má ve `vysvetleni` krátkou logiku nebo souvislost, pokud existuje.
- Otázky v blocích ověřují pochopení (proč, co se stane když, kde je chyba v úvaze), ne doslovné znění definic.

**Kde se styl projeví:**
- **Prompt:** Claude styl navrhne podle látky a krátce ho zdůvodní (pole `styl` a `stylZduvodneni`). Podle stylu volí doporučené bloky a poměr typů karet.
- **Aplikace:** styl jde přepnout u předmětu (detail předmětu → upravit) i u lekce (editor lekce). Lekce bez vlastního stylu dědí styl předmětu. Předmět bez stylu má `mix`.
- **UI:** štítek stylu u lekce v cestě učení a ve čtečce („Porozumění“, „Paměť“, „Mix“).
- **Odhad času** (sekce 6.3).
- **Konec lekce:** u `pamet` je hlavní akce „Zařadit karty do opakování“, u `porozumeni` „Dokončit lekci“ a přehled kontrolních bloků (sekce 5.6).

---

## 2. Co přináší v3 (přehled)

1. **Učebnice:** nová položka v navigaci. Předmět → okruh → lekce, cesta učení s doporučeným pořadím a postupem.
2. **Čtečka lekce** jako stránka z knihy: stránky, listování šipkami, obsah, „stránka 3 / 8“, pamatuje si místo.
3. **Interaktivní bloky:** Odhadni, Proč?, Zkontroluj se, Vysvětli vlastními slovy, Krok za krokem, Rozbal, Pomůcka, Logický háček, Shrnutí, Klíčové pojmy.
4. **Napojení na opakování:** karty navázané na lekci se do SRS zařadí až po lekci. Po chybné odpovědi nabídka „Vysvětlit znovu“.
5. **Formát importu verze 3** (verze 2 + lekce a styl), prompt „Učebnice (lekce)“, editor lekcí, ukázkové lekce.

---

## 3. Obrazovky

### 3.1 Navigace
- **Boční navigace:** nová položka **Učebnice** (ikona `BookOpen`) mezi Nástěnka a Učit se.
- **Spodní mobilní navigace** zůstává s 5 položkami. Na mobilu je Učebnice dostupná z Nástěnky a ze stránky Učit se (nová dlaždice „Učebnice“).
- **Routy** (všechny stránky líně načítané):

| Routa | Stránka | Rozvržení |
|---|---|---|
| `/book` | přehled Učebnice – předměty s lekcemi | běžné (`max-w-6xl`) |
| `/book/:subjectId` | cesta učení předmětu | běžné |
| `/book/:subjectId/lessons/:lessonId?page=N` | čtečka lekce | `ReaderLayout` (bez navigace) |
| `/book/:subjectId/lessons/:lessonId/edit` | editor lekce | běžné, celá šířka |

### 3.2 Přehled Učebnice (`/book`)
- Mřížka předmětů, které mají aspoň jednu lekci: barva předmětu, štítek stylu, „dokončeno 3 z 9 lekcí“, zbývající čas, tlačítko **„Pokračovat: <další lekce>“**.
- Předměty bez lekcí jsou dole jako seznam s odkazem na Nápovědu („Jak přidat lekce“).
- Prázdný stav: „Zatím tu nejsou žádné lekce. Lekce přidáš importem balíčku s učebnicí.“ + odkazy Import a Nápověda.

### 3.3 Cesta učení předmětu (`/book/:subjectId`)
- **Záhlaví:**
  - název předmětu, štítek stylu,
  - postup „4 / 9 lekcí“ s ukazatelem,
  - zbývající čas („zbývá asi 1 h 40 min“),
  - výrazné tlačítko **„Pokračovat: <další doporučená lekce>“** (sekce 6.1); když je vše hotové, „Cesta je dokončená 🎉“.
- **Cesta:** lekce v doporučeném pořadí, seskupené podle okruhů (nadpis okruhu, pořadí okruhů stejné jako jinde). U každé lekce:
  - pořadové číslo a název,
  - stav (**nepřečteno / rozečteno / dokončeno**) – ikona a text, ne jen barva,
  - odhad minut a obtížnost (1–3 tečky s textem „lehká / střední / náročná“),
  - štítek stylu, jen když se liší od stylu předmětu,
  - krátké zdůvodnění, proč je lekce zrovna tady (`proc`),
  - předpoklady jako odkazy („Potřebuješ: Stavba buňky“). Když předpoklad není dokončený, u lekce je poznámka „Doporučuju nejdřív: …“. Lekce se ale dá otevřít vždy – aplikace jen doporučuje, nic nezamyká.
  - u dokončené lekce počet karet v opakování a výsledek kontrolních bloků („Zkontroluj se: 4 / 5“).
- Na šířce ≥ 1280 px je vpravo panel s detailem vybrané lekce: cíl („Po této lekci budeš umět…“), předpoklady, návaznosti, karty k lekci, tlačítka Číst / Upravit.
- Odkaz **„Upravit lekce“** a **„Přidat lekci“** (editor, sekce 3.7).

### 3.4 Nástěnka
- Nová sekce **„Učebnice“** mezi horní řadou dlaždic a sekcí Nejbližší zkoušky: pro každý předmět s nedokončenou cestou (nejvýš 3, seřazené podle data zkoušky jako „Nejbližší zkoušky“) jeden řádek „<Předmět>: <další lekce> · 12 min“ s tlačítkem **Pokračovat** / **Začít**.
- Když žádný předmět lekce nemá, sekce se nezobrazí.

### 3.5 Čtečka lekce
- **`ReaderLayout`** (jako `FocusLayout`, bez navigace): nahoře tenká lišta – zpět na cestu učení, název lekce, štítek stylu, ukazatel **„stránka 3 / 8“** s ukazatelem průběhu, tlačítko **Obsah**, tlačítko **Aa** (nastavení sazby).
- **Sazba:**
  - text max ~68–72 znaků na řádek, řádkování 1,7, velikost 18 px (volitelně 16 / 18 / 20 px),
  - písmo: výchozí bezpatkové Inter, volitelně patkové (systémové `Georgia, Cambria, "Times New Roman", serif` – nic se nestahuje),
  - nadpisy stránky větší, klidné mezery mezi bloky,
  - světlý i tmavý režim (tmavý s nižším kontrastem textu, ne čistě bílý),
  - volba velikosti a písma se uloží do nastavení (`readerFontSize`, `readerFont`).
- **Stránky:** lekce je rozdělená na stránky podle `stranky` z formátu. Zobrazuje se vždy jedna stránka.
- **Listování:**
  - šipky **← →** na klávesnici, tlačítka **Předchozí / Další** dole,
  - `Home` / `End` = první / poslední stránka,
  - na mobilu tlačítka dole (žádné gesto, aby se nebilo s posunem textu),
  - po přechodu na stránku se fokus přesune na její nadpis a stránka se posune nahoru,
  - když je na stránce **povinný** blok „Zkontroluj se“ bez odpovědi, tlačítko Další je neaktivní s vysvětlením („Nejdřív odpověz na otázku výše“).
- **Obsah lekce:** na šířce ≥ 1280 px panel vlevo, jinak vysouvací dialog. Seznam stránek (nadpis stránky, jinak první nadpis `##` na stránce, jinak „Stránka N“), aktuální zvýrazněná, u stránek s bloky na porozumění ikona a stav (zodpovězeno / ne).
- **Pamatuje si místo:** po každém přechodu se uloží `lastPageId` do `lessonProgress`. Otevření lekce bez `?page` pokračuje tam, kde uživatel skončil. Číslo stránky je i v URL (`?page=3`, číslováno od 1), aby šlo odkazovat.
- **Úvodní stránka** (před první stránkou obsahu, počítá se jako stránka 1): název, cíl („Po této lekci budeš umět…“ jako odrážky), předpoklady s odkazy a stavem, návaznosti, odhad minut, obtížnost, zdroj.
- **Poslední stránka:** po posledním obsahu následuje stránka „Konec lekce“ (sekce 5.6).
- **Markdown + KaTeX + obrázky** přes komponentu `<Markdown>` jako v poznámkách. Obrázek jde otevřít v prohlížeči obrázků.
- Čtečka i bloky se načítají líně (samostatný chunk).

### 3.6 Učit se
- Nová dlaždice **Učebnice** s počtem rozečtených lekcí a odkazem na `/book`.
- Na stránce Učit se, v detailu předmětu a v okruhu (záložka **Lekce** vedle Poznámky / Karty / Obrázky) jsou odkazy do čtečky.

### 3.7 Editor lekce (`/book/:subjectId/lessons/:lessonId/edit`)
Základní editor, ne WYSIWYG:
- **Vlastnosti lekce:** název, okruh, styl (dědit / porozumění / paměť / mix), cíl (seznam řádků), předpoklady a návaznosti (výběr lekcí předmětu – editor nedovolí vytvořit cyklus), zdůvodnění pořadí, minuty, obtížnost, zdroj.
- **Pořadí lekcí** v cestě: šipky nahoru / dolů na stránce cesty učení (v rámci předmětu).
- **Stránky:** seznam vlevo (přidat, smazat, posunout, přejmenovat), vpravo bloky vybrané stránky.
- **Bloky:** přidat blok z nabídky typů, smazat, posunout. Každý typ má vlastní jednoduchý formulář (textová pole s Markdownem, u „Zkontroluj se“ stejné ovládání jako editor karty). Markdownová pole mají náhled a `Ctrl+V` pro vložení obrázku (sekce 5.4 v2).
- Náhled vybrané stránky tak, jak bude ve čtečce (vedle editoru na šířce ≥ 1280 px, jinak přepínač).
- Validace stejnými pravidly jako import (sekce 4.4) s chybou u pole. Uložení tlačítkem **Uložit** (jedna transakce), opuštění s neuloženými změnami se potvrzuje dialogem.
- Smazání lekce přes `confirmDialog`: smaže se i postup a odpovědi z bloků. Karty navázané na lekci zůstanou a vazbu ztratí (chovají se jako běžné karty okruhu).

---

## 4. Formát importu verze 3

### 4.1 Princip
- **Verze 3 = verze 2 + volitelné pole `styl` u předmětu a `lekce` v okruhu + volitelné vazby karet na lekci.** Verze 1 a 2 se dál přijímají beze změny.
- Lekce jsou **strukturované bloky v JSON**, ne vlastní syntaxe v Markdownu. Celý soubor validuje jedno zod schéma (`lib/import/schema.ts`).
- Klíče česky, `id` vždy `[a-z0-9-]+`.

### 4.2 Ukázka

```json
{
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
                { "typ": "odhadni", "id": "odhad-atp", "otazka": "Co myslíš – kde v buňce vzniká nejvíc energie a proč zrovna tam?", "odhaleni": "Většina ATP vzniká v mitochondriích, protože …" },
                { "typ": "text", "obsah": "Každá činnost buňky stojí energii. Platidlem je **ATP** …\n\n![Řez mitochondrií](obrazky/mitochondrie.svg)" },
                { "typ": "proc", "id": "proc-kristy", "otazka": "Proč je vnitřní membrána zvrásněná?", "odpoved": "Enzymy dýchacího řetězce sedí v membráně. Čím větší plocha, tím víc jich se vejde, tím víc ATP …" }
              ]
            },
            {
              "id": "overeni",
              "nadpis": "Ověř si to",
              "bloky": [
                { "typ": "kontrola", "id": "kontrola-1", "druh": "mcq", "otazka": "Svalová buňka potřebuje hodně energie. Co u ní čekáš?", "moznosti": ["Málo mitochondrií", "Hodně mitochondrií", "Žádné ribozomy"], "spravna": 1, "vysvetleni": "Víc práce = víc ATP = víc mitochondrií …", "povinna": true },
                { "typ": "vlastnimi-slovy", "id": "vlastni-1", "zadani": "Vysvětli kamarádovi, proč mitochondrie nemůže být hladký váček.", "vzor": "Protože plocha membrány omezuje, kolik …" },
                { "typ": "kroky", "id": "kroky-plocha", "nadpis": "Kolikrát víc plochy dají kristy?", "zadani": "Váček o povrchu 10 µm² …", "kroky": [
                  { "obsah": "Plocha bez krist: $S_0 = 10\\,\\mu m^2$", "proc": "To je výchozí stav pro porovnání." },
                  { "obsah": "Kristy zvětší plochu pětkrát: $S = 5 S_0 = 50\\,\\mu m^2$", "proc": "Údaj z přednášky – zvrásnění zvětší plochu asi 5×." }
                ] },
                { "typ": "rozbal", "nadpis": "Odkud se vzaly mitochondrie?", "obsah": "Endosymbiotická teorie …" }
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
        }
      ],
      "karty": [
        { "id": "bio-bunka-10", "typ": "flashcard", "otazka": "Proč má svalová buňka víc mitochondrií než tuková?", "odpoved": "Spotřebuje víc ATP …", "vysvetleni": "Logika: víc práce → víc energie → víc mitochondrií. Viz lekce „Proč buňka potřebuje mitochondrie“.", "lekce": "bio-bunka-l1", "stranka": "energie" }
      ]
    }
  ]
}
```

### 4.3 Nová pole

| Pole | Kde | Pravidlo |
|---|---|---|
| `verze` | kořen | `1`, `2` nebo `3`; pole z tabulky níže jen ve verzi 3 |
| `styl` | kořen (předmět), lekce | volitelné; `porozumeni` \| `pamet` \| `mix` |
| `stylZduvodneni` | kořen | volitelné; 1–2 věty, proč Claude styl zvolil (zobrazí se v náhledu importu) |
| `lekce` | okruh | volitelné; pole lekcí v doporučeném pořadí |
| `id` | lekce | **povinné**, `[a-z0-9-]+`, unikátní v souboru (v `content/` napříč všemi soubory); doporučený tvar `zkratka-okruh-l1` |
| `nazev` | lekce | povinné, neprázdné |
| `cil` | lekce | povinné; 1–6 neprázdných položek („Po této lekci budeš umět …“) |
| `predpoklady` | lekce | volitelné; id lekcí, které mají být dřív (sekce 4.5) |
| `navaznosti` | lekce | volitelné; id lekcí, kde se látka použije dál |
| `proc` | lekce | volitelné; 1–2 věty, proč je lekce v cestě právě tady |
| `minuty` | lekce | volitelné; celé číslo 3–60; když chybí, odhadne se (sekce 6.3) |
| `obtiznost` | lekce | volitelné; `1` lehká, `2` střední, `3` náročná (výchozí 2) |
| `zdroj` | lekce | volitelné |
| `stranky` | lekce | povinné; 1–30 stránek |
| `id` | stránka | volitelné, `[a-z0-9-]+`, unikátní v lekci; potřebné pro odkaz z karty a z pojmů |
| `nadpis` | stránka | volitelné |
| `bloky` | stránka | povinné; 1–20 bloků |
| `id` | blok | volitelné, `[a-z0-9-]+`, unikátní v lekci; **doporučené u interaktivních bloků** (podle něj se páruje uložená odpověď, sekce 7.3) |
| `lekce` | karta | volitelné; id lekce (v souboru nebo už uložené v předmětu) |
| `stranka` | karta | volitelné; id stránky v té lekci; jen spolu s `lekce` |

### 4.4 Typy bloků

| `typ` | Název v UI | Povinná pole | Volitelná pole | Chování |
|---|---|---|---|---|
| `text` | – | `obsah` (Markdown) | – | výklad |
| `odhadni` | Odhadni | `otazka`, `odhaleni` | `moznosti` (2–6) | nejdřív otázka; uživatel napíše odhad (nebo zvolí možnost, když jsou), teprve pak **Odkrýt**. Odhad se neznámkuje. |
| `proc` | Proč? | `otazka`, `odpoved` | – | otázka na důvod, vzorová odpověď s logikou pod tlačítkem **Ukázat odpověď** (volitelně si nejdřív napíše vlastní) |
| `kontrola` | Zkontroluj se | `otazka`, `druh` (`mcq` \| `truefalse` \| `open`), `vysvetleni` | `povinna` (bool, výchozí `false`) | `mcq`: `moznosti` + `spravna` (index); `truefalse`: `spravna` (bool); `open`: `odpoved` (vzor) + sebehodnocení. Pravidla jako u karet. Zpětná vazba správně / špatně + vysvětlení logiky. |
| `vlastnimi-slovy` | Vysvětli vlastními slovy | `zadani`, `vzor` | – | textové pole → **Porovnat** → vzor vedle mé odpovědi → sebehodnocení **pochopil jsem / částečně / ne** |
| `kroky` | Krok za krokem | `kroky` (2–15 × `{ obsah, proc }`) | `nadpis`, `zadani` | kroky se odkrývají po jednom (**Další krok**, klávesa `Enter` v bloku), u každého zdůvodnění; **Ukázat vše** |
| `rozbal` | Rozbal | `nadpis`, `obsah` | – | sbalený obsah pod tlačítkem (nativní `<details>`) |
| `pomucka` | Pomůcka | `obsah` | – | mnemotechnika, seskupení, příběh (styl `pamet`) |
| `hacek` | Logický háček | `obsah` | – | 1–3 věty, proč je to uspořádané / pojmenované takhle |
| `shrnuti` | Shrnutí | `body` (1–10 položek) | – | odrážky |
| `pojmy` | Klíčové pojmy | `pojmy` (1–30 × `{ pojem, vyznam, stranka? }`) | – | seznam; `stranka` = odkaz na stránku lekce, kde je pojem vysvětlený |

- Všechna textová pole bloků podporují Markdown, KaTeX a obrázky `obrazky/…` (ve verzi 3 i v lekcích).
- Neznámý `typ` bloku → chyba „neznámý typ bloku "xyz" – povolené jsou text, odhadni, …“.

### 4.5 Validace (vše s českou hláškou a místem, např. „Okruh 1 („Buňka“), lekce 2 („Mitóza“), stránka 3, blok 2“)
- **Unikátnost:** id lekcí v souboru; id stránek a bloků v lekci.
- **Odkazy:** `predpoklady`, `navaznosti` a `lekce` u karty odkazují na lekci v souboru. Odkaz na lekci, která v souboru není, je **varování** („předpoklad "bio-zaklady-l1" v balíčku není – pokud lekce v aplikaci je, vazba se zachová, jinak se vynechá“); při importu se dohledá mezi uloženými lekcemi předmětu (sekce 7.2).
- **`stranka`** u karty i u pojmu musí existovat v dané lekci (když je lekce v souboru).
- **Cykly v předpokladech:** graf předpokladů nesmí mít cyklus (ani přes uložené lekce při importu). Chyba vypíše cyklus: „Předpoklady tvoří kruh: bio-l1 → bio-l3 → bio-l1“. Lekce nesmí být svým vlastním předpokladem.
- **Pořadí:** když je předpoklad v cestě až **za** lekcí, je to varování („lekce "bio-l2" je v cestě před svým předpokladem "bio-l5"“), ne chyba.
- **Obrázky** v lekcích: každá cesta musí v balíčku existovat (stejně jako v poznámkách).
- **Verze:** pole z verze 3 ve verzi 1 nebo 2 → chyba „pole „lekce“ je jen ve formátu verze 3 – nastav "verze": 3“.
- **Limity:** nejvýš 100 lekcí v souboru (jinak chyba), lekce s více než 30 stránkami nebo stránka s více než 20 bloky → chyba.

### 4.6 Doplňovačka (cloze) – **návrh k rozhodnutí** (sekce 12)
Nový typ karty pro paměťové předměty:

```json
{ "typ": "doplnovacka", "text": "Hlavní město {{Francie}} je {{Paříž}}.", "vysvetleni": "…" }
```

- Každá mezera `{{…}}` je samostatná karta v SRS (sourozenci se v jednom dni nezobrazí po sobě). V opakování se zobrazí text se skrytou mezerou `[…]`, po otočení doplněné slovo zvýrazněné.
- Volitelně nápověda: `{{Paříž::hlavní město}}` → `[hlavní město]`.
- V kvízu a testu se doplňovačka chová jako otevřená otázka se sebehodnocením.
- Cena: nový typ v discriminated union `Card`, editor, import, CSV ne, ukázka, testy. Odhad: jeden menší milník (E).

---

## 5. Interaktivní bloky a konec lekce

### 5.1 Společné
- Každý interaktivní blok má výrazný rámeček s ikonou a názvem typu (Odhadni, Proč?, …), barva z tokenů motivu (ne z palety předmětů), dobře čitelné ve světlém i tmavém režimu.
- Ovládání klávesnicí, viditelný fokus, `aria-live` u zpětné vazby.
- Odpovědi a sebehodnocení se ukládají hned (`blockResponses`, sekce 8). Po návratu na stránku je blok ve stavu, ve kterém ho uživatel opustil (odkrytý, zodpovězený).
- U zodpovězeného bloku jde odpověď **zkusit znovu** (přepíše uloženou odpověď; počet pokusů se počítá).

### 5.2 Vyhodnocení (`lib/lesson/blocks.ts`, čisté funkce)
- `kontrola` `mcq` / `truefalse`: správně / špatně podle `spravna`.
- `kontrola` `open` a `vlastnimi-slovy`: sebehodnocení `ano` / `castecne` / `ne`; `ano` = správně, `castecne` = napůl, `ne` = špatně.
- `odhadni`, `proc`, `kroky`: jen stav „hotovo“ (odkryto). Neznámkuje se.
- **Skóre lekce** = (správně + ½ × částečně) / počet zodpovězených známkovaných bloků. Zobrazuje se jen na konci lekce a v cestě učení.

### 5.3 Povinný blok
`kontrola` s `"povinna": true` musí mít odpověď (jakoukoli, i špatnou), než jde listovat dál. Účel: zastavit se a zamyslet, ne trestat.

### 5.4 Klíčové pojmy
Pojem s `stranka` je odkaz – klik přejde na tu stránku a krátce ji zvýrazní. Pojem bez `stranka` je jen text.

### 5.5 Stav lekce
- **Nepřečteno:** lekce nikdy neotevřená.
- **Rozečteno:** otevřená, ale nedokončená.
- **Dokončeno:** uživatel na stránce Konec lekce potvrdil **Dokončit lekci**. Dokončení jde vrátit („Označit jako nedokončené“).

### 5.6 Stránka „Konec lekce“
- Nadpis **„Lekce dokončena“** (po potvrzení), shrnutí: čas čtení, skóre kontrolních bloků („Zkontroluj se: 4 / 5“), u „Vysvětli vlastními slovy“ rozložení sebehodnocení.
- Bloky, kde to nevyšlo (špatně / ne / částečně), jako seznam odkazů „Projdi si znovu: stránka 4 – Proč je vnitřní membrána zvrásněná?“.
- **Karty k lekci:** „K lekci patří 8 karet. Zařadit je do opakování?“ → **Zařadit do opakování** (sekce 7.1). Když už jsou zařazené: „Karty jsou v opakování (8)“ + odkaz na okruh.
- Podle stylu:
  - `porozumeni`: hlavní tlačítko **Dokončit lekci**, zařazení karet je druhé tlačítko,
  - `pamet`: hlavní tlačítko **Dokončit a zařadit karty do opakování** (jedna akce), text „U tohoto předmětu je hlavní práce v opakování.“,
  - `mix`: obě tlačítka stejně výrazná.
- Pak **„Další lekce: <doporučená>“** a **„Zpět na cestu učení“**.

---

## 6. Doporučení a odhad času

### 6.1 Doporučení další lekce (`lib/lesson/path.ts`)
- **Cesta** předmětu = lekce seřazené podle okruhů (`topic.order`) a v okruhu podle `lesson.order`.
- **Další doporučená lekce** = první lekce v cestě, která **není dokončená** a jejíž **předpoklady** (ty, které v aplikaci existují) **jsou všechny dokončené**.
- Když taková lekce není, ale nedokončené lekce existují (předpoklady leží až za nimi), doporučí se první nedokončená lekce v cestě.
- Když je vše dokončené → žádné doporučení, „Cesta je dokončená“.
- Text tlačítka: „Pokračovat: …“, když je lekce rozečtená, jinak „Začít: …“.
- Funkce dostane lekce, okruhy a postup jako parametry, nic si nečte sama. Testy: lineární cesta, větvení, chybějící předpoklad, předpoklad za lekcí, vše hotovo.

### 6.2 Kontrola cyklů (`lib/lesson/graph.ts`)
`findCycle(edges)` vrátí první nalezený cyklus jako seznam id, nebo `null`. Používá ho import, editor (výběr předpokladů nenabídne lekci, která by vytvořila cyklus) i `validate:content`.

### 6.3 Odhad času (`lib/lesson/estimate.ts`)
- Když lekce má `minuty`, platí.
- Jinak: slova textu / rychlost čtení + čas na bloky podle stylu:

| Styl | Rychlost čtení | Interaktivní blok | Krok v „Krok za krokem“ |
|---|---|---|---|
| `porozumeni` | 150 slov / min | 1,5 min | 0,5 min |
| `pamet` | 200 slov / min | 0,5 min | 0,3 min |
| `mix` | 175 slov / min | 1 min | 0,4 min |

- Výsledek zaokrouhlený nahoru na celé minuty, nejméně 2.
- Zbývající čas cesty = součet odhadů nedokončených lekcí; u rozečtené lekce poměrně podle zbývajících stránek.

---

## 7. Napojení na opakování (SRS), kvíz a test

### 7.1 Karty navázané na lekci
- Karta má volitelně `lessonId` a `lessonPageId`.
- **Nová** karta (bez stavu opakování) navázaná na lekci se **nezařadí** do denní fronty nových karet, dokud nejsou karty lekce **uvolněné** (`lessonProgress.cardsReleasedAt`). Nejdřív porozumět, pak opakovat.
- Uvolnění: tlačítko na konci lekce (sekce 5.6), v cestě učení u lekce a v okruhu u karet („Zařadit karty lekce do opakování“ – i bez přečtení lekce).
- Karty, které už stav opakování mají (např. byly v okruhu před tím, než dostaly vazbu), se chovají jako dosud.
- **Karty okruhu bez vazby na lekci se chovají přesně jako dosud.**
- V kvízu a zkušebním testu se karty lekcí používají vždy (zkouška se nečeká).
- V okruhu (záložka Karty) má karta navázaná na lekci štítek s názvem lekce; neuvolněná karta navíc „čeká na lekci“.

### 7.2 Import a vazby
- Lekce se páruje podle `id` ze souboru (`sourceKey`) v rámci předmětu, jako poznámky a karty. Opakovaný import stejného souboru = 0 změn. Změněná lekce = aktualizace, **postup čtení a odpovědi z bloků se zachovají**.
- Když stránka zmizí, uložené `lastPageId` se při otevření přesune na nejbližší existující stránku. Odpovědi bloků, které zmizely, zůstanou v databázi (nic se nemaže), ale nezobrazují se.
- `predpoklady`, `navaznosti` a `lekce` u karty se převedou z `id` ze souboru na interní id lekcí. Odkaz na lekci, která není v souboru ani v aplikaci, se vynechá s varováním v náhledu.
- Náhled importu ukáže u okruhu i lekce (nové / aktualizované / beze změny), počet stránek a bloků, styl a `stylZduvodneni`.
- Styl předmětu z importu se nastaví jen novému předmětu nebo předmětu, který styl ještě nemá. Ručně nastavený styl import nepřepíše.

### 7.3 Párování odpovědí z bloků
Odpověď se ukládá pod klíčem `lessonId + blockKey`. `blockKey` = `id` bloku, když ho má, jinak `<id nebo index stránky>-b<index bloku>`. Proto prompt i editor dávají interaktivním blokům `id`.

### 7.4 „Vysvětlit znovu“
- Když uživatel odpoví na kartu navázanou na lekci špatně, zobrazí se tlačítko **„Vysvětlit znovu“** (ikona `BookOpen`, s názvem lekce v `title`):
  - **opakování:** po hodnocení „Znovu“ (u kartičky) nebo po špatné odpovědi (výběr, pravda/nepravda),
  - **kvíz:** u špatné odpovědi a v přehledu chyb na konci,
  - **zkušební test:** jen v přehledu chyb na konci (během testu ne – běží čas).
- Klik otevře **čtečku v dialogu přes celé okno** na stránce `lessonPageId` (jinak na první stránce obsahu). Sezení učení zůstane, jak bylo, a po zavření dialogu pokračuje (stav je v `ActiveRun`). V dialogu je odkaz „Otevřít celou lekci“.
- Čistá funkce `explainTarget(card, lessons)` vrátí `{ lessonId, pageIndex } | null` (lekce smazaná, stránka smazaná → první stránka obsahu).

---

## 8. Datový model a migrace (Dexie verze 3)

### 8.1 Nové typy (`lib/model.ts`)

```ts
export type LearningStyle = 'porozumeni' | 'pamet' | 'mix';

export interface Lesson {
  id: string;            // UUID
  subjectId: string;
  topicId: string;
  order: number;         // pořadí v okruhu
  title: string;
  goals: string[];
  prerequisites: string[]; // interní id lekcí
  followUps: string[];     // interní id lekcí
  reason?: string;         // proč je lekce tady
  minutes?: number;
  difficulty: 1 | 2 | 3;
  style?: LearningStyle;   // jinak styl předmětu
  source?: string;
  pages: LessonPage[];
  sourceKey?: string;      // id lekce ze souboru
  imageRefs: string[];     // počítá collectLessonImageRefs
  createdAt: number;
  updatedAt: number;
}

export interface LessonPage { id: string; title?: string; blocks: LessonBlock[] }

export type LessonBlock =
  | { type: 'text'; id?: string; content: string }
  | { type: 'estimate'; id?: string; question: string; options?: string[]; reveal: string }
  | { type: 'why'; id?: string; question: string; answer: string }
  | { type: 'check'; id?: string; kind: 'mcq'; question: string; options: string[]; correctIndex: number; explanation: string; required: boolean }
  | { type: 'check'; id?: string; kind: 'truefalse'; question: string; correctBool: boolean; explanation: string; required: boolean }
  | { type: 'check'; id?: string; kind: 'open'; question: string; answer: string; explanation: string; required: boolean }
  | { type: 'ownWords'; id?: string; prompt: string; model: string }
  | { type: 'steps'; id?: string; title?: string; intro?: string; steps: { content: string; why: string }[] }
  | { type: 'expand'; id?: string; title: string; content: string }
  | { type: 'mnemonic'; id?: string; content: string }
  | { type: 'hook'; id?: string; content: string }
  | { type: 'summary'; id?: string; points: string[] }
  | { type: 'terms'; id?: string; terms: { term: string; meaning: string; pageId?: string }[] };

export interface LessonProgress {
  lessonId: string;        // primární klíč
  subjectId: string;
  startedAt: number;
  lastPageId?: string;
  lastOpenedAt: number;
  completedAt?: number;
  cardsReleasedAt?: number;
  readingMs: number;       // přibližný čas na stránkách (max 10 min na stránku)
}

export type SelfRating = 'ano' | 'castecne' | 'ne';

export interface BlockResponse {
  id: string;              // `${lessonId}:${blockKey}`
  lessonId: string;
  blockKey: string;
  kind: 'estimate' | 'why' | 'check' | 'ownWords' | 'steps';
  answerText?: string;
  answerIndex?: number;
  answerBool?: boolean;
  correct?: boolean;       // jen check mcq / truefalse
  selfRating?: SelfRating; // check open, ownWords
  revealed: boolean;
  attempts: number;
  answeredAt: number;
  studyDay: StudyDay;
}

export interface LessonActivity {
  id: string;            // `${studyDay}:${lessonId}`
  lessonId: string;
  subjectId: string;
  studyDay: StudyDay;
  readingMs: number;
}
```

- Interní názvy typů bloků jsou anglicky (`estimate`, `why`, …), import je převádí z českých (`odhadni`, `proc`, …). Převod je v `lib/import/convert.ts`.
- `Subject` dostane `style?: LearningStyle`.
- `Card` (`CardBase`) dostane `lessonId?: string` a `lessonPageId?: string`.
- `Settings` dostane `readerFontSize?: 16 | 18 | 20` a `readerFont?: 'sans' | 'serif'`.

### 8.2 Schéma Dexie

```ts
db.version(3)
  .stores({
    cards: 'id, topicId, type, sourceKey, starred, *imageRefs, lessonId',
    lessons: 'id, subjectId, topicId, [topicId+order], sourceKey, *imageRefs',
    lessonProgress: 'lessonId, subjectId, lastOpenedAt',
    blockResponses: 'id, lessonId',
    lessonActivity: 'id, lessonId, subjectId, studyDay',
  })
  .upgrade(() => { /* nové tabulky jsou prázdné, existující data se nemění */ });
```

- `lessonActivity` = čas čtení lekce v jednom studijním dni (`id` = `<studijní den>:<lessonId>`) – pro sérii dní a heatmapu (sekce 12, bod 2).
- `SCHEMA_VERSION = 3`. `allTables()` doplnit o nové tabulky (záloha, mazání všeho).
- **Žádná existující data se nemění ani nemažou.** Karty bez `lessonId` = běžné karty.

### 8.3 Záloha
- Záloha ZIP obsahuje nové tabulky. Migrace zálohy `2 → 3` doplní `lessons: []`, `lessonProgress: []`, `blockResponses: []`, `lessonActivity: []`. Obnova zálohy verze 1 i 2 (ZIP i JSON) dál funguje.
- Zod schéma zálohy (`lib/backup.ts`) přijme nová volitelná pole u `subjects`, `cards` a `settings`.

### 8.4 Obrázky a mazání
- `collectLessonImageRefs(lesson)` projde všechna textová pole všech bloků. `imageRefs` se přepočítá při každém uložení lekce.
- Úklid nepoužitých obrázků (`deleteUnusedImages`, úklid v Nastavení) bere v úvahu i `lessons.imageRefs`.
- **Smazání okruhu** smaže i jeho lekce, postup a odpovědi. **Smazání předmětu** totéž. **Smazání lekce:** postup a odpovědi se smažou, karty zůstanou a ztratí `lessonId` / `lessonPageId`, z ostatních lekcí se odstraní odkazy v `prerequisites` / `followUps`. Vše v jedné transakci včetně úklidu obrázků.
- **Smazání ukázkových dat** smaže i ukázkové lekce.

### 8.5 Obsah z repozitáře (`content/`)
`validate:content`, `balicek:check` a synchronizace `content/` umí verzi 3. Id lekcí jsou v `content/` povinná a unikátní napříč všemi soubory (stejně jako u karet). Synchronizace zachová postup čtení.

---

## 9. Prompty pro AI

### 9.1 Kde
- `lib/import/prompt.ts`: upravit **Balíček s obrázky**, přidat **Učebnice (lekce)**. Prompt „Jen text (JSON)“ zůstává (bez lekcí).
- Nápověda k importu: třetí záložka **Učebnice (lekce)**. Doporučení: „Pro výklad ke čtení použij prompt Učebnice. Pro rychlé karty a poznámky Balíček s obrázky.“
- `docs/balicek.md`: oba prompty a postup.
- Ukázka v promptu Učebnice se odvozuje kódem ze stejné ukázky jako v aplikaci (`sampleJson.ts`), test hlídá platnost.

### 9.2 Úprava promptu „Balíček s obrázky“
Doplnit:
- rozhodni styl předmětu (`porozumeni` / `pamet` / `mix`) podle látky a krátce ho zdůvodni ve `stylZduvodneni`; formát `"verze": 3`,
- poznámky piš vlastními slovy s logikou (proč → intuice → příklad → definice), nic jako holý fakt, když to jde zdůvodnit,
- poměr typů karet podle stylu (`porozumeni`: méně karet, převážně proč / jak / co když; `pamet`: hodně krátkých karet, jedna informace na kartu, oba směry, kde to dává smysl),
- ve `vysvetleni` každé karty krátká logika nebo souvislost, pokud existuje.

### 9.3 Prompt „Učebnice (lekce)“ – obsah (přesné znění v milníku D)
Claudovi výslovně řekne, že má **vysvětlovat logiku a odvození, ne sepisovat fakta**. Konkrétně:
1. Z materiálů sestav **cestu učení**: lekce po ~10–20 minutách, seřazené od základů k pokročilému. U každé `cil`, `predpoklady`, `navaznosti` a `proc` (krátké zdůvodnění pořadí).
2. Rozhodni styl předmětu (a případně jednotlivých lekcí) a zdůvodni ho.
3. Piš vlastními slovy podle hlavního principu (sekce 1): proč → intuice / analogie → řešený příklad → přesná definice; vzorce odvozuj; pojmy vysvětli dřív, než je použiješ; dávej protipříklady a upozorňuj na časté chyby v úvaze. U stylu `pamet`: krátce, tabulky, „Pomůcka“ a „Logický háček“.
4. Každou 1–2 stránky dej blok na porozumění („Odhadni“, „Proč?“, „Zkontroluj se“ nebo „Vysvětli vlastními slovy“). U každého odvození nebo výpočtu „Krok za krokem“. Na konci lekce „Shrnutí“ a „Klíčové pojmy“ s odkazy na stránky.
5. Otázky v blocích ověřují pochopení (proč, co se stane když, kde je chyba v úvaze), ne doslovné znění.
6. Ke každé lekci vytvoř karty navázané na lekci (`lekce`, `stranka`): převážně „proč / jak / co když“ a použití na nový příklad; čisté memorovací kartičky jen tam, kde to jinak nejde (značky, konstanty, názvy). Ve `vysvetleni` každé karty logika a odkaz na lekci.
7. Interaktivním blokům dej `id`, stránkám `id`.
8. Nic si nevymýšlej nad rámec podkladů. Uváděj `zdroj`. Zdvoj zpětná lomítka v JSON. Obrázky jako v balíčku (WebP, ≤ 1600 px, jen užitečné).
9. Výstup: ZIP `balicek.json` + `obrazky/` ve formátu verze 3 podle ukázky.

---

## 10. Milníky

Každý milník = pull request do `main`. Před otevřením musí projít `typecheck`, `lint`, `test`, `validate:content` a `build` bez chyb a varování. Nezvyšovat `chunkSizeWarningLimit`.

- **A – Data, formát a import:**
  - model a Dexie v3, migrace zálohy 2 → 3, `allTables`,
  - zod schéma verze 3 (lekce, bloky, vazby karet), převod do modelu, validace (unikátnost, odkazy, cykly, pořadí, limity, obrázky),
  - plán sloučení s lekcemi a zápis v jedné transakci, náhled importu s lekcemi a stylem,
  - `content/`, `validate:content`, `balicek:check`,
  - mazání (okruh, předmět, lekce, ukázková data) a úklid obrázků s lekcemi,
  - fronta nových karet respektuje neuvolněné lekce.
- **B – Čtečka a cesta učení:**
  - navigace Učebnice, routy, `ReaderLayout`,
  - přehled `/book`, cesta učení předmětu, doporučení na Nástěnce a v Učit se, záložka Lekce v okruhu,
  - čtečka: sazba, stránky, listování, obsah, „stránka 3 / 8“, pamatování místa, úvodní stránka; bloky zatím jen statické (text, rozbal, pomůcka, háček, shrnutí, pojmy),
  - přepnutí stylu u předmětu.
- **C – Interaktivní bloky a napojení na SRS:**
  - Odhadni, Proč?, Zkontroluj se (vč. povinného), Vysvětli vlastními slovy, Krok za krokem, ukládání odpovědí,
  - stránka Konec lekce, dokončení lekce, uvolnění karet do opakování,
  - „Vysvětlit znovu“ v opakování, kvízu a testu (čtečka v dialogu).
- **D – Editor, prompty, ukázky, dokumentace:**
  - editor lekce a pořadí lekcí,
  - prompty (úprava Balíčku s obrázky + Učebnice), Nápověda, `docs/balicek.md`,
  - ukázková data: 2–3 krátké lekce v „Ukázka – Biologie“ se všemi typy bloků a vlastními SVG,
  - `CLAUDE.md` (struktura, formát v3, hlavní princip pro tvorbu obsahu), README (sekce Učebnice + snímek).
- **E – Doplňovačka (jen pokud ji schválíš, sekce 4.6).**

---

## 11. Testy (Vitest)

- **Formát v3:** ukázka projde; verze 1 a 2 projdou beze změny; každý typ bloku – povinná pole a české hlášky s místem; pole v3 ve verzi 2 = chyba; duplicitní id lekce / stránky / bloku; odkaz na neexistující stránku; limity.
- **Graf:** `findCycle` (bez cyklu, smyčka na sebe, delší cyklus, cyklus přes uložené lekce), varování „předpoklad za lekcí“.
- **Cesta učení:** výběr další lekce (lineární, větvení, chybějící předpoklad, předpoklad za lekcí, vše hotovo), stav lekce, zbývající čas.
- **Odhad času** podle stylu.
- **Stránkování ve čtečce:** index ↔ id stránky, úvodní a koncová stránka, přesun `lastPageId` na existující stránku, povinný blok blokuje další stránku.
- **Bloky:** vyhodnocení (mcq, truefalse, open se sebehodnocením, vlastními slovy), skóre lekce, `blockKey`.
- **Slučování:** nová / aktualizovaná / beze změny lekce; opakovaný import = 0 změn; postup a odpovědi se zachovají; převod id → interní id; odkaz na uloženou lekci; obrázky v lekcích (`obrazek:<id>`).
- **Fronta:** nová karta neuvolněné lekce se nezařadí; po uvolnění ano; karta bez lekce beze změny; kvíz a test karty lekcí berou.
- **„Vysvětlit znovu“:** `explainTarget` (stránka existuje / smazaná / lekce smazaná).
- **Záloha:** ZIP tam a zpět s lekcemi; obnova zálohy verze 2 (migrace 2 → 3) a verze 1; upgrade databáze 2 → 3 nic nesmaže.
- **Repozitáře (fake-indexeddb):** zápis importu s lekcemi, smazání lekce / okruhu / předmětu (kaskáda a odpojení karet), úklid obrázků, uvolnění karet, ukládání odpovědí a postupu.
- **Obrázky:** `collectLessonImageRefs`.
- **Skripty:** `balicek:check` na balíčku v3 (platný, cyklus, chybějící obrázek v lekci).
- **Prompty:** obsahují aktuální ukázku a ta je platná.

---

## 12. Rozhodnutí (schváleno 4. 12. 2026)

Uživatel schválil zadání a zbylá rozhodnutí nechal na Claudovi:

1. **Doplňovačka (cloze):** ano, jako milník E podle sekce 4.6 (po milníku D).
2. **Čtení a série dní:** den, kdy uživatel jen četl lekci, se počítá do série dní a do heatmapy. Do úspěšnosti karet ani do grafu správně / chybně se nepočítá.
3. **Zamykání lekcí:** lekce se nezamykají, aplikace jen doporučuje (výslovné přání uživatele).
4. **Písmo čtečky:** výchozí bezpatkové Inter, volitelně patkové (systémové).

---

## 13. Kritéria hotové verze 3

- V navigaci je Učebnice. Předmět ukáže cestu učení s postupem, odhadem času a tlačítkem „Pokračovat: …“. Stejné doporučení je na Nástěnce.
- Pošlu Claudovi materiály s promptem „Učebnice (lekce)“, dostanu ZIP, přetáhnu ho do aplikace a v náhledu vidím lekce, styl a jeho zdůvodnění. Po importu lekce čtu jako knihu (stránky, ← →, obsah, „stránka 3 / 8“, místo se pamatuje), ve světlém i tmavém režimu, s obrázky a vzorci.
- Všechny typy bloků fungují a odpovědi se pamatují. Povinný blok nepustí dál bez odpovědi.
- Po dokončení lekce zařadím její karty do opakování; dřív se nové karty lekce do fronty nedostanou. Karty bez lekce se chovají jako dosud.
- Po chybné odpovědi na kartu navázanou na lekci otevře „Vysvětlit znovu“ správnou stránku a sezení pak pokračuje.
- Opakovaný import stejného balíčku hlásí 0 změn a zachová postup čtení. Cyklus v předpokladech import odmítne s jasnou hláškou.
- Lekce jde upravit v editoru (vlastnosti, stránky, bloky) a smazat.
- Aktualizace z verze 2 na verzi 3 nesmaže žádná data. Záloha ZIP obsahuje lekce a postup; obnova staré zálohy verze 1 i 2 funguje.
- `typecheck`, `lint`, `test`, `validate:content` a `build` projdou bez chyb a varování.
