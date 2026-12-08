import { forwardRef, memo, useCallback, useEffect, useImperativeHandle, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Maximize, Minus, Plus } from 'lucide-react';
import type { GraphEdge, GraphNode } from '../../lib/map/graph';
import { borderPoint, curveControl, curveMidpoint, fitText, nodeSize } from '../../lib/map/geometry';
import type { Positions } from '../../lib/map/layout';
import { subjectColorStyle, type PaletteKey } from '../../lib/palette';
import { ARROW_TYPES, EDGE_COLORS, edgeDash } from './edgeStyle';

export interface MapViewport {
  x: number;
  y: number;
  k: number;
}

export interface MapCanvasHandle {
  /** Přizpůsobí zobrazení všem uzlům. */
  fit: () => void;
  /** Posune zobrazení na uzel (insetRight = šířka panelu vpravo, který uzel nesmí zakrýt). */
  centerOn: (id: string, insetRight?: number) => void;
  /** Střed zobrazení ve světových souřadnicích (pro nový uzel). */
  center: () => { x: number; y: number };
  /** Kořenový SVG prvek (export). */
  svg: () => SVGSVGElement | null;
  /** Hranice všech zobrazených uzlů (export). */
  contentBounds: () => { minX: number; minY: number; maxX: number; maxY: number } | null;
}

/** Zvýraznění vazby po vyhodnocení cvičení. */
export type EdgeTone = 'ok' | 'type' | 'extra' | 'missing';
const TONE_COLORS: Record<EdgeTone, string> = { ok: 'var(--success)', type: 'var(--warning)', extra: 'var(--danger)', missing: 'var(--muted)' };

interface MapCanvasProps {
  nodes: readonly GraphNode[];
  edges: readonly GraphEdge[];
  positions: Positions;
  colors: ReadonlyMap<string, PaletteKey>;
  subjectColor: PaletteKey;
  selectedId: string | null;
  /** Uzly ke zvýraznění (sousedé při najetí, cesta); ostatní se ztlumí. Null = nic neztlumit. */
  focus: ReadonlySet<string> | null;
  /** Vazby ke zvýraznění (cesta). */
  focusEdges?: ReadonlySet<string> | null;
  /** Barva vazeb podle vyhodnocení (Poskládej si sám). */
  edgeTones?: ReadonlyMap<string, EdgeTone>;
  examIds: ReadonlySet<string>;
  /** Uzly s dětmi ve stromu → sbalitelné; hodnota = sbaleno. */
  collapsible: ReadonlyMap<string, boolean>;
  /** Skrýt názvy (režim „Vybav si“). */
  maskedIds?: ReadonlySet<string>;
  /** Povolit úpravy (přetažení a propojování). */
  editable: boolean;
  onSelect: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onMove: (id: string, x: number, y: number) => void;
  onConnect?: (from: string, to: string) => void;
  onToggleCollapse: (id: string) => void;
  ariaLabel: string;
  /** Šířka panelu vpravo, který při „přizpůsobit“ nesmí zakrýt uzly (na širokém plátně). */
  fitInsetRight?: number;
}

const MIN_K = 0.12;
const MAX_K = 2.5;

function clamp(v: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, v));
}

/** Plátno myšlenkové mapy (SVG): posun, zoom (kolečko, dva prsty), přetažení uzlu, propojení z úchytu. */
export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(function MapCanvas(props, ref) {
  const { nodes, edges, positions, onMove, onSelect, onConnect, editable, fitInsetRight } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const [view, setView] = useState<MapViewport>({ x: 0, y: 0, k: 1 });
  const viewRef = useRef(view);
  viewRef.current = view;
  // Přetahovaný uzel (pozice se uloží až po puštění).
  const [drag, setDrag] = useState<{ id: string; x: number; y: number } | null>(null);
  const [link, setLink] = useState<{ from: string; x: number; y: number } | null>(null);

  const toWorld = useCallback((clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    const v = viewRef.current;
    return { x: (clientX - (rect?.left ?? 0) - v.x) / v.k, y: (clientY - (rect?.top ?? 0) - v.y) / v.k };
  }, []);

  const contentBounds = useCallback(() => {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      const p = positions.get(n.id);
      if (!p) continue;
      const { w, h } = nodeSize(n);
      minX = Math.min(minX, p.x - w / 2);
      maxX = Math.max(maxX, p.x + w / 2);
      minY = Math.min(minY, p.y - h / 2);
      maxY = Math.max(maxY, p.y + h / 2 + 16);
    }
    return minX === Infinity ? null : { minX, minY, maxX, maxY };
  }, [nodes, positions]);

  const fit = useCallback(() => {
    const svg = svgRef.current;
    const b = contentBounds();
    if (!svg || !b) return;
    const rect = svg.getBoundingClientRect();
    const width = rect.width - (rect.width >= 640 ? (fitInsetRight ?? 0) : 0);
    const height = rect.height;
    const pad = 32;
    const k = clamp(Math.min((width - pad * 2) / (b.maxX - b.minX || 1), (height - pad * 2) / (b.maxY - b.minY || 1), 1.2), MIN_K, MAX_K);
    setView({ k, x: width / 2 - ((b.minX + b.maxX) / 2) * k, y: height / 2 - ((b.minY + b.maxY) / 2) * k });
  }, [contentBounds, fitInsetRight]);

  const centerOn = useCallback(
    (id: string, insetRight = 0) => {
      const p = positions.get(id);
      const svg = svgRef.current;
      if (!p || !svg) return;
      const { width, height } = svg.getBoundingClientRect();
      const k = Math.max(viewRef.current.k, 0.8);
      const usable = width - (width >= 640 ? insetRight : 0);
      setView({ k, x: usable / 2 - p.x * k, y: height / 2 - p.y * k });
    },
    [positions],
  );

  useImperativeHandle(
    ref,
    () => ({
      fit,
      centerOn,
      center: () => {
        const rect = svgRef.current?.getBoundingClientRect();
        return toWorld((rect?.left ?? 0) + (rect?.width ?? 0) / 2, (rect?.top ?? 0) + (rect?.height ?? 0) / 2);
      },
      svg: () => svgRef.current,
      contentBounds,
    }),
    [fit, centerOn, toWorld, contentBounds],
  );

  // První zobrazení: přizpůsobit oknu.
  const fitted = useRef(false);
  useEffect(() => {
    if (fitted.current || positions.size === 0) return;
    fitted.current = true;
    fit();
  }, [fit, positions.size]);

  const zoomAt = useCallback((factor: number, cx: number, cy: number) => {
    setView((v) => {
      const k = clamp(v.k * factor, MIN_K, MAX_K);
      const f = k / v.k;
      return { k, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f };
    });
  }, []);

  // Kolečko (i pinch na touchpadu = ctrl+kolečko) – posluchač musí být „non-passive“.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - rect.left, e.clientY - rect.top);
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  // Posun a pinch na pozadí.
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ dist: number; mid: { x: number; y: number } } | null>(null);
  const onBackgroundDown = (e: ReactPointerEvent<SVGRectElement>) => {
    (e.target as Element).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
    }
  };
  const onBackgroundMove = (e: ReactPointerEvent<SVGRectElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2 && gesture.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const rect = svgRef.current!.getBoundingClientRect();
      const g = gesture.current;
      setView((v) => ({ ...v, x: v.x + mid.x - g.mid.x, y: v.y + mid.y - g.mid.y }));
      zoomAt(dist / (g.dist || dist), mid.x - rect.left, mid.y - rect.top);
      gesture.current = { dist, mid };
      return;
    }
    setView((v) => ({ ...v, x: v.x + e.clientX - prev.x, y: v.y + e.clientY - prev.y }));
  };
  const moved = useRef(false);
  const onBackgroundUp = (e: ReactPointerEvent<SVGRectElement>) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) gesture.current = null;
  };

  // Přetažení uzlu.
  const dragStart = useRef<{ id: string; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const onNodeDown = useCallback(
    (e: ReactPointerEvent<SVGGElement>, id: string) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      const p = positions.get(id);
      if (!p) return;
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      dragStart.current = { id, sx: e.clientX, sy: e.clientY, ox: p.x, oy: p.y };
      moved.current = false;
    },
    [positions],
  );
  const onNodeMove = useCallback(
    (e: ReactPointerEvent<SVGGElement>) => {
      const d = dragStart.current;
      if (!d || !editable) return;
      const dx = (e.clientX - d.sx) / viewRef.current.k;
      const dy = (e.clientY - d.sy) / viewRef.current.k;
      if (!moved.current && Math.hypot(dx, dy) * viewRef.current.k < 4) return;
      moved.current = true;
      setDrag({ id: d.id, x: d.ox + dx, y: d.oy + dy });
    },
    [editable],
  );
  const onNodeUp = useCallback(
    (e: ReactPointerEvent<SVGGElement>) => {
      const d = dragStart.current;
      dragStart.current = null;
      if (!d) return;
      if (moved.current) {
        const dx = (e.clientX - d.sx) / viewRef.current.k;
        const dy = (e.clientY - d.sy) / viewRef.current.k;
        onMove(d.id, d.ox + dx, d.oy + dy);
        // Pozice z DB dorazí s dalším vykreslením – do té doby drží přetaženou.
        setTimeout(() => setDrag(null), 120);
      } else onSelect(d.id);
    },
    [onMove, onSelect],
  );

  // Propojení: tažení z úchytu na jiný uzel.
  const onHandleDown = useCallback(
    (e: ReactPointerEvent<SVGCircleElement>, id: string) => {
      e.stopPropagation();
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
      setLink({ from: id, ...toWorld(e.clientX, e.clientY) });
    },
    [toWorld],
  );
  const onHandleMove = useCallback(
    (e: ReactPointerEvent<SVGCircleElement>) => {
      setLink((l) => (l ? { ...l, ...toWorld(e.clientX, e.clientY) } : l));
    },
    [toWorld],
  );
  const onHandleUp = useCallback(
    (e: ReactPointerEvent<SVGCircleElement>) => {
      const from = link?.from;
      setLink(null);
      if (!from) return;
      const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-node-id]')?.getAttribute('data-node-id');
      if (target && target !== from) onConnect?.(from, target);
    },
    [link, onConnect],
  );

  const pos = (id: string) => (drag?.id === id ? drag : positions.get(id));
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const k = view.k;
  const showLabels = k > 0.45;

  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-border bg-bg">
      <svg
        ref={svgRef}
        className="map-canvas block h-full w-full touch-none select-none"
        role="group"
        aria-label={props.ariaLabel}
        tabIndex={0}
        onKeyDown={(e) => {
          const step = 60;
          if (e.key === 'ArrowLeft') setView((v) => ({ ...v, x: v.x + step }));
          else if (e.key === 'ArrowRight') setView((v) => ({ ...v, x: v.x - step }));
          else if (e.key === 'ArrowUp') setView((v) => ({ ...v, y: v.y + step }));
          else if (e.key === 'ArrowDown') setView((v) => ({ ...v, y: v.y - step }));
          else if (e.key === '+' || e.key === '=') zoomAt(1.2, svgRef.current!.clientWidth / 2, svgRef.current!.clientHeight / 2);
          else if (e.key === '-') zoomAt(1 / 1.2, svgRef.current!.clientWidth / 2, svgRef.current!.clientHeight / 2);
          else if (e.key === 'Escape') onSelect(null);
          else return;
          e.preventDefault();
        }}
      >
        <defs>
          {(['prerequisite', 'leadsTo', 'example'] as const).map((t) => (
            <marker key={t} id={`map-arrow-${t}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={EDGE_COLORS[t]} />
            </marker>
          ))}
        </defs>
        <rect
          className="map-bg"
          width="100%"
          height="100%"
          fill="transparent"
          onPointerDown={onBackgroundDown}
          onPointerMove={onBackgroundMove}
          onPointerUp={onBackgroundUp}
          onPointerCancel={onBackgroundUp}
          onClick={() => {
            if (!moved.current) onSelect(null);
          }}
        />
        <g data-map-viewport transform={`translate(${view.x},${view.y}) scale(${k})`}>
          <g className="map-edges">
            {edges.map((edge) => {
              const a = nodeById.get(edge.from);
              const b = nodeById.get(edge.to);
              const pa = pos(edge.from);
              const pb = pos(edge.to);
              if (!a || !b || !pa || !pb) return null;
              const dim = props.focus !== null && !(props.focus.has(edge.from) && props.focus.has(edge.to));
              const strong = props.focusEdges?.has(edge.id) ?? false;
              const tone = props.edgeTones?.get(edge.id);
              return <EdgeView key={edge.id} edge={edge} a={a} b={b} pa={pa} pb={pb} dim={dim && !strong} strong={strong} showLabel={showLabels} tone={tone} />;
            })}
          </g>
          {link &&
            (() => {
              const p = pos(link.from);
              return p ? <line x1={p.x} y1={p.y} x2={link.x} y2={link.y} stroke="var(--accent)" strokeWidth={2} strokeDasharray="6 4" pointerEvents="none" /> : null;
            })()}
          <g className="map-nodes">
            {nodes.map((node) => {
              const p = pos(node.id);
              if (!p) return null;
              return (
                <NodeView
                  key={node.id}
                  node={node}
                  x={p.x}
                  y={p.y}
                  color={node.topicId ? (props.colors.get(node.topicId) ?? props.subjectColor) : props.subjectColor}
                  selected={props.selectedId === node.id}
                  dim={props.focus !== null && !props.focus.has(node.id)}
                  exam={props.examIds.has(node.id)}
                  collapsed={props.collapsible.get(node.id)}
                  masked={props.maskedIds?.has(node.id) ?? false}
                  showHandle={editable && props.selectedId === node.id && !!onConnect}
                  onDown={onNodeDown}
                  onMove={onNodeMove}
                  onUp={onNodeUp}
                  onHover={props.onHover}
                  onSelect={props.onSelect}
                  onToggle={props.onToggleCollapse}
                  onHandleDown={onHandleDown}
                  onHandleMove={onHandleMove}
                  onHandleUp={onHandleUp}
                />
              );
            })}
          </g>
        </g>
      </svg>
      <div className="absolute right-3 bottom-3 flex flex-col gap-1 print:hidden">
        {[
          { label: 'Přiblížit', icon: Plus, run: () => zoomAt(1.25, (svgRef.current?.clientWidth ?? 0) / 2, (svgRef.current?.clientHeight ?? 0) / 2) },
          { label: 'Oddálit', icon: Minus, run: () => zoomAt(1 / 1.25, (svgRef.current?.clientWidth ?? 0) / 2, (svgRef.current?.clientHeight ?? 0) / 2) },
          { label: 'Celá mapa', icon: Maximize, run: fit },
        ].map(({ label, icon: Icon, run }) => (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            onClick={run}
            className="grid size-10 place-items-center rounded-xl border border-border bg-surface text-muted shadow-sm hover:bg-surface-2 hover:text-text"
          >
            <Icon size={18} aria-hidden="true" />
          </button>
        ))}
      </div>
    </div>
  );
});

const EdgeView = memo(function EdgeView({
  edge,
  a,
  b,
  pa,
  pb,
  dim,
  strong,
  showLabel,
  tone,
}: {
  edge: GraphEdge;
  a: GraphNode;
  b: GraphNode;
  pa: { x: number; y: number };
  pb: { x: number; y: number };
  dim: boolean;
  strong: boolean;
  showLabel: boolean;
  tone?: EdgeTone;
}) {
  const sa = nodeSize(a);
  const sb = nodeSize(b);
  // „Obsahuje“ rovně (kostra stromu), ostatní obloukem, ať neprocházejí uzly mezi konci.
  const curved = edge.type !== 'contains';
  const c = curved ? curveControl(pa, pb) : null;
  const p1 = borderPoint(pa.x, pa.y, sa.w, sa.h, c?.x ?? pb.x, c?.y ?? pb.y);
  const p2 = borderPoint(pb.x, pb.y, sb.w, sb.h, c?.x ?? pa.x, c?.y ?? pa.y, ARROW_TYPES.has(edge.type) ? 5 : 2);
  const mid = c ? curveMidpoint(p1, c, p2) : { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
  const color = tone ? TONE_COLORS[tone] : EDGE_COLORS[edge.type];
  const label = edge.label;
  return (
    <g className="transition-opacity" opacity={dim ? 0.12 : 1} data-edge-type={edge.type}>
      <path
        d={c ? `M${p1.x},${p1.y} Q${c.x},${c.y} ${p2.x},${p2.y}` : `M${p1.x},${p1.y} L${p2.x},${p2.y}`}
        fill="none"
        stroke={color}
        strokeWidth={strong ? 4 : edge.type === 'contains' ? 1.5 : 2}
        strokeDasharray={tone === 'missing' ? '2 5' : tone === 'extra' ? '6 4' : edgeDash(edge.type)}
        markerEnd={ARROW_TYPES.has(edge.type) ? `url(#map-arrow-${edge.type})` : undefined}
      />
      {label && showLabel && (
        <text x={mid.x} y={mid.y - 4} textAnchor="middle" className="map-edge-label" fill={color}>
          {fitText(label, 140, 6.5)}
        </text>
      )}
    </g>
  );
});

interface NodeViewProps {
  node: GraphNode;
  x: number;
  y: number;
  color: PaletteKey;
  selected: boolean;
  dim: boolean;
  exam: boolean;
  collapsed: boolean | undefined;
  masked: boolean;
  showHandle: boolean;
  onDown: (e: ReactPointerEvent<SVGGElement>, id: string) => void;
  onMove: (e: ReactPointerEvent<SVGGElement>) => void;
  onUp: (e: ReactPointerEvent<SVGGElement>) => void;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  onToggle: (id: string) => void;
  onHandleDown: (e: ReactPointerEvent<SVGCircleElement>, id: string) => void;
  onHandleMove: (e: ReactPointerEvent<SVGCircleElement>) => void;
  onHandleUp: (e: ReactPointerEvent<SVGCircleElement>) => void;
}

const KIND_LABELS: Record<GraphNode['kind'], string> = {
  subject: 'Předmět',
  topic: 'Okruh',
  lesson: 'Lekce',
  term: 'Pojem',
  note: 'Poznámka',
  heading: 'Sekce skript',
  custom: 'Uzel',
};

const NodeView = memo(function NodeView(p: NodeViewProps) {
  const { node, x, y } = p;
  const { w, h } = nodeSize(node);
  const rx = node.kind === 'term' ? h / 2 : node.kind === 'heading' || node.kind === 'note' ? 5 : 12;
  const title = p.masked ? '？' : node.title;
  return (
    <g
      className={`map-node subject-color map-kind-${node.kind}${p.selected ? ' is-selected' : ''}${node.origin !== 'auto' ? ` map-origin-${node.origin}` : ''}`}
      style={subjectColorStyle(p.color)}
      transform={`translate(${x},${y})`}
      opacity={p.dim ? 0.22 : 1}
      data-node-id={node.id}
      role="button"
      tabIndex={0}
      aria-label={`${KIND_LABELS[node.kind]}: ${p.masked ? 'skrytý název' : node.title}${p.exam ? ', na zkoušku' : ''}`}
      aria-pressed={p.selected}
      onPointerDown={(e) => p.onDown(e, node.id)}
      onPointerMove={p.onMove}
      onPointerUp={p.onUp}
      onPointerEnter={() => p.onHover(node.id)}
      onPointerLeave={() => p.onHover(null)}
      onFocus={() => p.onHover(node.id)}
      onBlur={() => p.onHover(null)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          e.stopPropagation();
          p.onSelect(node.id);
        }
      }}
    >
      <title>{p.masked ? 'Skrytý název' : node.description ? `${node.title} – ${node.description}` : node.title}</title>
      <rect className="map-node-box" x={-w / 2} y={-h / 2} width={w} height={h} rx={rx} />
      <text className="map-node-text" textAnchor="middle" dominantBaseline="central" y={0}>
        {fitText(title, w - 20, node.kind === 'subject' ? 9 : node.kind === 'topic' ? 8 : 7.4)}
      </text>
      {p.exam && (
        <g transform={`translate(${w / 2 - 4},${-h / 2 + 4})`} aria-hidden="true">
          <circle r={8} className="map-exam" />
          <text textAnchor="middle" dominantBaseline="central" className="map-exam-text">
            !
          </text>
        </g>
      )}
      {p.collapsed !== undefined && (
        <g
          transform={`translate(0,${h / 2 + 9})`}
          className="map-toggle cursor-pointer"
          data-export-skip
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            p.onToggle(node.id);
          }}
        >
          <title>{p.collapsed ? 'Rozbalit větev' : 'Sbalit větev'}</title>
          <circle r={8} />
          <text textAnchor="middle" dominantBaseline="central">
            {p.collapsed ? '+' : '−'}
          </text>
        </g>
      )}
      {p.showHandle && (
        <circle
          className="map-handle cursor-crosshair"
          data-export-skip
          cx={w / 2 + 2}
          cy={0}
          r={8}
          onPointerDown={(e) => p.onHandleDown(e, node.id)}
          onPointerMove={p.onHandleMove}
          onPointerUp={p.onHandleUp}
        >
          <title>Táhni na jiný uzel a propoj je</title>
        </circle>
      )}
    </g>
  );
});
