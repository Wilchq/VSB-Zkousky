/**
 * Barevné boxy v Markdownu (syntaxe jako GitHub alerts): citace, jejíž první řádek je `[!typ]`
 * (případně `[!typ] Vlastní nadpis`), se změní na `<aside class="md-callout" data-callout="typ">`.
 * Neznámý typ zůstane obyčejnou citací. Rehype plugin nad stromem hast – typy jen minimální strukturální.
 */

export const CALLOUT_TYPES = ['kostka', 'definice', 'priklad', 'nesplest', 'pomucka', 'pozor'] as const;
export type CalloutType = (typeof CALLOUT_TYPES)[number];

export const CALLOUT_LABELS: Record<CalloutType, string> = {
  kostka: 'V kostce',
  definice: 'Definice',
  priklad: 'Příklad',
  nesplest: 'Nesplést',
  pomucka: 'Pomůcka',
  pozor: 'Pozor',
};

export function isCalloutType(value: string): value is CalloutType {
  return (CALLOUT_TYPES as readonly string[]).includes(value);
}

export interface HastLike {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: HastLike[];
}

const MARKER_RE = /^\s*\[!([A-Za-z]+)\][ \t]*([^\n]*)(?:\n|$)/;

/** Rozpozná značku boxu na začátku textu: typ, vlastní nadpis a zbytek textu za řádkem značky. */
export function parseCalloutMarker(text: string): { type: CalloutType; title: string; rest: string } | null {
  const m = MARKER_RE.exec(text);
  if (!m) return null;
  const type = m[1].toLowerCase();
  if (!isCalloutType(type)) return null;
  return { type, title: m[2].trim(), rest: text.slice(m[0].length) };
}

const isElement = (n: HastLike | undefined, tag: string) => n?.type === 'element' && n.tagName === tag;

function toCallout(node: HastLike): boolean {
  const children = node.children ?? [];
  const pIndex = children.findIndex((c) => c.type === 'element');
  const p = children[pIndex];
  if (!isElement(p, 'p')) return false;
  const first = p.children?.[0];
  if (first?.type !== 'text') return false;
  const marker = parseCalloutMarker(first.value ?? '');
  if (!marker) return false;
  const pChildren = [...(p.children ?? [])];
  if (marker.rest) pChildren[0] = { ...first, value: marker.rest };
  else pChildren.shift();
  // Zbytek odstavce bez úvodního zalomení; prázdný odstavec se vynechá.
  const firstRest = pChildren[0];
  if (firstRest?.type === 'element' && firstRest.tagName === 'br') pChildren.shift();
  const body = [...children];
  if (pChildren.length === 0 || pChildren.every((c) => c.type === 'text' && !c.value?.trim())) body.splice(pIndex, 1);
  else body[pIndex] = { ...p, children: pChildren };
  node.tagName = 'aside';
  node.properties = { ...(node.properties ?? {}), className: ['md-callout'], dataCallout: marker.type, ...(marker.title && { dataTitle: marker.title }) };
  node.children = body;
  return true;
}

/** Přemění citace se značkou na boxy (i vnořené, např. v odrážkách). */
export function transformCallouts(node: HastLike): void {
  if (isElement(node, 'blockquote')) toCallout(node);
  for (const child of node.children ?? []) transformCallouts(child);
}

/** Rehype plugin. */
export function rehypeCallouts() {
  return (tree: HastLike) => transformCallouts(tree);
}
