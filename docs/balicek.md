# Studijní balíčky – jak je vytvářet

Studijní balíček je jeden soubor `.zip` s poznámkami, kartami a obrázky. Aplikace ho po přetažení
do okna zkontroluje, ukáže náhled a po potvrzení uloží do prohlížeče (IndexedDB) – funguje offline
a nikam se nenahrává.

```
biologie-prednaska-02.zip
├── balicek.json      (formát verze 2)
└── obrazky/
    ├── bunka-stavba.webp
    └── mitoza-metafaze.webp
```

## Tři cesty

| Cesta | Kdo zpracuje materiály | Výsledek | Kdy |
|---|---|---|---|
| A | Claude v chatu | ZIP → přetáhnout do aplikace | běžné použití |
| B | Claude Code lokálně (`materialy/`, mimo git) | ZIP v `balicky/` → přetáhnout | hodně materiálů najednou |
| C | Claude Code do `content/` | obsah ve veřejném repozitáři | **jen vlastní texty a obrázky** |

Repozitář je veřejný: texty a obrázky převzaté z přednášek do `content/` nepatří (autorská práva) –
pro ně je cesta A nebo B.

## Cesta A – Claude v chatu

1. V aplikaci otevři **Import → Nápověda a prompt pro AI**, záložka **Balíček s obrázky**, a zkopíruj prompt.
2. V chatu s Claudem přilož materiály (PDF, prezentace, fotky poznámek), vlož prompt a na místo
   `[NÁZEV PŘEDMĚTU]` napiš předmět.
3. Stáhni ZIP a přetáhni ho kamkoli do okna aplikace. Zkontroluj náhled a potvrď **Importovat**.

Když Claude nemůže vytvářet soubory, použij prompt **Jen text (JSON)** – odpověď vlož na stránce
Import (`Ctrl+V`). JSON s odkazy na obrázky vložený jako text aplikace odmítne („importuj celý balíček .zip“).

## Cesta B – Claude Code lokálně

Nic z toho se necommituje (`materialy/` a `balicky/` jsou v `.gitignore`).

1. Podklady dej do `materialy/<předmět>/`.
2. Požádej Claude Code, ať podle promptu **Balíček s obrázky** (`src/lib/import/prompt.ts`)
   připraví složku `balicky/<predmet>-<tema>/` s `balicek.json` a `obrazky/`.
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

## Limity a zpracování

- Balíček nejvýš 200 MB, nejvýš 500 obrázků, jeden obrázek nejvýš 10 MB.
- Typ obrázku se ověřuje podle obsahu souboru. Rastr s delší stranou nad 2000 px nebo nad 1,5 MB
  se převede na WebP (2000 px, kvalita 0,85). SVG zůstává beze změny.
- Identita obrázku = SHA-256 obsahu – stejný obrázek je v aplikaci jen jednou.
- Slučování: předmět a okruh podle názvu, karta podle `id` nebo otázky, poznámka podle `id` nebo
  nadpisu, obrázek v galerii podle cesty. Opakovaný import stejného balíčku hlásí 0 změn a zachová postup.
