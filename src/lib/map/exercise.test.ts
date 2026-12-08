import { describe, expect, it } from 'vitest';
import type { GraphEdge, MapGraph } from './graph';
import { buildTree } from './layout';
import { branchNodes, edgesWithin, evaluateAssembly, recallScore, scatterPositions } from './exercise';

const edge = (from: string, to: string, type: GraphEdge['type']): GraphEdge => ({ id: `${from}>${to}`, origin: 'auto', from, to, type });

describe('Poskládej si sám', () => {
  const expected = [edge('a', 'b', 'contains'), edge('b', 'c', 'leadsTo'), edge('c', 'd', 'related'), edge('a', 'd', 'contrast')];

  it('správně, jiný typ nebo směr, navíc a chybějící; skóre', () => {
    const r = evaluateAssembly(expected, [
      { id: 'u1', from: 'a', to: 'b', type: 'contains' },
      { id: 'u2', from: 'd', to: 'c', type: 'related' }, // symetrický typ – směr nevadí
      { id: 'u3', from: 'c', to: 'b', type: 'leadsTo' }, // opačný směr = jiný typ
      { id: 'u4', from: 'b', to: 'd', type: 'example' }, // navíc
    ]);
    expect([...r.verdicts]).toEqual([
      ['u1', 'correct'],
      ['u2', 'correct'],
      ['u3', 'wrongType'],
      ['u4', 'extra'],
    ]);
    expect(r.missing.map((e) => e.id)).toEqual(['a>d']);
    expect({ correct: r.correct, wrongType: r.wrongType, extra: r.extra, total: r.total }).toEqual({ correct: 2, wrongType: 1, extra: 1, total: 4 });
    expect(r.score).toBe(50); // (2 + 0,5) / (4 + 1)
  });

  it('vše správně = 100, nic = 0, prázdná mapa = 100', () => {
    expect(evaluateAssembly(expected, expected.map((e, i) => ({ id: `u${i}`, from: e.from, to: e.to, type: e.type }))).score).toBe(100);
    expect(evaluateAssembly(expected, []).score).toBe(0);
    expect(evaluateAssembly([], []).score).toBe(100);
  });

  it('jedna vazba uživatele spáruje jen jednu vazbu mapy', () => {
    const r = evaluateAssembly([edge('a', 'b', 'contains')], [
      { id: 'u1', from: 'a', to: 'b', type: 'contains' },
      { id: 'u2', from: 'a', to: 'b', type: 'related' },
    ]);
    expect([...r.verdicts.values()]).toEqual(['correct', 'extra']);
  });

  it('větev do šířky s limitem, vazby uvnitř výběru, rozházení je stabilní podle semínka', () => {
    const graph: MapGraph = {
      nodes: ['s', 't', 'a', 'b', 'c'].map((id) => ({ id, kind: id === 's' ? 'subject' : 'custom', origin: 'auto', title: id })),
      edges: [edge('s', 't', 'contains'), edge('t', 'a', 'contains'), edge('t', 'b', 'contains'), edge('a', 'c', 'contains'), edge('b', 's', 'related')],
    };
    const tree = buildTree(graph);
    expect(branchNodes(tree, 't')).toEqual(['t', 'a', 'b', 'c']);
    expect(branchNodes(tree, 't', 2)).toEqual(['t', 'a']);
    expect(edgesWithin(graph, new Set(['t', 'a', 'b'])).map((e) => e.id)).toEqual(['t>a', 't>b']);
    const p1 = scatterPositions(['a', 'b', 'c'], 7);
    expect(scatterPositions(['a', 'b', 'c'], 7)).toEqual(p1);
    expect(p1.size).toBe(3);
  });
});

describe('Vybav si', () => {
  it('skóre v procentech', () => {
    expect(recallScore(3, 4)).toBe(75);
    expect(recallScore(0, 0)).toBe(0);
  });
});
