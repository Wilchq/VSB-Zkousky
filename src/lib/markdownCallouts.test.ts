import { describe, expect, it } from 'vitest';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import { parseCalloutMarker, transformCallouts, type HastLike } from './markdownCallouts';
import { hasClozeMarks, stripClozeMarks, transformCloze } from './markdownCloze';

/** Markdown → hast stejnou cestou jako react-markdown (bez React). */
function toHast(markdown: string): HastLike {
  const processor = unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkRehype);
  return processor.runSync(processor.parse(markdown)) as unknown as HastLike;
}

function find(node: HastLike, pred: (n: HastLike) => boolean): HastLike[] {
  const out: HastLike[] = pred(node) ? [node] : [];
  for (const c of node.children ?? []) out.push(...find(c, pred));
  return out;
}
const textOf = (n: HastLike): string => (n.type === 'text' ? (n.value ?? '') : (n.children ?? []).map(textOf).join(''));

describe('barevné boxy', () => {
  it('značka: typ, vlastní nadpis, zbytek; neznámý typ = null', () => {
    expect(parseCalloutMarker('[!kostka]\nObsah')).toEqual({ type: 'kostka', title: '', rest: 'Obsah' });
    expect(parseCalloutMarker('[!Pozor] Pozor na znaménko\nText')).toEqual({ type: 'pozor', title: 'Pozor na znaménko', rest: 'Text' });
    expect(parseCalloutMarker('[!note]\nx')).toBeNull();
    expect(parseCalloutMarker('Obyčejný text')).toBeNull();
  });

  it('citace se značkou = aside s typem, obsah bez značky; neznámý typ a obyčejná citace beze změny', () => {
    const tree = toHast('> [!definice]\n> **Gen** je úsek DNA.\n>\n> Druhý odstavec.\n\n> [!note]\n> GitHub typ\n\n> Jen citace');
    transformCallouts(tree);
    const asides = find(tree, (n) => n.tagName === 'aside');
    expect(asides).toHaveLength(1);
    expect(asides[0].properties).toMatchObject({ className: ['md-callout'], dataCallout: 'definice' });
    expect(textOf(asides[0])).not.toContain('[!definice]');
    expect(find(asides[0], (n) => n.tagName === 'p').map(textOf)).toEqual(['Gen je úsek DNA.', 'Druhý odstavec.']);
    const quotes = find(tree, (n) => n.tagName === 'blockquote');
    expect(quotes.map(textOf).join('|')).toContain('[!note]');
    expect(quotes).toHaveLength(2);
  });

  it('box jen se značkou a vlastním nadpisem; box v odrážce', () => {
    const tree = toHast('> [!pomucka] Jak si to zapamatovat\n> Tylakoid = těžba energie.\n\n- bod\n\n  > [!pozor]\n  > Vnořený');
    transformCallouts(tree);
    const asides = find(tree, (n) => n.tagName === 'aside');
    expect(asides.map((a) => [a.properties?.dataCallout, a.properties?.dataTitle ?? null, textOf(a).trim()])).toEqual([
      ['pomucka', 'Jak si to zapamatovat', 'Tylakoid = těžba energie.'],
      ['pozor', null, 'Vnořený'],
    ]);
  });
});

describe('místa k vybavení {{…}}', () => {
  const clozes = (md: string) => {
    const tree = toHast(md);
    transformCloze(tree);
    return { tree, spans: find(tree, (n) => n.tagName === 'span' && Array.isArray(n.properties?.className) && (n.properties.className as string[]).includes('md-cloze')) };
  };

  it('text bez závorek, nápověda jako atribut, okolní text zůstane', () => {
    const { tree, spans } = clozes('Energii dodává {{ATP}} a vzniká v {{mitochondriích::organela}}.');
    expect(spans.map((s) => [textOf(s), s.properties?.dataHint ?? null])).toEqual([
      ['ATP', null],
      ['mitochondriích', 'organela'],
    ]);
    expect(textOf(tree)).toBe('Energii dodává ATP a vzniká v mitochondriích.');
  });

  it('přes formátování, v tabulce; kód a vzorce beze změny; neuzavřené závorky zůstanou textem', () => {
    const { tree, spans } = clozes('Je to {{**fotolýza** vody}}.\n\n| a | b |\n|---|---|\n| x | {{y}} |\n\n`{{kód}}` a $\\frac{{a}}{b}$ a {{neuzavřené');
    expect(spans.map(textOf)).toEqual(['fotolýza vody', 'y']);
    expect(find(spans[0], (n) => n.tagName === 'strong')).toHaveLength(1);
    expect(textOf(tree)).toContain('{{kód}}');
    expect(textOf(tree)).toContain('{{neuzavřené');
    expect(textOf(tree)).toContain('\\frac{{a}}{b}');
  });

  it('prázdné závorky nejsou místo k vybavení', () => {
    expect(clozes('Nic {{ }} tu.').spans).toHaveLength(0);
  });

  it('pomocné funkce: má značky (mimo kód a vzorce), text bez značek', () => {
    expect(hasClozeMarks('Text {{slovo}}.')).toBe(true);
    expect(hasClozeMarks('Kód `{{x}}` a $\\frac{{a}}{b}$')).toBe(false);
    expect(hasClozeMarks('Bez značek')).toBe(false);
    expect(stripClozeMarks('A {{b::nápověda}} a {{ c }}.')).toBe('A b a c.');
  });
});
