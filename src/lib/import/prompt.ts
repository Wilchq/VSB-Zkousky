import { SAMPLE_IMPORT_JSON, TEXT_SAMPLE_JSON } from './sampleJson';

/** Prompt „Balíček s obrázky“ – přesně podle zadání v2 (sekce 4.10). */
const PACKAGE_PROMPT_TEMPLATE = `Zpracuj přiložené studijní materiály do studijního balíčku pro mou aplikaci VŠB Zkoušky.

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
6. Vzorce piš v LaTeXu mezi $…$ a v JSON KAŽDÉ zpětné lomítko zdvoj (\\\\frac, \\\\sqrt). Nové řádky v textu piš jako \\n. Pole "id" nepoužívej.
7. Před zabalením zkontroluj: balicek.json je platný JSON, každý odkazovaný obrázek ve složce obrazky/ existuje, žádný obrázek není navíc a každý obrázek v galerii má "popis".
8. Na konci mi stručně napiš, kolik balíček obsahuje okruhů, poznámek, karet a obrázků a co jsi případně vynechal.

Když tě požádám o doplnění existujícího balíčku, udělej nový balíček jen s novými kartami a obrázky, se stejným názvem předmětu a stejnými názvy okruhů.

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
export const TEXT_PROMPT = TEXT_PROMPT_TEMPLATE.replace('[UKÁZKOVÝ JSON]', TEXT_SAMPLE_JSON);
/** Zpětná kompatibilita. */
export const AI_PROMPT = TEXT_PROMPT;
