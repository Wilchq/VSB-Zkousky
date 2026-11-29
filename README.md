# VŠB Zkoušky

Webová aplikace na učení ke zkouškám – kartičky s opakováním v rozestupech, kvízy, zkušební testy
a studijní balíčky s obrázky. Je primárně pro počítač (Chrome, Edge, Firefox), funguje offline,
jde nainstalovat jako aplikace a na mobilu zůstává použitelná. Nemá žádný server: všechna data
jsou jen v tvém prohlížeči.

**Adresa:** https://wilchq.github.io/VSB-Zkousky/

![Nástěnka](docs/screenshots/nastenka.webp)

## Co aplikace umí

- **Předměty a okruhy** s datem zkoušky a odpočtem. Každý okruh má záložky Poznámky, Karty a Obrázky.
- **Poznámky** v Markdownu se vzorci (KaTeX) a obrázky. Při čtení je vpravo obsah, který zvýrazňuje aktuální sekci.
- **Čtyři typy karet:** kartička, výběr z možností, pravda/nepravda a otevřená otázka. Karta může mít obrázek u otázky.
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

| Čtení poznámek | Opakování karet |
|---|---|
| ![Čtení poznámek s obrázkem](docs/screenshots/poznamky.webp) | ![Opakování karet v tmavém režimu](docs/screenshots/opakovani.webp) |
| **Náhled importu balíčku** | **Statistiky** |
| ![Náhled importu balíčku s obrázky](docs/screenshots/import.webp) | ![Statistiky](docs/screenshots/statistiky.webp) |

## Instalace na počítač

V Chrome nebo Edge otevři adresu aplikace a klikni na ikonu instalace vpravo v adresním řádku
(obrazovka se šipkou). Jde to i v aplikaci přes **Nastavení → Instalace → Nainstalovat aplikaci**.
Nainstalovaná aplikace se otevírá ve vlastním okně, má ikonu na ploše a funguje bez internetu.

## Kde jsou data a proč zálohovat

- Všechno (předměty, karty, postup učení, obrázky, nastavení) je uložené v IndexedDB **jen v tomto prohlížeči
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
1. V aplikaci otevři *Import → Nápověda* a zkopíruj prompt **„Balíček s obrázky“**.
2. Pošli ho Claudovi spolu s materiály (PDF přednášky, prezentace, fotky poznámek).
3. Stáhni ZIP, který Claude vytvoří, a přetáhni ho kamkoli do okna aplikace. Zkontroluj náhled a potvrď import.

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
