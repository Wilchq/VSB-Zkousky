/** Cvičení s mapou (čisté funkce): výběr uzlů, rozházení, vyhodnocení „Poskládej si sám“ a „Vybav si“. */
import type { MapEdgeType } from '../model';
import { seededRng, shuffle } from '../shuffle';
import type { GraphEdge, MapGraph } from './graph';
import type { MapTree } from './layout';

/** Nejvýš tolik uzlů v jednom cvičení (přehlednost). */
export const EXERCISE_MAX_NODES = 24;

/** Uzly větve (kořen + potomci ve stromu do šířky), nejvýš `max`. */
export function branchNodes(tree: MapTree, root: string, max = EXERCISE_MAX_NODES): string[] {
  const out: string[] = [];
  const queue = [root];
  while (queue.length && out.length < max) {
    const id = queue.shift()!;
    out.push(id);
    queue.push(...(tree.children.get(id) ?? []));
  }
  return out;
}

/** Rozházené pozice uzlů v mřížce (náhodně podle semínka), aby nic neprozrazovalo strukturu. */
export function scatterPositions(ids: readonly string[], seed: number, cell = { w: 220, h: 110 }): Map<string, { x: number; y: number }> {
  const rng = seededRng(seed);
  const cols = Math.max(2, Math.ceil(Math.sqrt(ids.length * 1.6)));
  const order = shuffle(ids, rng);
  const out = new Map<string, { x: number; y: number }>();
  order.forEach((id, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    out.set(id, { x: (col - (cols - 1) / 2) * cell.w + (rng() - 0.5) * 40, y: row * cell.h + (rng() - 0.5) * 30 + (col % 2) * 24 });
  });
  return out;
}

export interface UserEdge {
  id: string;
  from: string;
  to: string;
  type: MapEdgeType;
}

export type EdgeVerdict = 'correct' | 'wrongType' | 'extra';

export interface AssemblyResult {
  /** Hodnocení každé vazby uživatele podle id. */
  verdicts: Map<string, EdgeVerdict>;
  /** Vazby mapy, které uživatel nepropojil. */
  missing: GraphEdge[];
  correct: number;
  wrongType: number;
  extra: number;
  /** Počet vazeb, které měly vzniknout. */
  total: number;
  /** 0–100: (správně + ½ správná dvojice s jiným typem) / (vazby mapy + navíc). */
  score: number;
}

/** U symetrických typů nezáleží na směru, u „obsahuje“ a ostatních ano – ale opačný směr se počítá jako jiný typ. */
const SYMMETRIC = new Set<MapEdgeType>(['contrast', 'related']);
const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Vyhodnocení „Poskládej si sám“: vazby uživatele proti vazbám mapy mezi vybranými uzly. */
export function evaluateAssembly(expected: readonly GraphEdge[], user: readonly UserEdge[]): AssemblyResult {
  const byPair = new Map<string, GraphEdge[]>();
  for (const e of expected) byPair.set(pairKey(e.from, e.to), [...(byPair.get(pairKey(e.from, e.to)) ?? []), e]);
  const matched = new Set<string>();
  const verdicts = new Map<string, EdgeVerdict>();
  // Nejdřív přesné shody, pak dvojice s jiným typem nebo směrem.
  const pending: UserEdge[] = [];
  for (const u of user) {
    const exact = (byPair.get(pairKey(u.from, u.to)) ?? []).find(
      (e) => !matched.has(e.id) && e.type === u.type && (SYMMETRIC.has(e.type) || (e.from === u.from && e.to === u.to)),
    );
    if (exact) {
      matched.add(exact.id);
      verdicts.set(u.id, 'correct');
    } else pending.push(u);
  }
  for (const u of pending) {
    const near = (byPair.get(pairKey(u.from, u.to)) ?? []).find((e) => !matched.has(e.id));
    if (near) {
      matched.add(near.id);
      verdicts.set(u.id, 'wrongType');
    } else verdicts.set(u.id, 'extra');
  }
  const count = (v: EdgeVerdict) => [...verdicts.values()].filter((x) => x === v).length;
  const correct = count('correct');
  const wrongType = count('wrongType');
  const extra = count('extra');
  const total = expected.length;
  const denominator = total + extra;
  return {
    verdicts,
    missing: expected.filter((e) => !matched.has(e.id)),
    correct,
    wrongType,
    extra,
    total,
    score: denominator === 0 ? 100 : Math.round(((correct + wrongType / 2) / denominator) * 100),
  };
}

/** Vazby mapy mezi vybranými uzly (co se má poskládat). */
export function edgesWithin(graph: MapGraph, ids: ReadonlySet<string>): GraphEdge[] {
  return graph.edges.filter((e) => ids.has(e.from) && ids.has(e.to));
}

/** Skóre „Vybav si“ v procentech. */
export function recallScore(known: number, total: number): number {
  return total === 0 ? 0 : Math.round((known / total) * 100);
}
