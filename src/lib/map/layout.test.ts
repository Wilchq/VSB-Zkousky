import { describe, expect, it } from 'vitest';
import type { GraphEdge, GraphNode, MapGraph } from './graph';
import { bounds, buildTree, descendants, hiddenByCollapse, layoutMap, nonTreeEdges, resolvePositions } from './layout';

const n = (id: string, kind: GraphNode['kind'] = 'custom'): GraphNode => ({ id, kind, origin: 'auto', title: id });
const c = (from: string, to: string, type: GraphEdge['type'] = 'contains'): GraphEdge => ({ id: `${from}>${to}:${type}`, origin: 'auto', from, to, type });

const graph: MapGraph = {
  nodes: [n('root', 'subject'), n('a'), n('b'), n('a1'), n('a2'), n('b1'), n('b2'), n('b3'), n('b4'), n('free')],
  edges: [c('root', 'a'), c('root', 'b'), c('a', 'a1'), c('a', 'a2'), c('b', 'b1'), c('b', 'b2'), c('b', 'b3'), c('b', 'b4'), c('a1', 'b1'), c('a2', 'b1', 'leadsTo'), c('b4', 'root')],
};

describe('strom mapy', () => {
  const tree = buildTree(graph);
  it('rodič = první „obsahuje“, osiřelé uzly pod kořenem, kruh se přeruší', () => {
    expect(tree.root).toBe('root');
    expect(tree.parent.get('b1')).toBe('b');
    expect(tree.parent.get('free')).toBe('root');
    expect(tree.parent.has('root')).toBe(false);
    expect(tree.depth.get('a1')).toBe(2);
    expect(descendants(tree, 'b').sort()).toEqual(['b1', 'b2', 'b3', 'b4']);
  });

  it('vazby mimo strom', () => {
    expect(nonTreeEdges(tree, graph.edges).map((e) => e.id)).toEqual(['a1>b1:contains', 'a2>b1:leadsTo', 'b4>root:contains']);
  });

  it('sbalení skryje potomky', () => {
    expect([...hiddenByCollapse(tree, new Set(['a']))].sort()).toEqual(['a1', 'a2']);
  });
});

describe('rozvržení', () => {
  const tree = buildTree(graph);
  it('strom: patra shora dolů, rodič nad středem dětí, hodně listů ve sloupci', () => {
    const p = layoutMap(tree, 'tree', new Set(), { slot: 100, level: 100, row: 50, stackFrom: 4 });
    expect(p.get('root')!.y).toBe(0);
    expect(p.get('a')!.y).toBe(100);
    expect(p.get('a')!.x).toBe((p.get('a1')!.x + p.get('a2')!.x) / 2);
    // b má 4 listy → sloupec pod ním
    expect(p.get('b2')!.x).toBe(p.get('b1')!.x);
    expect(p.get('b2')!.y - p.get('b1')!.y).toBe(50);
    // všechny uzly mají pozici, žádné dva na stejném místě
    expect(p.size).toBe(10);
    expect(new Set([...p.values()].map((v) => `${v.x},${v.y}`)).size).toBe(10);
  });

  it('skryté uzly se nerozvrhují a uvolní místo', () => {
    const full = layoutMap(tree, 'tree');
    const collapsed = layoutMap(tree, 'tree', hiddenByCollapse(tree, new Set(['b'])));
    expect(collapsed.has('b1')).toBe(false);
    const b = bounds(collapsed);
    const f = bounds(full);
    expect(b.maxY).toBeLessThan(f.maxY);
  });

  it('radiální: kořen uprostřed, děti na kruhu podle hloubky', () => {
    const p = layoutMap(tree, 'radial', new Set(), { level: 100 });
    expect(p.get('root')).toEqual({ x: 0, y: 0 });
    expect(Math.hypot(p.get('a')!.x, p.get('a')!.y)).toBeCloseTo(100);
    expect(Math.hypot(p.get('a1')!.x, p.get('a1')!.y)).toBeCloseTo(200);
  });

  it('uložená pozice má přednost', () => {
    const auto = new Map([['a', { x: 1, y: 1 }], ['b', { x: 2, y: 2 }]]);
    const r = resolvePositions([{ ...n('a'), x: 50, y: 60 }, n('b'), n('nic')], auto);
    expect([...r]).toEqual([['a', { x: 50, y: 60 }], ['b', { x: 2, y: 2 }]]);
  });

  it('prázdná mapa', () => {
    expect(layoutMap(buildTree({ nodes: [], edges: [] }), 'tree').size).toBe(0);
    expect(bounds(new Map())).toEqual({ minX: 0, minY: 0, maxX: 0, maxY: 0 });
  });
});
