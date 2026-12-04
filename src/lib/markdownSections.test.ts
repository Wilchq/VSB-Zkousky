import { describe, expect, it } from 'vitest';
import { wrapSections, type SectionTreeNode } from './markdownSections';

const el = (tagName: string, line: number, text = tagName): SectionTreeNode => ({ type: 'element', tagName, position: { start: { line } }, children: [{ type: 'text', children: undefined, properties: { text } }] });
const nl: SectionTreeNode = { type: 'text' };

function shape(nodes: SectionTreeNode[]): unknown[] {
  return nodes.map((n) => (n.tagName === 'section' ? { section: n.properties?.dataSecLine, children: shape(n.children ?? []) } : (n.tagName ?? n.type)));
}

describe('obalení sekcí', () => {
  it('## obsahuje text i ### pod sebou, úvod zůstává venku, pořadí uzlů se nemění', () => {
    const children = [el('p', 1), nl, el('h2', 3), nl, el('p', 4), el('h3', 6), el('ul', 7), el('h2', 9), el('p', 10)];
    const root = { children: [...children] };
    wrapSections(root);
    expect(shape(root.children)).toEqual([
      'p',
      'text',
      { section: 3, children: ['h2', 'text', 'p', { section: 6, children: ['h3', 'ul'] }] },
      { section: 9, children: ['h2', 'p'] },
    ]);
    const flat = (ns: SectionTreeNode[]): SectionTreeNode[] => ns.flatMap((n) => (n.tagName === 'section' ? flat(n.children ?? []) : [n]));
    expect(flat(root.children)).toEqual(children);
  });

  it('### bez předchozího ## je samostatná sekce', () => {
    const root = { children: [el('h3', 1), el('p', 2)] };
    wrapSections(root);
    expect(shape(root.children)).toEqual([{ section: 1, children: ['h3', 'p'] }]);
  });
});
