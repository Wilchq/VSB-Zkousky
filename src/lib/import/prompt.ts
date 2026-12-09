import { LESSON_SAMPLE_JSON, SAMPLE_IMPORT_JSON, TEXT_SAMPLE_JSON } from './sampleJson';

/** Prompt „Balíček s obrázky“ – zadání v2 (sekce 4.10) s úpravami zadání v3 (sekce 9.2). */
const PACKAGE_PROMPT_TEMPLATE = `Zpracuj přiložené studijní materiály do studijního balíčku pro mou aplikaci VŠB Zkoušky.

VÝSTUP
Jeden soubor ZIP s názvem ve tvaru <predmet>-<tema>.zip (malá písmena bez diakritiky, pomlčky). Obsahuje:
- balicek.json v kořeni ZIPu (formát níže),
- složku obrazky/ s obrázky, na které balicek.json odkazuje.
Pokud nemůžeš vytvářet soubory, napiš mi to a vypiš jen obsah balicek.json bez obrázků (bez polí "obrazky", "obrazek", "obrazekPopis" a bez obrázků v Markdownu).

POSTUP
1. Projdi všechny materiály a rozděl látku do okruhů podle kapitol, přednášek nebo témat. "predmet" je: [NÁZEV PŘEDMĚTU]. "verze" je 3.
2. Rozhodni styl předmětu do pole "styl" a 1–2 větami ho zdůvodni v "stylZduvodneni":
   - "porozumeni" – látka jde odvodit a pochopit (procesy, výpočty, důkazy, souvislosti),
   - "pamet" – hlavně se musí pamatovat (názvosloví, anatomie, paragrafy, data, slovíčka),
   - "mix" – obojí zhruba napůl.
3. Ke každému okruhu napiš poznámky v Markdownu: nadpisy ##, odrážky, tučně klíčové pojmy, vzorce v KaTeXu. Piš vlastními slovy a s logikou: nejdřív proč, pak intuice nebo příklad, nakonec přesná definice. Nic nepiš jako holý fakt, když to jde zdůvodnit. Nepřepisuj materiály doslova.
4. Vyber obrázky, které pomáhají látku pochopit: schémata, diagramy, grafy, nákresy, postupy a tabulky, které existují jen jako obrázek. Nevybírej loga, ozdoby, fotky lidí ani celé slidy s textem, který už je v poznámkách.
   - Z PDF vezmi vložené obrázky. Když je schéma nakreslené vektorově, vykresli stránku aspoň ve 200 DPI a ořízni jen schéma.
   - Fotky poznámek nebo tabule ořízni a narovnej.
   - Ulož jako WebP (kvalita kolem 80), delší strana nejvýš 1600 px, ideálně do 300 kB.
   - Název souboru podle obsahu, např. obrazky/bunka-stavba.webp (malá písmena, číslice, pomlčky).
   - Každý obrázek zařaď do galerie okruhu ("obrazky") s polem "popis" (jedna věta, co je na obrázku) a "zdroj" (odkud je, např. "Přednáška 3, str. 12").
   - V poznámkách ho vlož tam, kam patří: ![popis](obrazky/bunka-stavba.webp)
5. Vytvoř karty:
   - "flashcard": "otazka" + krátká "odpoved"
   - "mcq": "otazka", "moznosti" (4 možnosti), "spravna" = index správné možnosti od 0, "vysvetleni"
   - "truefalse": "otazka" je tvrzení, "spravna" = true nebo false, "vysvetleni"
   - "open": "otazka" + vzorová "odpoved"
   - Poměr zhruba 50 % flashcard, 25 % mcq, 15 % truefalse, 10 % open. Podle stylu:
     - "porozumeni": méně karet, převážně „proč / jak / co se stane, když“ a použití na nový příklad,
     - "pamet": hodně krátkých karet, jedna informace na kartu, kde to dává smysl, i v obou směrech (pojem → význam i význam → pojem); na výčty, definice a značky můžeš použít doplňovačku: { "typ": "doplnovacka", "text": "Varianta genu je {{alela}}.", "vysvetleni": "…" } – každá mezera {{…}} je samostatná karta, nápověda se píše {{odpověď::nápověda}},
     - "mix": obojí.
   - Jedna karta = jedna myšlenka. Odpovědi stručné a přesné.
   - U mcq střídej pozici správné odpovědi a špatné možnosti dělej věrohodné. U truefalse ať je zhruba polovina tvrzení nepravdivých.
   - Ke každé kartě mcq a truefalse přidej vysvětlení (1–2 věty). I u ostatních karet dej do "vysvetleni" krátkou logiku nebo souvislost, pokud existuje. "zdroj" uveď, když ho znáš.
   - Kartu s obrázkem (pole "obrazek") udělej jen tam, kde obrázek neprozradí odpověď – například neoznačené schéma a otázka „Která fáze mitózy je na obrázku?“, ne schéma s popisky, které odpověď obsahují. "obrazekPopis" také nesmí odpověď prozradit.
6. Používej jen informace z materiálů, nic si nevymýšlej. Co je nečitelné nebo nejasné, vynech a napiš mi to ve zprávě.
7. Vzorce piš v LaTeXu mezi $…$ a v JSON KAŽDÉ zpětné lomítko zdvoj (\\\\frac, \\\\sqrt). Nové řádky v textu piš jako \\n. Pole "id" nepoužívej.
8. Před zabalením zkontroluj: balicek.json je platný JSON, každý odkazovaný obrázek ve složce obrazky/ existuje, žádný obrázek není navíc a každý obrázek v galerii má "popis".
9. Na konci mi stručně napiš, kolik balíček obsahuje okruhů, poznámek, karet a obrázků a co jsi případně vynechal.

Když tě požádám o doplnění existujícího balíčku, udělej nový balíček jen s novými kartami a obrázky, se stejným názvem předmětu a stejnými názvy okruhů.

FORMÁT balicek.json:
[UKÁZKOVÝ JSON]

Moje materiály jsou v příloze.`;

/** Prompt „Učebnice (lekce)“ – zadání v3, sekce 9.3. */
const BOOK_PROMPT_TEMPLATE = `Zpracuj přiložené studijní materiály do učebnice pro mou aplikaci VŠB Zkoušky: výklad ke čtení rozdělený do lekcí, s otázkami na porozumění a s kartami k opakování.

HLAVNÍ PRAVIDLO
Vysvětluj logiku a odvození, nesepisuj fakta. Čtenář má po lekci chápat, proč to tak je, a umět si to odvodit. Pamatovat si jen to, co jinak nejde (značky, konstanty, názvy).

VÝSTUP
Jeden soubor ZIP s názvem ve tvaru <predmet>-ucebnice.zip (malá písmena bez diakritiky, pomlčky). Obsahuje:
- balicek.json v kořeni ZIPu ve formátu verze 3 (ukázka níže),
- složku obrazky/ s obrázky, na které balicek.json odkazuje.
Pokud nemůžeš vytvářet soubory, napiš mi to a vypiš jen obsah balicek.json bez obrázků (bez polí "obrazky", "obrazek", "obrazekPopis" a bez obrázků v Markdownu).

POSTUP
1. Z materiálů sestav cestu učení: lekce po 10–20 minutách čtení, seřazené od základů k pokročilému, rozdělené do okruhů podle kapitol. "predmet" je: [NÁZEV PŘEDMĚTU]. "verze" je 3. U každé lekce vyplň:
   - "id" (tvar zkratka-okruh-l1, malá písmena bez diakritiky, číslice, pomlčky),
   - "nazev", "cil" (1–6 bodů „Po této lekci budeš umět…“),
   - "predpoklady" a "navaznosti" (id jiných lekcí; předpoklady nesmí tvořit kruh),
   - "proc" (1–2 věty, proč je lekce v cestě právě tady), "minuty", "obtiznost" (1 lehká, 2 střední, 3 náročná), "zdroj".
2. Rozhodni styl předmětu do pole "styl" ("porozumeni", "pamet" nebo "mix") a zdůvodni ho v "stylZduvodneni". Když se některá lekce od předmětu liší, dej jí vlastní "styl".
3. Lekci rozděl na stránky ("stranky", každá s "id" a "nadpis") po jedné myšlence. Piš vlastními slovy v tomto pořadí: proč to potřebujeme → intuice nebo analogie → řešený příklad → přesná definice.
   - Vzorce odvozuj, nepiš je jen hotové.
   - Pojem vysvětli dřív, než ho použiješ.
   - Dávej protipříklady a upozorňuj na časté chyby v úvaze.
   - U stylu "pamet" piš krátce, používej tabulky, bloky "pomucka" (mnemotechnika, seskupení, příběh) a "hacek" (1–3 věty, proč je to uspořádané nebo pojmenované právě takhle).
4. Bloky na stránce ("bloky"):
   - "text" – výklad v Markdownu,
   - každou 1–2 stránky blok na porozumění: "odhadni" (otázka před výkladem + "odhaleni"), "proc" (otázka na důvod + "odpoved" s logikou), "kontrola" ("druh" mcq / truefalse / open, "vysvetleni" logiky, u důležitých "povinna": true) nebo "vlastnimi-slovy" ("zadani" + "vzor"),
   - u každého odvození nebo výpočtu "kroky" (2–15 kroků, každý s "obsah" a "proc"),
   - "rozbal" pro nepovinné podrobnosti,
   - na konci lekce "shrnuti" (body) a "pojmy" (pojem, význam a "stranka" = id stránky, kde je pojem vysvětlený).
5. Otázky v blocích ověřují pochopení – proč, co se stane, když…, kde je chyba v úvaze –, ne doslovné znění textu.
6. Ke každé lekci vytvoř karty v okruhu ("karty") navázané na lekci polem "lekce" (id lekce) a "stranka" (id stránky s výkladem):
   - převážně „proč / jak / co když“ a použití na nový příklad,
   - čisté memorovací kartičky jen tam, kde to jinak nejde (značky, konstanty, názvy),
   - ve "vysvetleni" každé karty logika a odkaz na lekci,
   - typy "flashcard", "mcq" (4 možnosti, "spravna" = index od 0), "truefalse", "open"; u mcq střídej pozici správné odpovědi,
   - na značky a názvy, které se musí pamatovat, můžeš použít doplňovačku: { "typ": "doplnovacka", "text": "Symbol sodíku je {{Na}}." } – každá mezera {{…}} je samostatná karta, nápověda {{odpověď::nápověda}}.
7. Interaktivním blokům (odhadni, proc, kontrola, vlastnimi-slovy, kroky) dej "id" unikátní v lekci. Každé stránce dej "id".
8. Používej jen informace z materiálů, nic si nevymýšlej. Uváděj "zdroj". Vzorce piš v LaTeXu mezi $…$ a v JSON KAŽDÉ zpětné lomítko zdvoj (\\frac, \\sqrt). Nové řádky v textu piš jako \n.
9. Obrázky jako v balíčku: jen užitečná schémata a diagramy, WebP (kvalita kolem 80), delší strana nejvýš 1600 px, v galerii okruhu ("obrazky") s "popis" a "zdroj", v textu ![popis](obrazky/nazev.webp).
10. Před zabalením zkontroluj: platný JSON, každý odkazovaný obrázek existuje, předpoklady netvoří kruh, každá "stranka" u karty a pojmu v lekci existuje.
11. Na konci mi stručně napiš, kolik je okruhů, lekcí, stránek a karet, jaký styl jsi zvolil a co jsi případně vynechal.

FORMÁT balicek.json:
[UKÁZKOVÝ JSON]

Moje materiály jsou v příloze.`;

/** Prompt „Jen text (JSON)“ – původní prompt upravený podle zadání v2 (sekce 4.11). */
const TEXT_PROMPT_TEMPLATE = `Z mých poznámek níže vytvoř studijní materiál pro mou aplikaci na učení.
Odpověz POUZE platným JSON objektem v uvedeném formátu, bez jakéhokoli dalšího textu.

Pravidla:
- Piš česky. "verze" je vždy 2, "predmet" je: [NÁZEV PŘEDMĚTU].
- Obrázky nepoužívej: žádná pole "obrazky", "obrazek", "obrazekPopis" ani obrázky v Markdownu.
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
- U poznámek a karet můžeš uvést "zdroj" (odkud informace je, např. "Přednáška 3, str. 12"), pole je volitelné.
- Používej jen informace z mých poznámek, nic si nevymýšlej.
- Vzorce piš v LaTeXu mezi $…$ a KAŽDÉ zpětné lomítko zdvoj (\\\\frac, \\\\sqrt), jinak JSON nebude platný. Nové řádky v textu piš jako \\n.
- Pole "id" nepoužívej.
- Když tě požádám o doplnění existující sady, vypiš jen nové karty, které v ní ještě nejsou.

Formát:
[UKÁZKOVÝ JSON]

Moje poznámky:
[SEM VLOŽ POZNÁMKY]`;

export const PACKAGE_PROMPT = PACKAGE_PROMPT_TEMPLATE.replace('[UKÁZKOVÝ JSON]', SAMPLE_IMPORT_JSON);
export const BOOK_PROMPT = BOOK_PROMPT_TEMPLATE.replace('[UKÁZKOVÝ JSON]', LESSON_SAMPLE_JSON);
export const TEXT_PROMPT = TEXT_PROMPT_TEMPLATE.replace('[UKÁZKOVÝ JSON]', TEXT_SAMPLE_JSON);
/**
 * Pravidla psaní skript (boxy, tabulky, {{…}} pro režim Zakrýt) – sdílí je „Skripta z prezentace“
 * i „Přepracovat do nové podoby“ (lib/script/rework).
 */
export const SCRIPT_WRITING_RULES = `PSANÍ (skripta se mají dát učit, ne jen číst)
- Každá poznámka začíná boxem „V kostce“: řádek "> [!kostka]" a pod ním "> " + 1–2 věty,
  co to je a proč to existuje.
- Krátké podsekce ###, odstavce nejvýš ~3 řádky, jedna myšlenka na odstavec.
- Výčty piš jako odrážky.
- Srovnání 2 a více pojmů = TABULKA se sloupci jako pojem | podstata / otázka | příklad |
  další vlastnost (první sloupec = pojem).
- Přesné definice na zkoušku doslova do boxu "> [!definice]". Definice se společnou kostrou
  dej pod sebe ve stejném tvaru, ať je vidět, čím se liší.
- Každý pojem má příklad – box "> [!priklad]" nebo sloupec tabulky (z podkladu; když tam
  žádný není, nevymýšlej ho).
- Snadno zaměnitelné pojmy do boxu "> [!nesplest]", oslí můstky a pomůcky do "> [!pomucka]",
  časté chyby a pasti do "> [!pozor]".
- Box = řádek "> [!typ]", další řádky boxu začínají "> ". Jiné typy boxů nepoužívej.
- Klíčová slova k vybavení obal do {{…}} (režim Zakrýt je skryje): 1–3 na odstavec, jen slova
  nebo krátké fráze, nikdy celé věty; v tabulkách hodnoty, které je potřeba umět (ne první
  sloupec). Nápověda místo zakrytí: {{odpověď::nápověda}}. Pojem, který se definuje, nech
  **tučně** mimo {{…}}.
- Vzorce v $…$, do {{…}} je nedávej.`;

/**
 * Prompt „Skripta z prezentace“: jedna přednáška = jeden okruh s poznámkami (formát verze 2, žádné lekce ani karty).
 * Text převzatý od uživatele; pravidla psaní (SCRIPT_WRITING_RULES) doplněna na jeho přání.
 */
export const SCRIPT_PROMPT = `Z přiložené prezentace udělej skripta do mé aplikace VŠB Zkoušky: všechen obsah jako souvislý
text, logicky seřazený. Žádné lekce, karty ani otázky.

OBRÁZKY: NE        ← přepiš na ANO, pokud chceš pár klíčových obrázků

OBSAH
- Převezmi všechny věcné informace z prezentace – nic podstatného nevynechávej, ale nic
  nepřidávej z vlastní hlavy. Vynech jen titulní snímek, osnovu, organizační info a opakování.
- Seřaď to logicky (od základních pojmů k tomu, co na nich staví), ne nutně podle pořadí snímků.
  Duplicity slouč.

${SCRIPT_WRITING_RULES}

STRUKTURA
- "verze": 2, "predmet": "[NÁZEV PŘEDMĚTU]" – vždy přesně stejně, podle toho se přednášky
  skládají do jednoho předmětu.
- Jeden okruh = tahle prezentace, "nazev": "[ČÍSLO PŘEDNÁŠKY] – [téma]", číslo dvoumístně
  (např. „03 – Vesmír a jeho míry“), aby šly přednášky seřadit.
- Okruh rozděl do poznámek ("poznamky") po hlavních tématech, obvykle 3–8. Každá poznámka:
  "id" (zkratka-pNN-1, -2, …), "nadpis", "obsah" v Markdownu s podnadpisy ###,
  "zdroj" (např. „Přednáška 3, snímky 4–11“).

POKUD OBRÁZKY: NE
- Výstup je jen JSON v jednom bloku kódu. Žádné obrázky, skripty ani nástroje.

POKUD OBRÁZKY: ANO
- Nejvýš 5 obrázků, jen ty, bez kterých text nedává smysl (schémata, diagramy, mapy –
  ne fotky ani ilustrace). Vyrenderuj snímek z PDF, ořízni, převeď na WebP (kvalita 80,
  delší strana max 1200 px). Každý obrázek vytvoř jednou a znovu ho neprohlížej.
- Výstup: ZIP <predmet>-pNN-skripta.zip s balicek.json v kořeni a složkou obrazky/.
  Obrázek v textu: ![popis](obrazky/nazev.webp), v galerii okruhu:
  "obrazky": [{ "soubor": "obrazky/nazev.webp", "popis": "…", "zdroj": "…" }].

VÝSTUP
- Žádný úvod. Za výstupem jeden řádek: počet poznámek a obrázků a co jsi vynechal.
- Když se to nevejde do jedné odpovědi, skonči po celé poznámce s platným JSON a napiš
  „pokračuj“. Na mou výzvu pošli zbytek jako samostatný JSON se stejným "predmet",
  stejným "nazev" okruhu a navazujícími id.
- JSON: každé zpětné lomítko zdvoj (\\\\frac), nový řádek jako \\n, id jen [a-z0-9-].

UKÁZKA
{ "verze": 2, "predmet": "Základy geografie", "okruhy": [ { "nazev": "03 – Vesmír a jeho míry",
  "poznamky": [ { "id": "zgeo-p03-1", "nadpis": "Jednotky vzdálenosti",
    "obsah": "> [!kostka]\\n> Vesmírné vzdálenosti jsou v km nepraktické, proto se měří vlastními jednotkami.\\n\\n### Astronomická jednotka\\nPrůměrná vzdálenost {{Země od Slunce}}, **1 AU ≈ {{150 mil. km}}**.\\n\\n| Jednotka | Hodnota | Kdy se hodí |\\n|---|---|---|\\n| AU | {{150 mil. km}} | {{uvnitř sluneční soustavy}} |",
    "zdroj": "Přednáška 3, snímky 4–6" } ] } ] }`;

/** Zpětná kompatibilita. */
export const AI_PROMPT = TEXT_PROMPT;

/**
 * Prompt „Myšlenková mapa“ (formát verze 5, jen objekt „mapa“). Na místo [OSNOVA] vloží aplikace osnovu předmětu
 * (lib/map/outline – okruhy, lekce, pojmy, nadpisy skript, existující uzly s odkazy) – buildMapPrompt.
 */
export const MAP_PROMPT_TEMPLATE = `Propoj látku mého předmětu do myšlenkové mapy pro mou aplikaci VŠB Zkoušky. Cílem je vidět,
co kam patří a hlavně jak spolu věci souvisí – i napříč okruhy.

PRAVIDLA
- Mapa má mít celkem 20–60 uzlů (odkazy z osnovy + nové uzly). Nejdřív hierarchie (co obsahuje co),
  potom hlavně vazby NAPŘÍČ okruhy: co z čeho plyne, co je předpokladem čeho, co je příkladem čeho,
  co stojí proti čemu.
- Vycházej JEN z osnovy níže. Nic si nevymýšlej – žádné pojmy ani fakta, která v osnově nejsou.
- Na prvky z osnovy odkazuj jejich odkazem v hranatých závorkách (např. "okruh:bunka", "lekce:bio-l1",
  "poznamka:bio-p1#organely", "pojem:atp") přímo ve vazbách – nevytvářej pro ně nové uzly.
- Nový uzel ("uzly") vytvoř jen pro pojem nebo myšlenku z osnovy, která v ní nemá vlastní odkaz
  (např. pojem zmíněný v cíli lekce nebo v nadpisu). Každý má:
  "id" (jen malá písmena bez diakritiky, číslice a pomlčky), "nazev" (krátký),
  "popis" (1–2 věty vlastními slovy, jen z osnovy), "skupina" (odkaz okruhu, např. "okruh:bunka")
  a když jde, "odkaz" na výklad (odkaz lekce, poznámky nebo pojmu z osnovy).
- Uzly z dřívějšího importu (v osnově se svým id) použij se STEJNÝM id – jinak by vznikl duplikát.
  Ručně přidané uzly nevytvářej znovu.
- Vazba: "z", "do" (id nového uzlu nebo odkaz z osnovy), "typ" a "popis" = krátké sloveso nebo
  slovní spojení, jak spolu souvisí (např. „ukládá energii do“, „je podmínkou pro“). Popis má KAŽDÁ vazba.
  Typy: "obsahuje" (celek → část), "vede-k" (příčina → důsledek), "predpoklad" (nejdřív → potom),
  "priklad" (pojem → příklad), "protiklad" (opak, srovnání), "souvisi" (jiná souvislost).
- Vazba nesmí vést z uzlu do sebe sama, každá dvojice uzlů nejvýš jednou.

VÝSTUP
- Jen JSON v jednom bloku kódu, žádný úvod. "verze": 5, "predmet" přesně jako v osnově,
  žádné "okruhy" – jen "mapa".
- Za blokem kódu jeden řádek: kolik uzlů a vazeb a které okruhy jsi propojil.

UKÁZKA
{
  "verze": 5,
  "predmet": "Biologie",
  "mapa": {
    "uzly": [
      { "id": "energie-bunky", "nazev": "Energie v buňce", "popis": "Buňka získává energii z živin a ukládá ji do ATP.", "skupina": "okruh:bunka", "odkaz": "lekce:bio-l1" }
    ],
    "vazby": [
      { "z": "okruh:bunka", "do": "energie-bunky", "typ": "obsahuje", "popis": "zahrnuje" },
      { "z": "energie-bunky", "do": "pojem:atp", "typ": "vede-k", "popis": "ukládá se do" },
      { "z": "pojem:atp", "do": "okruh:fotosynteza", "typ": "souvisi", "popis": "vzniká i ve" }
    ]
  }
}

OSNOVA
[OSNOVA]`;

/** Prompt „Nechat Clauda propojit“ s osnovou předmětu. */
export function buildMapPrompt(outline: string): string {
  return MAP_PROMPT_TEMPLATE.replace('[OSNOVA]', outline);
}
