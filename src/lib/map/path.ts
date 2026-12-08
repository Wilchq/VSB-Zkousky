/** „Jak souvisí A a B“ (čisté funkce): nejkratší cesta mapou bez ohledu na směr vazeb a popis větou. */
import type { MapEdgeType } from '../model';
import type { GraphEdge, GraphNode, MapGraph } from './graph';

export interface PathStep {
  from: string;
  to: string;
  edge: GraphEdge;
  /** Krok jde po směru vazby (from = edge.from). */
  forward: boolean;
}

/**
 * Nejkratší cesta (nejméně vazeb) z `a` do `b`; směr vazeb se nebere v úvahu. Při stejném počtu vazeb má přednost
 * cesta, která nejde přes kořen předmětu, a pak ta s méně vazbami „obsahuje“ (souvislosti jsou zajímavější
 * než hierarchie). Null = nesouvisí.
 */
export function shortestPath(graph: MapGraph, a: string, b: string): PathStep[] | null {
  if (a === b) return [];
  const adjacent = new Map<string, PathStep[]>();
  const push = (id: string, step: PathStep) => {
    const list = adjacent.get(id) ?? [];
    list.push(step);
    adjacent.set(id, list);
  };
  for (const edge of graph.edges) {
    push(edge.from, { from: edge.from, to: edge.to, edge, forward: true });
    push(edge.to, { from: edge.to, to: edge.from, edge, forward: false });
  }
  const roots = new Set(graph.nodes.filter((n) => n.kind === 'subject').map((n) => n.id));
  // Cena kroku: počet vazeb rozhoduje vždy, průchod kořenem a vazba „obsahuje“ jen při shodě.
  const cost = (step: PathStep) => 1_000_000 + (roots.has(step.to) && step.to !== b ? 1000 : 0) + (step.edge.type === 'contains' ? 1 : 0);
  const dist = new Map<string, number>([[a, 0]]);
  const prev = new Map<string, PathStep>();
  const done = new Set<string>();
  // Dijkstra s lineárním výběrem – mapy mají nejvýš stovky uzlů.
  while (!done.has(b)) {
    let current: string | null = null;
    let best = Infinity;
    for (const [id, d] of dist) if (!done.has(id) && d < best) [current, best] = [id, d];
    if (current === null) return null;
    done.add(current);
    for (const step of adjacent.get(current) ?? []) {
      const d = best + cost(step);
      if (!done.has(step.to) && d < (dist.get(step.to) ?? Infinity)) {
        dist.set(step.to, d);
        prev.set(step.to, step);
      }
    }
  }
  const path: PathStep[] = [];
  for (let step = prev.get(b); step; step = prev.get(step.from)) path.unshift(step);
  return path;
}

const VERBS: Record<MapEdgeType, [forward: string, backward: string]> = {
  contains: ['obsahuje', 'je součástí'],
  leadsTo: ['vede k', 'vyplývá z'],
  prerequisite: ['je předpokladem pro', 'navazuje na'],
  example: ['má příklad', 'je příkladem'],
  contrast: ['je protikladem k', 'je protikladem k'],
  related: ['souvisí s', 'souvisí s'],
};

/** Jeden krok větou: „A obsahuje B“; s popiskem vazby po směru „A ukládá se do B“, proti směru „B ukládá se do A“. */
export function describeStep(step: PathStep, title: (id: string) => string): string {
  const quote = (id: string) => `„${title(id)}“`;
  const label = step.edge.label?.trim();
  if (label) return step.forward ? `${quote(step.from)} ${label} ${quote(step.to)}` : `${quote(step.to)} ${label} ${quote(step.from)}`;
  return `${quote(step.from)} ${VERBS[step.edge.type][step.forward ? 0 : 1]} ${quote(step.to)}`;
}

/** Celá cesta jako věta. */
export function describePath(path: readonly PathStep[] | null, nodes: readonly GraphNode[], a: string, b: string): string {
  const byId = new Map(nodes.map((n) => [n.id, n.title]));
  const title = (id: string) => byId.get(id) ?? '?';
  if (path === null) return `„${title(a)}“ a „${title(b)}“ spolu v mapě nesouvisí – zkus je propojit.`;
  if (path.length === 0) return `To je tentýž uzel.`;
  const sentence = path.map((s) => describeStep(s, title)).join(', ');
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}
