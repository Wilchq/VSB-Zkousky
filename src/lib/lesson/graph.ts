/**
 * Graf předpokladů lekcí (zadání v3, sekce 6.2). Hrana a → b = „a má předpoklad b“.
 * Používá ho import, editor i validate:content.
 */

export type Edges = ReadonlyMap<string, readonly string[]>;

/**
 * První nalezený cyklus jako seznam uzlů, kde první a poslední jsou stejné
 * (např. ['a', 'b', 'a']), nebo null. Hrany na neznámé uzly se ignorují jen tehdy,
 * když z nich nic nevede (nijak nevadí).
 */
export function findCycle(edges: Edges): string[] | null {
  const state = new Map<string, 'open' | 'done'>();
  const stack: string[] = [];

  const visit = (node: string): string[] | null => {
    const s = state.get(node);
    if (s === 'done') return null;
    if (s === 'open') return [...stack.slice(stack.indexOf(node)), node];
    state.set(node, 'open');
    stack.push(node);
    for (const next of edges.get(node) ?? []) {
      const cycle = visit(next);
      if (cycle) return cycle;
    }
    stack.pop();
    state.set(node, 'done');
    return null;
  };

  for (const node of edges.keys()) {
    const cycle = visit(node);
    if (cycle) return cycle;
  }
  return null;
}

/** Vytvořila by nová hrana from → to cyklus? (editor nenabídne takový předpoklad) */
export function wouldCreateCycle(edges: Edges, from: string, to: string): boolean {
  if (from === to) return true;
  const next = new Map(edges);
  next.set(from, [...(edges.get(from) ?? []), to]);
  return findCycle(next) !== null;
}
