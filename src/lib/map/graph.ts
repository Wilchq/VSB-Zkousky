/**
 * Myšlenková mapa – typy a skládání (čisté funkce). Mapa = kostra ze struktury předmětu
 * + uložené uzly a vazby (úpravy kostry pod stejným id, importované a ruční uzly).
 */
import type { MapEdge, MapEdgeType, MapLink, MapNode, MapOrigin } from '../model';

export type MapNodeKind = 'subject' | 'topic' | 'lesson' | 'term' | 'note' | 'heading' | 'custom';

export interface GraphNode {
  id: string;
  kind: MapNodeKind;
  origin: MapOrigin;
  title: string;
  description?: string;
  /** Skupina = okruh. */
  topicId?: string;
  link?: MapLink;
  /** Uložená pozice (přetažení); jinak automatické rozvržení. */
  x?: number;
  y?: number;
  /** Uzel kostry, který uživatel upravil (text). */
  edited?: boolean;
}

export interface GraphEdge {
  id: string;
  origin: MapOrigin;
  from: string;
  to: string;
  type: MapEdgeType;
  label?: string;
}

export interface MapGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export const MAP_EDGE_TYPES: readonly MapEdgeType[] = ['contains', 'leadsTo', 'prerequisite', 'example', 'contrast', 'related'];

export const EDGE_TYPE_LABELS: Record<MapEdgeType, string> = {
  contains: 'obsahuje',
  leadsTo: 'vede k',
  prerequisite: 'předpoklad',
  example: 'příklad',
  contrast: 'protiklad',
  related: 'souvisí',
};

export const EDGE_TYPE_HINTS: Record<MapEdgeType, string> = {
  contains: 'celek → část',
  leadsTo: 'příčina → důsledek',
  prerequisite: 'nejdřív → potom',
  example: 'pojem → příklad',
  contrast: 'opak, srovnání',
  related: 'jiná souvislost',
};

/** Hierarchické typy se kreslí plnou čarou, ostatní přerušovaně s popiskem. */
export function isHierarchical(type: MapEdgeType): boolean {
  return type === 'contains' || type === 'prerequisite';
}

/** Id vazby kostry – stabilní, aby šla uložit úprava. */
export function autoEdgeId(type: MapEdgeType, from: string, to: string): string {
  return `a:e:${type}:${from}>${to}`;
}

/**
 * Složí kostru s uloženými řádky: úprava kostry (stejné id) přepíše text a pozici, `deleted` uzel / vazbu skryje;
 * importované a ruční uzly a vazby se přidají. Vazby bez obou konců a smyčky na sebe se vynechají.
 */
export function composeMap(skeleton: MapGraph, storedNodes: readonly MapNode[], storedEdges: readonly MapEdge[]): MapGraph {
  const stored = new Map(storedNodes.map((n) => [n.id, n]));
  const nodes: GraphNode[] = [];
  const seen = new Set<string>();
  for (const base of skeleton.nodes) {
    const row = stored.get(base.id);
    seen.add(base.id);
    if (row?.deleted) continue;
    if (!row) {
      nodes.push(base);
      continue;
    }
    const edited = (row.title !== undefined && row.title !== base.title) || (row.description !== undefined && row.description !== base.description);
    nodes.push({
      ...base,
      title: row.title?.trim() || base.title,
      description: row.description ?? base.description,
      x: row.x ?? base.x,
      y: row.y ?? base.y,
      ...(edited ? { edited: true } : {}),
    });
  }
  for (const row of storedNodes) {
    if (seen.has(row.id) || row.deleted || row.origin === 'auto') continue;
    nodes.push({
      id: row.id,
      kind: 'custom',
      origin: row.origin,
      title: row.title?.trim() || 'Bez názvu',
      description: row.description,
      topicId: row.topicId,
      link: row.link,
      x: row.x,
      y: row.y,
    });
  }
  const ids = new Set(nodes.map((n) => n.id));
  const storedEdgesById = new Map(storedEdges.map((e) => [e.id, e]));
  const edges: GraphEdge[] = [];
  const edgeSeen = new Set<string>();
  const push = (e: GraphEdge) => {
    if (e.from === e.to || !ids.has(e.from) || !ids.has(e.to)) return;
    edges.push(e);
  };
  for (const base of skeleton.edges) {
    edgeSeen.add(base.id);
    const row = storedEdgesById.get(base.id);
    if (row?.deleted) continue;
    push(row ? { ...base, type: row.type, label: row.label } : base);
  }
  for (const row of storedEdges) {
    if (edgeSeen.has(row.id) || row.deleted || row.origin === 'auto') continue;
    push({ id: row.id, origin: row.origin, from: row.from, to: row.to, type: row.type, label: row.label });
  }
  return { nodes, edges };
}
