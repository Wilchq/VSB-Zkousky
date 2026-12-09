# VŠB Zkoušky

Webová aplikace na učení ke zkouškám – učebnice s lekcemi ke čtení, kartičky s opakováním v rozestupech,
kvízy, zkušební testy a studijní balíčky s obrázky. Je primárně pro počítač (Chrome, Edge, Firefox), funguje offline,
jde nainstalovat jako aplikace a na mobilu zůstává použitelná. Nemá žádný server: všechna data
jsou jen v tvém prohlížeči.

**Adresa:** https://wilchq.github.io/VSB-Zkousky/

![Nástěnka](docs/screenshots/nastenka.webp)

## Co aplikace umí

- **Učebnice:** výklad rozdělený do krátkých lekcí, seřazených do cesty učení od základů. Lekce se čte
  po stránkách a vysvětluje logiku (proč → intuice → příklad → definice). Na stránkách jsou otázky
  na porozumění: odhadni předem, proč to tak je, zkontroluj se, řekni vlastními slovy, řešení krok za krokem.
  Karty lekce se do opakování zařadí, až ji dočteš, a u špatné odpovědi v opakování nebo testu je tlačítko
  **Vysvětlit znovu**, které otevře příslušnou stránku lekce. Lekce jde napsat i v editoru s náhledem.
  Čtení se počítá do série a heatmapy.
- **Skripta:** rychlá cesta přes celou látku – všechny poznámky předmětu na jedné stránce za sebou
  (okruh = kapitola, poznámka = podkapitola). Vlevo sbalitelný obsah se zvýrazněním aktuální sekce, aplikace si pamatuje,
  kde jsi skončil (**Pokračovat ve čtení**), a skripta jdou vytisknout nebo uložit jako PDF. V Učebnici se mezi
  lekcemi a skripty přepíná přepínačem **Lekce | Skripta**, v detailu předmětu je tlačítko **Číst skripta**.
  I stovky poznámek se načítají plynule – text se vykresluje postupně při posouvání.
- **Předměty a okruhy** s datem zkoušky a odpočtem. Každý okruh má záložky Poznámky, Karty a Obrázky.
- **Poznámky** v Markdownu se vzorci (KaTeX) a obrázky. Při čtení je vpravo obsah, který zvýrazňuje aktuální sekci.
- **Pět typů karet:** kartička, výběr z možností, pravda/nepravda, otevřená otázka a doplňovačka
  (`{{odpověď}}` v textu – každá mezera je samostatná karta). Karta může mít obrázek u otázky.
- **Opakování v rozestupech** (SM-2) s hodnocením Znovu / Těžké / Dobré / Snadné a denními limity.
  Studijní den začíná ve 4:00, takže učení po půlnoci se počítá do předchozího dne.
- **Kvíz** z vybraných okruhů a **zkušební test** s časovým limitem, známkou a rozborem chyb.
- **Studijní balíčky (.zip)** s poznámkami, kartami a obrázky. Přetáhneš je kamkoli do okna a před uložením vidíš náhled.
  Opakovaný import nic neduplikuje a zachová postup učení.
- **Obrázky:** vložení přes `Ctrl+V`, galerie okruhu, prohlížeč s přiblížením. Fungují i offline.
- **Statistiky:** série dní, heatmapa za rok, správné a chybné odpovědi po dnech, úspěšnost po okruzích s tlačítkem
  „Procvičit“ a vývoj zkušebních testů.
- **Záloha do jednoho ZIPu** včetně obrázků. Obnovit jde i starší zálohu JSON.
- Světlý i tmavý režim, ovládání klávesnicí (`?` ukáže zkratky) a čeština všude.

| Cesta učení | Lekce s otázkou na porozumění |
|---|---|
| ![Cesta učení předmětu s lekcemi](docs/screenshots/ucebnice.webp) | ![Stránka lekce s řešením krok za krokem](docs/screenshots/lekce.webp) |
| **Editor lekce** | **Čtení poznámek** |
| ![Editor lekce](docs/screenshots/editor-lekce.webp) | ![Čtení poznámek s obrázkem](docs/screenshots/poznamky.webp) |
| **Opakování karet** | **Statistiky** |
| ![Opakování karet v tmavém režimu](docs/screenshots/opakovani.webp) | ![Statistiky](docs/screenshots/statistiky.webp) |
| **Náhled importu balíčku** | |
| ![Náhled importu balíčku s obrázky](docs/screenshots/import.webp) | |

## Zvýrazňování a příprava na zkoušku

Ve skriptech i při čtení okruhu stačí označit text myší (na mobilu dlouhým stiskem) – objeví se lišta se čtyřmi
barvami s pevným významem: **žlutá** = důležité, **zelená** = definice / pojem, **modrá** = příklad,
**červená** = nechápu / zeptat se. Klávesa `H` zvýrazní výchozí (žlutou) barvou, `1`–`4` zvolí barvu. Zvýraznit jde
i přes víc odstavců, seznam nebo tabulku; vzorec se zvýrazní vždy celý. Kliknutím na zvýraznění změníš barvu, připíšeš
krátkou poznámku (ukáže se při najetí a jako značka na okraji) nebo ho smažeš – smazání jde vrátit.

Zvýraznění se ukládají zvlášť, text poznámky se nemění. Aplikace si pamatuje citovaný text s kouskem okolí, takže
zvýraznění najde i po úpravě poznámky nebo opětovném importu. Co se už najít nedá, nesmaže – ukáže to
v seznamu **Zvýraznění, která už nesedí**, kde je můžeš smazat nebo skrýt. Zvýraznění jsou součástí zálohy.
V nabídce zvýraznění je i **Udělat kartu** – otevře novou kartu v okruhu předvyplněnou z textu a po uložení
se vrátíš na stejné místo ve skriptech.

Ve skriptech má každá poznámka i každý nadpis na okraji vlaječku s prioritou: **Na zkoušku** (výrazný pruh a štítek),
**Okrajově** (bez označení) a **Nepotřebuju** (sekce se ztlumí a sbalí, jde rozbalit). Podsekce bez vlastní priority
ji zdědí. Nahoře je filtr **Vše / Jen na zkoušku / Jen ještě neumím / Jen zvýrazněné** – poslední ukáže jen zvýrazněné úryvky s okolím
a nadpisem sekce, kliknutím skočíš na místo v textu. Obsah vlevo ukazuje tečkou sekce na zkoušku a počet zvýraznění,
pod názvem předmětu je souhrn („Na zkoušku: 14 z 40 sekcí · 63 zvýraznění“) s odhadem času čtení. Tisk / PDF
zachová zvýraznění (podbarvení i podtržení rozlišitelné černobíle) a respektuje zvolený filtr. Priority se ukládají
zvlášť podle nadpisu, takže vydrží i úpravu poznámky nebo přejmenování nadpisu.

## Skripta, ze kterých se učí: boxy a režim Zakrýt

Poznámky můžou obsahovat barevné boxy ve stylu GitHub alerts – řádek `> [!kostka]` a pod ním citovaný text:
**V kostce** (`kostka`), **Definice** (`definice`), **Příklad** (`priklad`), **Nesplést** (`nesplest`), **Pomůcka**
(`pomucka`) a **Pozor** (`pozor`). Každý má ikonu a barvu, čte se ve světlém i tmavém režimu a tiskne se. Neznámý typ
zůstane obyčejnou citací. Tabulky mají zvýrazněné záhlaví, tučný první sloupec, pruhované řádky a na úzké obrazovce
se posouvají do strany.

Slova v `{{…}}` se zobrazí normálně (jen jemně podtržená). Tlačítko **Zakrýt** (klávesa `Z`) ve skriptech, při čtení
okruhu i v lekci je rozmaže – vybav si je a kliknutím (nebo Enterem) je odkryj; `{{odpověď::nápověda}}` místo rozmazání
ukáže nápovědu. U starších poznámek bez `{{…}}` se zakryjí tučné pojmy a všechny sloupce tabulek kromě prvního.
Zvýraznění zůstávají vidět. Na konci každé sekce je v režimu Zakrýt **Umím / Ještě ne**; stav se ukládá, filtr
**Jen ještě neumím** ukáže jen to, co ještě nejde, a pod názvem předmětu je souhrn („Umím 40 z 106 sekcí na zkoušku“).

Prompt **Skripta z prezentace** už píše skripta takhle (V kostce na začátku, krátké podsekce, srovnání v tabulkách,
definice doslova, příklady, `{{…}}` u klíčových slov). Starší skripta převede u okruhu akce **Přepracovat do nové
podoby**: zkopíruje prompt s textem poznámek, Claude ho jen přestrukturuje a JSON vložíš zpátky – poznámky se nahradí
podle id, původní znění zůstane (přepínač **Původní znění** u poznámky) a náhled importu předem odhadne, kolik
zvýraznění přestane sedět.

## Myšlenková mapa

V Učebnici přepni **Lekce | Skripta | Mapa** (u kurzu tlačítko **Mapa**) a uvidíš, co kam patří a jak co navazuje –
i napříč okruhy. Kostru mapy aplikace skládá sama ze struktury: předmět → okruhy → lekce a poznámky → pojmy
z lekcí a nadpisy skript, mezi lekcemi vazby *předpoklad*. Když přibude obsah, kostra se doplní a tvoje úpravy zůstanou.

- **Plátno:** posun tažením, zoom kolečkem nebo dvěma prsty, rozvržení *Strom* (shora dolů) nebo *Radiálně*.
  Uzly jde přetáhnout (pozice se uloží), **Srovnat znovu** vrátí automatické rozvržení. Větve se sbalují tlačítkem
  pod uzlem, nahoře je hledání, filtr podle okruhu a **Jen na zkoušku** (uzly navázané na sekce skript označené
  „Na zkoušku“ mají odznak). Najetí na uzel zvýrazní jeho sousedy a ostatní ztlumí.
- **Vazby:** *obsahuje* (celek → část), *vede k* (příčina → důsledek), *předpoklad*, *příklad*, *protiklad*, *souvisí*
  – hierarchické plnou čarou, ostatní přerušovaně s popiskem; legenda je v rohu plátna.
- **Panel uzlu** (klik): popis, souvislosti s typem vazby, **Otevřít výklad** (lekce na správné stránce, nebo sekce
  ve skriptech) a karty k pojmu.
- **Úpravy:** *Přidat uzel*, *Navázat uzel*, propojení tažením z modrého úchytu vybraného uzlu na jiný uzel (zvolíš typ
  a popisek), úprava názvu, popisu, typu vazby; smazání vždy s **Vrátit**.
- **Nechat Clauda propojit:** aplikace sestaví prompt s osnovou předmětu (okruhy, lekce, pojmy, nadpisy skript
  a uzly, které už v mapě jsou). Claude vrátí JSON **formátu verze 5** (objekt `mapa`), ten vložíš Ctrl+V na stránce
  mapy nebo na Importu. Náhled ukáže, kolik uzlů a vazeb přibude; import nic nesmaže, nezmění ruční uzly ani pozice
  a opakovaný import aktualizuje uzly podle `id`. Šablona promptu je i v Import → Nápověda → Myšlenková mapa.
- **Jak souvisí:** vyber dva uzly (nebo na ně klikni) – aplikace najde nejkratší cestu, zvýrazní ji a popíše větou.
- **Procvičit:** *Poskládej si sám* rozhází uzly větve (vybraný uzel, okruh ve filtru nebo celý předmět) a ty je
  propojíš; **Porovnat** ukáže správné, s jiným typem, chybějící a navíc. *Vybav si* skryje názvy uzlů větve –
  vybavíš si je, klikem odkryješ a ohodnotíš *Vím / Nevím* (u Nevím je **Otevřít výklad**). Výsledky se ukládají.
- **Export:** PNG, SVG a tisk celé zobrazené mapy (barvy aktuálního motivu).
- Ukázkový předmět má malou mapu s vazbami napříč okruhy.
- Mapa je součástí zálohy; smazáním předmětu, kurzu nebo okruhu zmizí i jeho mapa.

## Kurzy

Kurz je vlastní téma, které ti Claude postaví z kvalitních webových zdrojů (dokumentace, univerzitní kurzy,
uznávaní autoři) – třeba „Python od nuly“ nebo „Základy strojového učení“. Uvnitř funguje stejně jako učebnice:
moduly s cestou lekcí, čtečka s otázkami na porozumění a karty, které jdou do denního opakování (u každého kurzu
jde vypnout). Kurzy se nemíchají s předměty: nejsou v Předmětech, Učebnici, nejbližších zkouškách ani v testu.
Mají vlastní položku **Kurzy** v navigaci a ve Statistikách jde přepínat *Předměty / Kurzy / Vše*.

Jak vznikne kurz:

1. **Kurzy → Nový kurz** – vyplň, co se chceš naučit (povinné), proč, co už umíš, kolik času tomu dáš,
   zaměření (teorie / praxe / obojí) a jazyk zdrojů. Koncept formuláře se pamatuje.
2. **Kopírovat prompt** a **Otevřít Claude** – v chatu zapni vyhledávání na webu a prompt odešli. Claude najde
   zdroje, navrhne 2–3 varianty a po tvém výběru postaví kurz (po nejvýš 5 lekcích na odpověď).
3. Zkopíruj JSON z odpovědi a stiskni **Ctrl+V** kdekoli na stránce Kurzy (nebo na Importu) – otevře se náhled
   importu. Každou další část vlož stejně.

Detail kurzu ukazuje popis, cíle, moduly s cestou lekcí, **Zdroje kurzu** (odkazy), přepínač *Karty v denním
opakování* a tlačítko **Doplnit modul**: napíšeš, o čem má modul být, a aplikace složí prompt pro pokračování
s názvem a variantou kurzu a se všemi existujícími moduly, lekcemi a id – nový modul se pak sloučí do kurzu bez duplicit.


- Kurz se importuje jako JSON **formátu verze 4** = lekce verze 3 + objekt `kurz` (varianta, popis, cíle a zdroje
  s odkazy `https://…`). Další části kurzu („Napiš pokračuj“) se stejným `predmet` a `kurz` se doplní do stejného
  kurzu, nic se nezduplikuje. Když se název kurzu shoduje s předmětem (nebo naopak), náhled importu to ukáže jako chybu.
- Blok **Úkol** (`ukol`): zadání, nápověda za tlačítkem a řešení za tlačítkem *Ukázat řešení*; potom se ohodnotíš
  (*Zvládl/a jsem / Částečně / Ne*). Kód se nikdy nespouští.
- Bloky kódu v Markdownu (` ```python … ``` `) mají zvýraznění syntaxe (načítá se jen použitý jazyk) a tlačítko
  *Kopírovat*. Zdroj lekce, poznámky nebo karty zapsaný jako `https://…` nebo `Název – https://…` je odkaz.
  Odkazy se otevírají v nové kartě a povolené jsou jen adresy http(s).
- Ukázková data obsahují i malý kurz **Ukázka – Python** (2 moduly, 3 lekce, úkoly s kódem).

## Instalace na počítač

V Chrome nebo Edge otevři adresu aplikace a klikni na ikonu instalace vpravo v adresním řádku
(obrazovka se šipkou). Jde to i v aplikaci přes **Nastavení → Instalace → Nainstalovat aplikaci**.
Nainstalovaná aplikace se otevírá ve vlastním okně, má ikonu na ploše a funguje bez internetu.

## Kde jsou data a proč zálohovat

- Všechno (předměty, kurzy, karty, postup učení, obrázky, nastavení) je uložené v IndexedDB **jen v tomto prohlížeči
  a jeho profilu**. Nic se nikam neodesílá.
- Vymazání dat prohlížeče (*soubory cookie a data webů*) smaže i data aplikace. V jiném prohlížeči nebo profilu
  jsou jiná data.
- Proto si pravidelně stahuj zálohu: **Nastavení → Data a záloha → Stáhnout zálohu**. Záloha je jeden soubor `.zip`
  včetně všech obrázků a jde z něj obnovit všechno v čistém prohlížeči. Aplikace sama připomene, když je záloha
  starší než týden.

## Jak přidávat studijní materiály

Formát balíčku je popsaný v [`docs/balicek.md`](docs/balicek.md) a v aplikaci na stránce **Import → Nápověda**.
Jsou tři cesty:

**A – Claude v chatu (běžná cesta)**
1. V aplikaci otevři *Import → Nápověda* a zkopíruj prompt **„Učebnice (lekce)“** (výklad ke čtení),
   **„Skripta z prezentace“** (jedna přednáška = jeden okruh souvislého textu, rychlé přečtení celé látky)
   nebo **„Balíček s obrázky“** (rychlé karty a poznámky).
2. Pošli ho Claudovi spolu s materiály (PDF přednášky, prezentace, fotky poznámek).
3. Stáhni ZIP, který Claude vytvoří, a přetáhni ho kamkoli do okna aplikace. Zkontroluj náhled a potvrď import.
   U skript bez obrázků Claude odpoví jen JSON – ten vlož na stránce Import. Když se přednáška nevejde do jedné
   odpovědi, pokračování se stejným `predmet` a `nazev` okruhu se doplní do stejného okruhu, nic se nezduplikuje.

**B – Claude Code lokálně (hodně materiálů najednou)**
1. Podklady dej do složky `materialy/<předmět>/` (je mimo git).
2. Claude Code podle promptu připraví balíček do `balicky/<předmět>-<téma>/` (`balicek.json` + `obrazky/`).
3. Zkontroluj a zabal ho:

   ```bash
   npm run balicek:check -- balicky/<název>
   npm run balicek:pack -- balicky/<název>
   ```

4. Výsledný `balicky/<název>.zip` přetáhni do aplikace.

**C – obsah v repozitáři (`content/`)**
Soubory `content/*.json` nebo složky `content/<název>/` se při startu aplikace samy sloučí do databáze.
**Repozitář je veřejný**, takže sem patří jen vlastní texty a vlastní obrázky, nikdy materiály převzaté
z přednášek (autorská práva). Před pushem spusť `npm run validate:content`.

## Vývoj

Potřebuješ Node.js 22 nebo novější.

```bash
npm install
npm run dev
```

| Příkaz | Co dělá |
|---|---|
| `npm run dev` | vývojový server |
| `npm run build` | produkční build (musí projít bez chyb i varování) |
| `npm run preview` | náhled buildu – test offline režimu a instalace |
| `npm test` | testy (Vitest) |
| `npm run typecheck` | kontrola typů |
| `npm run lint` | ESLint bez tolerance varování |
| `npm run validate:content` | kontrola obsahu ve složce `content/` |
| `npm run balicek:check -- <složka nebo .zip>` | kontrola studijního balíčku |
| `npm run balicek:pack -- <složka>` | kontrola a zabalení balíčku do `balicky/<název>.zip` |

Technologie: Vite, React, TypeScript, Tailwind CSS, Dexie (IndexedDB), Zustand, zod, react-markdown s KaTeX,
fflate a vite-plugin-pwa. Konvence projektu jsou v [`CLAUDE.md`](CLAUDE.md), zadání v [`docs/zadani.md`](docs/zadani.md)
a [`docs/zadani-v2.md`](docs/zadani-v2.md).

## Nasazení na GitHub Pages

Nasazuje se automaticky přes GitHub Actions při každém pushi do `main`, a jen když projdou typecheck, lint,
testy, kontrola obsahu i build. Pull requesty se jen kontrolují. Jediný ruční krok je jednou nastavit:

**Settings → Pages → Build and deployment → Source = „GitHub Actions“**
