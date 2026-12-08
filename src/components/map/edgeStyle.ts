import type { MapEdgeType } from '../../lib/model';

/** Barvy typů vazeb (CSS proměnné motivu – fungují ve světlém i tmavém režimu). */
export const EDGE_COLORS: Record<MapEdgeType, string> = {
  contains: 'var(--map-contains)',
  prerequisite: 'var(--warning)',
  leadsTo: 'var(--accent)',
  example: 'var(--success)',
  contrast: 'var(--danger)',
  related: 'var(--muted)',
};

/** Typy vazeb se šipkou (směr je podstatný). */
export const ARROW_TYPES: ReadonlySet<MapEdgeType> = new Set<MapEdgeType>(['prerequisite', 'leadsTo', 'example']);

export function edgeDash(type: MapEdgeType): string | undefined {
  return type === 'contains' || type === 'prerequisite' ? undefined : type === 'related' ? '3 5' : '7 5';
}
