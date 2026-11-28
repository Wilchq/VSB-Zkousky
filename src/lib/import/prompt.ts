import { SAMPLE_IMPORT_JSON } from './sampleJson';

/** Prompt pro AI – přesně podle zadání, místo [UKÁZKOVÝ JSON] je celý ukázkový JSON. */
const PROMPT_TEMPLATE = `Z mých poznámek níže vytvoř studijní materiál pro mou aplikaci na učení.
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
- Vzorce piš v LaTeXu mezi $…$ a KAŽDÉ zpětné lomítko zdvoj (\\\\frac, \\\\sqrt), jinak JSON nebude platný. Nové řádky v textu piš jako \\n.
- Pole "id" nepoužívej.
- Když tě požádám o doplnění existující sady, vypiš jen nové karty, které v ní ještě nejsou.

Formát:
[UKÁZKOVÝ JSON]

Moje poznámky:
[SEM VLOŽ POZNÁMKY]`;

export const AI_PROMPT = PROMPT_TEMPLATE.replace('[UKÁZKOVÝ JSON]', SAMPLE_IMPORT_JSON);
