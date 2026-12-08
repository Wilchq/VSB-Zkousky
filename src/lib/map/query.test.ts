import { describe, expect, it } from 'vitest';
import type { GraphNode, MapGraph } from './graph';
import { notePriorities, scriptSectionAnchor, cardsForNode, examNodeIds, groupColors, inGroup, neighborhood, neighbors, searchNodes } from './query';

const n = (id: string, title: string, extra: Partial<GraphNode> = {}): GraphNode => ({ id, kind: 'custom', origin: 'manual', title, ...extra });
const graph: MapGraph = {
  nodes: [n('a', 'Mitochondrie'), n('b', 'ATP', { description: 'energie buňky' }), n('c', 'Dýchání'), n('d', 'Jádro')],
  edges: [
    { id: 'e1', origin: 'manual', from: 'a', to: 'b', type: 'leadsTo', label: 'vyrábí' },
    { id: 'e2', origin: 'manual', from: 'c', to: 'a', type: 'contains' },
  ],
};

describe('dotazy nad mapou', () => {
  it('sousedé se směrem a typem (hierarchie první)', () => {
    expect(neighbors(graph, 'a').map((x) => [x.node.id, x.edge.type, x.direction])).toEqual([
      ['c', 'contains', 'in'],
      ['b', 'leadsTo', 'out'],
    ]);
    expect([...neighborhood(graph, 'a')].sort()).toEqual(['a', 'b', 'c']);
  });

  it('hledání bez diakritiky: začátek názvu, výskyt, popis', () => {
    expect(searchNodes(graph.nodes, 'dychani').map((x) => x.id)).toEqual(['c']);
    expect(searchNodes(graph.nodes, 'ch').map((x) => x.id)).toEqual(['c', 'a']); // kratší název první
    expect(searchNodes(graph.nodes, 'energie').map((x) => x.id)).toEqual(['b']);
    expect(searchNodes(graph.nodes, '  ')).toEqual([]);
  });

  it('barvy skupin z palety podle pořadí okruhů', () => {
    const colors = groupColors([{ id: 't2', order: 1 }, { id: 't1', order: 0 }], 'indigo');
    expect(colors.get('t1')).toBe('blue');
    expect(colors.get('t2')).toBe('cyan');
  });

  it('karty k uzlu: lekce podle vazby, pojem podle textu (karty lekce první)', () => {
    const cards = [
      { id: 'k1', question: 'Co dělají mitochondrie?', lessonId: 'x' },
      { id: 'k2', question: 'Otázka', answer: 'v MITOCHONDRII ne', lessonId: 'l1' },
      { id: 'k3', question: 'Co je mitochondrie?', lessonId: 'l1' },
      { id: 'k4', question: 'Jádro', lessonId: 'l2' },
    ];
    expect(cardsForNode(n('l', 'Lekce', { kind: 'lesson', link: { kind: 'lesson', lessonId: 'l2' } }), cards).map((c) => c.id)).toEqual(['k4']);
    expect(cardsForNode(n('t', 'mitochondri', { kind: 'term', link: { kind: 'lesson', lessonId: 'l1' } }), cards).map((c) => c.id)).toEqual(['k2', 'k3', 'k1']);
    expect(cardsForNode(n('x', 'AB'), cards)).toEqual([]);
    expect(cardsForNode(n('t', 'Buňka', { kind: 'topic' }), cards)).toEqual([]);
  });

  it('uzly „na zkoušku“ podle priorit sekcí poznámky', () => {
    const nodes = [
      n('note', 'Organely', { link: { kind: 'note', noteId: 'n1' } }),
      n('h1', 'Jádro', { link: { kind: 'note', noteId: 'n1', slug: 'jadro' } }),
      n('h2', 'Membrána', { link: { kind: 'note', noteId: 'n1', slug: 'membrana' } }),
      n('other', 'Jinde', { link: { kind: 'note', noteId: 'n2' } }),
      n('lesson', 'L', { link: { kind: 'lesson', lessonId: 'l' } }),
    ];
    const pr = new Map([['n1', new Map([['', null], ['jadro', 'exam' as const], ['membrana', 'skip' as const]])]]);
    expect([...examNodeIds(nodes, pr)].sort()).toEqual(['h1', 'note']);
  });

  it('filtr skupiny nechá kořen', () => {
    expect(inGroup(n('s', 'S', { kind: 'subject' }), 't1')).toBe(true);
    expect(inGroup(n('x', 'X', { topicId: 't2' }), 't1')).toBe(false);
    expect(inGroup(n('x', 'X', { topicId: 't2' }), null)).toBe(true);
  });

  it('priority sekcí poznámek (dědění do nadpisů) a kotva ve skriptech', () => {
    const note = { id: 'n1', title: 'Organely', content: '## Jádro\nx\n## Membrána\ny' };
    const mark = (slug: string, priority: 'exam' | 'skip', index: number) => ({ id: slug || 'root', noteId: 'n1', slug, heading: slug, index, priority, updatedAt: 1 });
    const pr = notePriorities([note, { id: 'n2', title: 'Bez', content: '' }], [mark('', 'exam', -1), mark('membrana', 'skip', 1)]);
    expect([...pr.keys()]).toEqual(['n1']);
    expect(Object.fromEntries(pr.get('n1')!)).toEqual({ '': 'exam', jadro: 'exam', membrana: 'skip' });
    expect(scriptSectionAnchor(note, 'membrana')).toBe('n-n1-l3');
    expect(scriptSectionAnchor(note, undefined)).toBe('note-n1');
    expect(scriptSectionAnchor(note, 'nic')).toBe('note-n1');
  });
});
