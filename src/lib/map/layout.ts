/**
 * Rozvržení mapy (čisté funkce): kostra stromu z vazeb „obsahuje“, sbalené větve, strom shora dolů
 * (listy pod uzlem s mnoha listy ve sloupci, aby mapa nebyla příliš široká) a radiální rozvržení.
 */
import type { GraphEdge, GraphNode, MapGraph } from './graph';

export interface MapTree {
  root: string;
  parent: Map<string, string>;
  children: Map<string, string[]>;
  depth: Map<string, number>;
}

/**
 * Strom mapy: rodič = první vazba „obsahuje“, která do uzlu vede (v pořadí vazeb). Uzly bez rodiče
 * se pověsí pod kořen (uzel předmětu, jinak první uzel). Kruhy se přeruší (uzel se zařadí jen jednou).
 */
export function buildTree(graph: MapGraph): MapTree {
  const ids = graph.nodes.map((n) => n.id);
  const root = graph.nodes.find((n) => n.kind === 'subject')?.id ?? ids[0] ?? '';
  const containsChildren = new Map<string, string[]>();
  for (const e of graph.edges) {
    if (e.type !== 'contains') continue;
    const list = containsChildren.get(e.from) ?? [];
    list.push(e.to);
    containsChildren.set(e.from, list);
  }
  const parent = new Map<string, string>();
  const children = new Map<string, string[]>(ids.map((id) => [id, []]));
  const depth = new Map<string, number>();
  const visit = (start: string, d: number) => {
    depth.set(start, d);
    const queue = [start];
    while (queue.length) {
      const id = queue.shift()!;
      for (const c of containsChildren.get(id) ?? []) {
        if (depth.has(c) || !children.has(c)) continue;
        parent.set(c, id);
        children.get(id)!.push(c);
        depth.set(c, depth.get(id)! + 1);
        queue.push(c);
      }
    }
  };
  if (root) visit(root, 0);
  // Osiřelé uzly: nejdřív ty, do kterých nevede žádné „obsahuje“ (začátky vlastních větví).
  const hasContainsParent = new Set(graph.edges.filter((e) => e.type === 'contains').map((e) => e.to));
  const orphans = [...ids.filter((id) => !depth.has(id) && !hasContainsParent.has(id)), ...ids.filter((id) => !depth.has(id))];
  for (const id of orphans) {
    if (depth.has(id) || !root) continue;
    parent.set(id, root);
    children.get(root)!.push(id);
    visit(id, 1);
  }
  return { root, parent, children, depth };
}

/** Všichni potomci uzlu ve stromu. */
export function descendants(tree: MapTree, id: string): string[] {
  const out: string[] = [];
  const stack = [...(tree.children.get(id) ?? [])];
  while (stack.length) {
    const c = stack.pop()!;
    out.push(c);
    stack.push(...(tree.children.get(c) ?? []));
  }
  return out;
}

/** Uzly skryté sbalením (potomci sbalených uzlů). */
export function hiddenByCollapse(tree: MapTree, collapsed: ReadonlySet<string>): Set<string> {
  const hidden = new Set<string>();
  for (const id of collapsed) for (const d of descendants(tree, id)) hidden.add(d);
  return hidden;
}

export type LayoutMode = 'tree' | 'radial';

export interface LayoutOptions {
  /** Šířka slotu uzlu (strom). */
  slot?: number;
  /** Výška patra (strom) / vzdálenost kruhů (radiální). */
  level?: number;
  /** Výška řádku listů ve sloupci. */
  row?: number;
  /** Od kolika listů pod jedním uzlem se listy skládají do sloupce. */
  stackFrom?: number;
}

export type Positions = Map<string, { x: number; y: number }>;

/** Automatické rozvržení viditelných uzlů (skryté sbalením se nepočítají). */
export function layoutMap(tree: MapTree, mode: LayoutMode, hidden: ReadonlySet<string> = new Set(), options: LayoutOptions = {}): Positions {
  const slot = options.slot ?? 190;
  const level = options.level ?? (mode === 'tree' ? 130 : 210);
  const row = options.row ?? 56;
  const stackFrom = options.stackFrom ?? 4;
  const positions: Positions = new Map();
  if (!tree.root) return positions;
  const kids = (id: string) => (tree.children.get(id) ?? []).filter((c) => !hidden.has(c));
  const isLeaf = (id: string) => kids(id).length === 0;
  /** Listy pod uzlem s mnoha listy jdou do sloupce (zabírají jeden slot). */
  const stacked = (id: string) => {
    const k = kids(id);
    return k.length >= stackFrom && k.every(isLeaf);
  };

  // Šířka podstromu ve slotech (strom) / váha pro úhel (radiální).
  const width = new Map<string, number>();
  const measure = (id: string): number => {
    const k = kids(id);
    let w: number;
    if (k.length === 0) w = 1;
    else if (stacked(id)) w = mode === 'tree' ? 1 : Math.max(1, Math.ceil(k.length / 2));
    else w = k.reduce((sum, c) => sum + measure(c), 0);
    width.set(id, w);
    return w;
  };
  const total = measure(tree.root);

  if (mode === 'tree') {
    const place = (id: string, left: number, y: number) => {
      const w = width.get(id)!;
      const x = (left + w / 2) * slot;
      positions.set(id, { x, y });
      const k = kids(id);
      if (k.length === 0) return;
      if (stacked(id)) {
        k.forEach((c, i) => positions.set(c, { x: x + slot * 0.12, y: y + level + i * row }));
        return;
      }
      let cursor = left;
      for (const c of k) {
        place(c, cursor, y + level);
        cursor += width.get(c)!;
      }
    };
    place(tree.root, 0, 0);
    // Střed na nule.
    const shift = (total * slot) / 2;
    for (const p of positions.values()) p.x -= shift;
    return positions;
  }

  // Radiální: úhel podle váhy podstromu, poloměr podle hloubky.
  positions.set(tree.root, { x: 0, y: 0 });
  const placeRadial = (id: string, start: number, end: number, depth: number) => {
    const k = kids(id);
    const sum = k.reduce((acc, c) => acc + width.get(c)!, 0) || 1;
    let cursor = start;
    for (const c of k) {
      const share = ((end - start) * width.get(c)!) / sum;
      const angle = cursor + share / 2;
      // Sourozenci-listy ve sloupci se střídají na dvou kruzích, aby se popisky nepřekrývaly.
      const ring = stacked(id) && k.indexOf(c) % 2 === 1 ? 0.45 : 0;
      const r = (depth + ring) * level;
      positions.set(c, { x: Math.cos(angle) * r, y: Math.sin(angle) * r });
      placeRadial(c, cursor, cursor + share, depth + 1);
      cursor += share;
    }
  };
  placeRadial(tree.root, -Math.PI / 2, (3 * Math.PI) / 2, 1);
  return positions;
}

/** Výsledná pozice: uložená (po přetažení), jinak z rozvržení. */
export function resolvePositions(nodes: readonly GraphNode[], auto: Positions): Positions {
  const out: Positions = new Map();
  for (const n of nodes) {
    if (n.x !== undefined && n.y !== undefined) out.set(n.id, { x: n.x, y: n.y });
    else {
      const p = auto.get(n.id);
      if (p) out.set(n.id, { ...p });
    }
  }
  return out;
}

/** Hranice uzlů (pro „přizpůsobit oknu“ a export). */
export function bounds(positions: Positions, pad = 0): { minX: number; minY: number; maxX: number; maxY: number } {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of positions.values()) {
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x);
    maxY = Math.max(maxY, p.y);
  }
  if (minX === Infinity) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
}

/** Vazby, které nejsou hranou stromu (kreslí se navíc). */
export function nonTreeEdges(tree: MapTree, edges: readonly GraphEdge[]): GraphEdge[] {
  return edges.filter((e) => !(e.type === 'contains' && tree.parent.get(e.to) === e.from));
}
