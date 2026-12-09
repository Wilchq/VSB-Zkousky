/**
 * Místa k vybavení v textu Markdownu: `{{odpověď}}` nebo `{{odpověď::nápověda}}`. Při čtení se ukážou bez závorek
 * jako `<span class="md-cloze" data-hint="…">odpověď</span>`, v režimu zakrytí je CSS rozmaže (nebo ukáže nápovědu).
 * Text odpovědi zůstává v DOM, nápověda je jen atribut – text pro ukotvení zvýraznění se nemění.
 * Kód a vzorce se nemění. Závorky mohou obepínat i formátování (`{{**slovo**}}`) v rámci jednoho odstavce.
 */
import type { HastLike } from './markdownCallouts';

const text = (value: string): HastLike => ({ type: 'text', value });

function skip(node: HastLike): boolean {
  if (node.type !== 'element') return false;
  if (node.tagName === 'code' || node.tagName === 'pre' || node.tagName === 'script' || node.tagName === 'style') return true;
  const cls = node.properties?.className;
  const list = Array.isArray(cls) ? cls.map(String) : typeof cls === 'string' ? cls.split(/\s+/) : [];
  return list.some((c) => c.startsWith('math') || c.startsWith('katex'));
}

/** Řádkové prvky, které smějí být uvnitř místa k vybavení. */
const INLINE = new Set(['strong', 'em', 'b', 'i', 'u', 'sub', 'sup', 'mark', 'del', 's', 'span', 'a', 'code']);

/** Rozdělí obsah místa na odpověď a nápovědu (za posledním `::` v textovém uzlu). */
function makeCloze(nodes: HastLike[]): HastLike | null {
  let hint: string | undefined;
  const answer = [...nodes];
  for (let i = answer.length - 1; i >= 0; i--) {
    const n = answer[i];
    if (n.type !== 'text' || !n.value?.includes('::')) continue;
    const at = n.value.indexOf('::');
    hint = n.value.slice(at + 2).trim() + answer.slice(i + 1).map(plainText).join('');
    answer.splice(i, answer.length - i, text(n.value.slice(0, at)));
    break;
  }
  // Okrajové mezery odpovědi pryč.
  const first = answer[0];
  if (first?.type === 'text') answer[0] = text((first.value ?? '').replace(/^\s+/, ''));
  const last = answer[answer.length - 1];
  if (last?.type === 'text') answer[answer.length - 1] = text((last.value ?? '').replace(/\s+$/, ''));
  const children = answer.filter((n) => n.type !== 'text' || n.value);
  if (!children.map(plainText).join('').trim()) return null;
  return { type: 'element', tagName: 'span', properties: { className: ['md-cloze'], ...(hint?.trim() && { dataHint: hint.trim() }) }, children };
}

function plainText(n: HastLike): string {
  return n.type === 'text' ? (n.value ?? '') : (n.children ?? []).map(plainText).join('');
}

function processChildren(children: readonly HastLike[]): HastLike[] {
  const out: HastLike[] = [];
  let open: HastLike[] | null = null;
  const flushLiteral = () => {
    if (!open) return;
    out.push(text('{{'), ...open);
    open = null;
  };
  for (const child of children) {
    if (child.type === 'text') {
      let s = child.value ?? '';
      while (s) {
        if (!open) {
          const i = s.indexOf('{{');
          if (i < 0) {
            out.push(text(s));
            break;
          }
          if (i > 0) out.push(text(s.slice(0, i)));
          open = [];
          s = s.slice(i + 2);
        } else {
          const j = s.indexOf('}}');
          if (j < 0) {
            open.push(text(s));
            break;
          }
          if (j > 0) open.push(text(s.slice(0, j)));
          const cloze: HastLike | null = makeCloze(open);
          if (cloze) out.push(cloze);
          else out.push(text('{{'), ...open, text('}}'));
          open = null;
          s = s.slice(j + 2);
        }
      }
      continue;
    }
    if (open) {
      if (child.type === 'element' && INLINE.has(child.tagName ?? '')) {
        (open as HastLike[]).push(child);
        continue;
      }
      flushLiteral();
    }
    out.push(child.type === 'element' && !skip(child) ? { ...child, children: processChildren(child.children ?? []) } : child);
  }
  flushLiteral();
  // Sloučit sousední texty (čistší strom).
  const merged: HastLike[] = [];
  for (const n of out) {
    const prev = merged[merged.length - 1];
    if (n.type === 'text' && prev?.type === 'text') merged[merged.length - 1] = text((prev.value ?? '') + (n.value ?? ''));
    else if (n.type !== 'text' || n.value) merged.push(n);
  }
  return merged;
}

/** Nahradí `{{…}}` ve stromu hast prvky `span.md-cloze`. */
export function transformCloze(root: HastLike): void {
  if (!plainText(root).includes('{{')) return;
  root.children = processChildren(root.children ?? []);
}

/** Rehype plugin. */
export function rehypeCloze() {
  return (tree: HastLike) => transformCloze(tree);
}

/** Obsahuje Markdown místa k vybavení `{{…}}`? (Jinak se v režimu zakrytí zakrývají tučné pojmy a tabulky.) */
export function hasClozeMarks(markdown: string): boolean {
  return /\{\{[^{}]*?\S[^{}]*?\}\}/.test(markdown.replace(/```[\s\S]*?```|`[^`\n]*`|\$\$[\s\S]*?\$\$|\$[^$\n]*\$/g, ''));
}

/** Markdown bez značek `{{…}}` (odpověď zůstane, nápověda zmizí) – pro odhad textu, jak ho uvidí čtenář. */
export function stripClozeMarks(markdown: string): string {
  return markdown.replace(/\{\{([\s\S]*?)\}\}/g, (_, inner: string) => {
    const at = inner.indexOf('::');
    return (at < 0 ? inner : inner.slice(0, at)).trim();
  });
}
