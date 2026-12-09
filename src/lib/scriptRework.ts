/**
 * „Přepracovat do nové podoby“: prompt, který stávající poznámky okruhu přestaví podle pravidel psaní skript
 * (boxy, tabulky, {{…}}), a odhad zvýraznění, která po přepracování přestanou sedět. Čisté funkce.
 */
import { SCRIPT_WRITING_RULES } from './import/prompt';
import { stripClozeMarks } from './markdownCloze';

export interface ReworkNoteInput {
  id: string;
  title: string;
  content: string;
  sourceKey?: string;
  source?: string;
}

export interface ReworkInput {
  subjectName: string;
  topicName: string;
  notes: readonly ReworkNoteInput[];
}

/** Id poznámky v promptu i v importu: id ze souboru, u ruční poznámky její vlastní id. */
export const reworkNoteId = (note: Pick<ReworkNoteInput, 'id' | 'sourceKey'>): string => note.sourceKey ?? note.id;

export function buildReworkPrompt({ subjectName, topicName, notes }: ReworkInput): string {
  const body = notes
    .map((n) => {
      const source = n.source ? `\nzdroj: ${n.source}` : '';
      return `=== POZNÁMKA id: ${reworkNoteId(n)} | nadpis: ${n.title}${source}\n${n.content.trim()}\n=== KONEC ${reworkNoteId(n)}`;
    })
    .join('\n\n');
  const sample = JSON.stringify({
    verze: 2,
    predmet: subjectName,
    okruhy: [{ nazev: topicName, poznamky: [{ id: notes[0] ? reworkNoteId(notes[0]) : 'id-poznamky', nadpis: notes[0]?.title ?? 'Nadpis', obsah: '> [!kostka]\n> …' }] }],
  });
  return `Přepracuj tyto poznámky z mé aplikace VŠB Zkoušky do nové podoby, ze které se dá učit.

ZADÁNÍ
- Jen přestrukturuj tento text, obsah neměň, id poznámek zachovej.
- Nic nevynechávej a nic nepřidávej z vlastní hlavy – žádné nové informace ani příklady, které
  v textu nejsou. Smíš text rozdělit, seřadit, převést do tabulek, boxů a odrážek.
- Nadpisy poznámek ponech. Obrázky (![…](obrazek:…)) a vzorce ponech přesně, jak jsou.
- Poznámky nespojuj ani nerozděluj – každá poznámka zůstane jednou poznámkou se stejným "id".

${SCRIPT_WRITING_RULES}

VÝSTUP
- Jen JSON v jednom bloku kódu, žádný úvod. Za něj jeden řádek: co jsi převedl do tabulek a boxů.
- "verze": 2, "predmet": "${subjectName}", jeden okruh "nazev": "${topicName}" – přesně takhle,
  podle toho aplikace poznámky najde a nahradí. Každá poznámka: "id" (beze změny), "nadpis",
  "obsah" (Markdown), "zdroj" (pokud ho měla, beze změny).
- Když se to nevejde do jedné odpovědi, skonči po celé poznámce s platným JSON a napiš „pokračuj“.
- JSON: každé zpětné lomítko zdvoj (\\\\frac), nový řádek jako \\n.

TVAR
${sample}

POZNÁMKY (${notes.length})
${body}`;
}

/** Text poznámky bez značek Markdownu a bez mezer – přibližně to, k čemu se ukotvují zvýraznění. */
export function plainForAnchoring(markdown: string): string {
  return stripClozeMarks(markdown)
    .replace(/^>\s*\[![a-z]+\][^\n]*$/gim, '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>|~]/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/:?-{3,}:?/g, '')
    .replace(/\s+/g, '');
}

export interface HighlightProbe {
  noteId: string;
  exact: string;
  lost?: boolean;
}

/**
 * Kolik zvýraznění nejspíš přestane sedět, když poznámky dostanou nový obsah (noteId → Markdown).
 * Zvýraznění sedí dál, pokud jeho citát (bez mezer) v novém textu najdeme; už ztracená se nepočítají.
 */
export function estimateLostHighlights(highlights: readonly HighlightProbe[], newContent: ReadonlyMap<string, string>): number {
  const plain = new Map<string, string>();
  let lost = 0;
  for (const h of highlights) {
    if (h.lost) continue;
    const md = newContent.get(h.noteId);
    if (md === undefined) continue;
    let text = plain.get(h.noteId);
    if (text === undefined) {
      text = plainForAnchoring(md);
      plain.set(h.noteId, text);
    }
    const needle = plainForAnchoring(h.exact);
    if (needle && !text.includes(needle)) lost++;
  }
  return lost;
}
