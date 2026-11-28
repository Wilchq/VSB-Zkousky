import { useState } from "react";
import { formatDateTime } from "../../lib/format";
import { subjectColorStyle, type PaletteKey } from "../../lib/palette";
import type { ExamPoint } from "../../lib/stats";

interface Series {
  subjectId: string;
  name: string;
  color: PaletteKey;
  points: ExamPoint[];
}

const W = 640;
const H = 220;
const LEFT = 36;
const RIGHT = 12;
const TOP = 10;
const BOTTOM = 24;
const dateFormat = new Intl.DateTimeFormat("cs-CZ", {
  day: "numeric",
  month: "numeric",
});

/** Spojnicový graf úspěšnosti zkušebních testů v čase po předmětech. */
export function ExamLineChart({ series }: { series: Series[] }) {
  const [hover, setHover] = useState<{ s: Series; p: ExamPoint } | null>(null);
  const all = series.flatMap((s) => s.points);
  if (all.length === 0) return null;
  const minT = Math.min(...all.map((p) => p.finishedAt));
  const maxT = Math.max(...all.map((p) => p.finishedAt));
  const span = Math.max(maxT - minT, 1);
  const x = (t: number) =>
    all.length === 1 || maxT === minT
      ? LEFT + (W - LEFT - RIGHT) / 2
      : LEFT + ((t - minT) / span) * (W - LEFT - RIGHT);
  const y = (pct: number) => TOP + (1 - pct / 100) * (H - TOP - BOTTOM);
  const description = series
    .map(
      (s) =>
        `${s.name}: ${s.points.length} pokusů, poslední ${s.points[s.points.length - 1].percent} %`,
    )
    .join("; ");

  return (
    <div>
      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="w-full min-w-[26rem]"
          role="img"
          aria-label={`Úspěšnost zkušebních testů v čase. ${description}.`}
          onPointerLeave={() => setHover(null)}
        >
          {[0, 25, 50, 75, 100].map((v) => (
            <g key={v}>
              <line
                x1={LEFT}
                x2={W - RIGHT}
                y1={y(v) + 0.5}
                y2={y(v) + 0.5}
                stroke="var(--border)"
              />
              <text
                x={LEFT - 6}
                y={y(v) + 3}
                textAnchor="end"
                fontSize={10}
                className="fill-muted"
              >
                {v} %
              </text>
            </g>
          ))}
          <text x={LEFT} y={H - 6} fontSize={10} className="fill-muted">
            {dateFormat.format(new Date(minT))}
          </text>
          {maxT !== minT && (
            <text
              x={W - RIGHT}
              y={H - 6}
              fontSize={10}
              textAnchor="end"
              className="fill-muted"
            >
              {dateFormat.format(new Date(maxT))}
            </text>
          )}
          {series.map((s) => (
            <g
              key={s.subjectId}
              className="subject-color"
              style={subjectColorStyle(s.color)}
            >
              {s.points.length > 1 && (
                <polyline
                  fill="none"
                  stroke="var(--subject)"
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                  points={s.points
                    .map((p) => `${x(p.finishedAt)},${y(p.percent)}`)
                    .join(" ")}
                />
              )}
              {s.points.map((p) => (
                <circle
                  key={p.finishedAt}
                  cx={x(p.finishedAt)}
                  cy={y(p.percent)}
                  r={hover?.p === p ? 6 : 4.5}
                  fill="var(--subject)"
                  stroke="var(--surface)"
                  strokeWidth={2}
                  onPointerEnter={() => setHover({ s, p })}
                  onClick={() => setHover({ s, p })}
                >
                  <title>{`${s.name}: ${p.percent} % (${formatDateTime(p.finishedAt)})`}</title>
                </circle>
              ))}
            </g>
          ))}
        </svg>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p aria-live="polite" className="min-h-5 text-muted">
          {hover
            ? `${hover.s.name}: ${hover.p.percent} % · ${formatDateTime(hover.p.finishedAt)}`
            : "Najeď na bod pro detail."}
        </p>
        <ul className="flex flex-wrap gap-3 text-xs" aria-label="Legenda">
          {series.map((s) => (
            <li
              key={s.subjectId}
              className="subject-color flex items-center gap-1.5"
              style={subjectColorStyle(s.color)}
            >
              <span
                className="inline-block size-3 rounded-full bg-subject"
                aria-hidden="true"
              />
              {s.name}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
