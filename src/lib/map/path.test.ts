import { describe, expect, it } from 'vitest';
import type { GraphEdge, GraphNode, MapGraph } from './graph';
import { describePath, describeStep, shortestPath } from './path';

const node = (id: string, title = id.toUpperCase()): GraphNode => ({ id, kind: 'custom', origin: 'manual', title });
const edge = (from: string, to: string, type: GraphEdge['type'], label?: string): GraphEdge => ({ id: `${from}-${to}-${type}`, origin: 'manual', from, to, type, ...(label && { label }) });

const graph: MapGraph = {
  nodes: ['s', 'a', 'b', 'c', 'd', 'x'].map((id) => node(id)),
  edges: [edge('s', 'a', 'contains'), edge('s', 'b', 'contains'), edge('a', 'c', 'leadsTo', 'způsobuje'), edge('d', 'c', 'example'), edge('b', 'd', 'contains'), edge('a', 'b', 'related')],
};

describe('jak souvisí A a B', () => {
  it('nejkratší cesta bez ohledu na směr, přednost mají souvislosti před hierarchií', () => {
    const path = shortestPath(graph, 'a', 'b')!;
    expect(path.map((s) => s.edge.type)).toEqual(['related']);
    const long = shortestPath(graph, 's', 'c')!;
    expect(long.map((s) => [s.from, s.to, s.forward])).toEqual([
      ['s', 'a', true],
      ['a', 'c', true],
    ]);
    expect(shortestPath(graph, 'c', 'b')!.map((s) => [s.from, s.to, s.forward])).toEqual([
      ['c', 'a', false],
      ['a', 'b', true],
    ]);
  });

  it('při stejné délce se vyhne kořeni předmětu, kratší cesta přes kořen má ale přednost', () => {
    const g: MapGraph = {
      nodes: [{ ...node('root'), kind: 'subject' }, ...['t1', 't2', 'm', 'k', 'ch', 'c'].map((id) => node(id))],
      edges: [edge('root', 't1', 'contains'), edge('root', 't2', 'contains'), edge('t1', 'm', 'contains'), edge('t1', 'ch', 'contains'), edge('ch', 't2', 'related'), edge('t2', 'c', 'contains'), edge('root', 'k', 'contains')],
    };
    expect(shortestPath(g, 'm', 'c')!.map((s) => s.to)).toEqual(['t1', 'ch', 't2', 'c']);
    expect(shortestPath(g, 'm', 'k')!.map((s) => s.to)).toEqual(['t1', 'root', 'k']);
  });

  it('bez souvislosti null, stejný uzel prázdná cesta', () => {
    expect(shortestPath(graph, 'a', 'x')).toBeNull();
    expect(shortestPath(graph, 'a', 'a')).toEqual([]);
  });

  it('věta: popisek vazby po směru i proti směru, sloveso podle typu a směru', () => {
    const title = (id: string) => id.toUpperCase();
    expect(describeStep({ from: 'c', to: 'a', edge: edge('a', 'c', 'leadsTo', 'způsobuje'), forward: false }, title)).toBe('„A“ způsobuje „C“');
    expect(describeStep({ from: 'a', to: 's', edge: edge('s', 'a', 'contains'), forward: false }, title)).toBe('„A“ je součástí „S“');
    expect(describeStep({ from: 'c', to: 'd', edge: edge('d', 'c', 'example'), forward: false }, title)).toBe('„C“ je příkladem „D“');
    expect(describePath(shortestPath(graph, 'c', 'b'), graph.nodes, 'c', 'b')).toBe('„A“ způsobuje „C“, „A“ souvisí s „B“.');
    expect(describePath(null, graph.nodes, 'a', 'x')).toBe('„A“ a „X“ spolu v mapě nesouvisí – zkus je propojit.');
  });
});
