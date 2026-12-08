import { describe, expect, it } from 'vitest';
import { autoEdgeId, composeMap, isHierarchical, type MapGraph } from './graph';
import type { MapEdge, MapNode } from '../model';

const skeleton: MapGraph = {
  nodes: [
    { id: 'a:s:s', kind: 'subject', origin: 'auto', title: 'Bio' },
    { id: 'a:t:t1', kind: 'topic', origin: 'auto', title: 'Buňka', topicId: 't1' },
    { id: 'a:t:t2', kind: 'topic', origin: 'auto', title: 'Genetika', topicId: 't2' },
  ],
  edges: [
    { id: autoEdgeId('contains', 'a:s:s', 'a:t:t1'), origin: 'auto', from: 'a:s:s', to: 'a:t:t1', type: 'contains' },
    { id: autoEdgeId('contains', 'a:s:s', 'a:t:t2'), origin: 'auto', from: 'a:s:s', to: 'a:t:t2', type: 'contains' },
  ],
};
const node = (n: Partial<MapNode> & { id: string }): MapNode => ({ subjectId: 's', origin: 'manual', updatedAt: 1, ...n });
const edge = (e: Partial<MapEdge> & { id: string; from: string; to: string }): MapEdge => ({ subjectId: 's', origin: 'manual', type: 'related', updatedAt: 1, ...e });

describe('složení mapy', () => {
  it('bez uložených řádků = kostra', () => {
    expect(composeMap(skeleton, [], [])).toEqual(skeleton);
  });

  it('úprava kostry přepíše text a pozici, smazaný uzel zmizí i s vazbami', () => {
    const map = composeMap(skeleton, [node({ id: 'a:t:t1', origin: 'auto', title: 'Stavba buňky', x: 5, y: 6 }), node({ id: 'a:t:t2', origin: 'auto', deleted: true })], []);
    expect(map.nodes.map((n) => n.id)).toEqual(['a:s:s', 'a:t:t1']);
    expect(map.nodes[1]).toMatchObject({ title: 'Stavba buňky', x: 5, y: 6, edited: true, kind: 'topic' });
    expect(map.edges).toHaveLength(1);
  });

  it('jen pozice uzel neoznačí jako upravený', () => {
    const map = composeMap(skeleton, [node({ id: 'a:t:t1', origin: 'auto', x: 1, y: 2 })], []);
    expect(map.nodes[1].edited).toBeUndefined();
  });

  it('přidá ruční a importované uzly a vazby; vazby bez konců a smyčky vynechá', () => {
    const map = composeMap(
      skeleton,
      [node({ id: 'm1', title: 'Energie', topicId: 't1' }), node({ id: 'i1', origin: 'import', title: 'ATP', sourceKey: 'atp' }), node({ id: 'gone', deleted: true })],
      [
        edge({ id: 'e1', from: 'a:t:t1', to: 'm1', type: 'leadsTo', label: 'potřebuje' }),
        edge({ id: 'e2', from: 'm1', to: 'nic' }),
        edge({ id: 'e3', from: 'm1', to: 'm1' }),
        edge({ id: 'e4', from: 'm1', to: 'i1', deleted: true }),
      ],
    );
    expect(map.nodes.slice(3)).toEqual([
      { id: 'm1', kind: 'custom', origin: 'manual', title: 'Energie', description: undefined, topicId: 't1', link: undefined, x: undefined, y: undefined },
      { id: 'i1', kind: 'custom', origin: 'import', title: 'ATP', description: undefined, topicId: undefined, link: undefined, x: undefined, y: undefined },
    ]);
    expect(map.edges.map((e) => e.id)).toEqual([skeleton.edges[0].id, skeleton.edges[1].id, 'e1']);
  });

  it('vazba kostry: změna typu a popisku, smazání', () => {
    const [e1, e2] = skeleton.edges;
    const map = composeMap(skeleton, [], [edge({ id: e1.id, origin: 'auto', from: e1.from, to: e1.to, type: 'example', label: 'třeba' }), edge({ id: e2.id, origin: 'auto', from: e2.from, to: e2.to, deleted: true })]);
    expect(map.edges).toEqual([{ ...e1, type: 'example', label: 'třeba' }]);
  });

  it('osiřelá úprava kostry (obsah už neexistuje) se neukáže', () => {
    expect(composeMap(skeleton, [node({ id: 'a:l:pryc', origin: 'auto', x: 1, y: 1 })], []).nodes).toHaveLength(3);
  });

  it('hierarchické typy', () => {
    expect(isHierarchical('contains')).toBe(true);
    expect(isHierarchical('prerequisite')).toBe(true);
    expect(isHierarchical('leadsTo')).toBe(false);
  });
});
