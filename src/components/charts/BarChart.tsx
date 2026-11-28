import { useState } from 'react';
import { formatDay } from '../../lib/format';
import { plural, WORDS } from '../../lib/plural';

interface BarChartProps {
  data: { day: string; count: number }[];
  label: string;
}

const H = 120;
const BOTTOM = 18;
const LEFT = 26;

function niceMax(n: number): number {
  if (n <= 5) return 5;
  const pow = 10 ** Math.floor(Math.log10(n));
  return Math.ceil(n / pow) * pow;
}

/** Jednoduchý sloupcový graf počtu karet po dnech (SVG) s textovou alternativou. */
export function BarChart({ data, label }: BarChartProps) {
  const [selected, setSelected] = useState<number | null>(null);
  const max = niceMax(Math.max(...data.map((d) => d.count), 0));
  const barW = 10;
  const gap = 4;
  const width = LEFT + data.length * (barW + gap);
  const total = data.reduce((s, d) => s + d.count, 0);
  const chartH = H - BOTTOM;
  const sel = selected !== null ? data[selected] : null;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${H}`} className="w-full max-w-[44rem]" role="img" aria-label={`${label}: celkem ${plural(total, WORDS.card)}.`} onPointerLeave={() => setSelected(null)}>
        {[0, 0.5, 1].map((f) => {
          const y = chartH - f * chartH + 0.5;
          return (
            <g key={f}>
              <line x1={LEFT} x2={width} y1={y} y2={y} stroke="var(--border)" strokeWidth={1} />
              <text x={LEFT - 4} y={y + 3} textAnchor="end" fontSize={9} className="fill-muted">
                {Math.round(max * f)}
              </text>
            </g>
          );
        })}
        {data.map((d, i) => {
          const h = max ? (d.count / max) * chartH : 0;
          const x = LEFT + i * (barW + gap) + gap / 2;
          return (
            <g key={d.day} onPointerEnter={() => setSelected(i)} onClick={() => setSelected(i)}>
              <rect x={x - gap / 2} y={0} width={barW + gap} height={chartH} fill="transparent" />
              <rect
                x={x}
                y={chartH - h}
                width={barW}
                height={Math.max(h, d.count > 0 ? 2 : 0)}
                rx={2}
                fill={selected === i ? 'var(--text)' : 'var(--accent)'}
              >
                <title>{`${formatDay(d.day)}: ${plural(d.count, WORDS.card)}`}</title>
              </rect>
              {i % 7 === (data.length - 1) % 7 && (
                <text x={x + barW / 2} y={H - 4} textAnchor="middle" fontSize={9} className="fill-muted">
                  {formatDay(d.day).replace(/\s?\d{4}$/, '')}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p aria-live="polite" className="mt-1 min-h-5 text-sm text-muted">
        {sel ? `${formatDay(sel.day, true)}: ${plural(sel.count, WORDS.card)}` : `Celkem ${plural(total, WORDS.card)} za ${plural(data.length, WORDS.day)}.`}
      </p>
      <details className="mt-1 text-sm">
        <summary className="cursor-pointer font-medium text-accent">Zobrazit jako tabulku</summary>
        <table className="mt-2 w-full max-w-sm text-left">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-1 font-semibold">Den</th>
              <th scope="col" className="py-1 text-right font-semibold">Karet</th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.day} className="border-b border-border last:border-0">
                <td className="py-1">{formatDay(d.day, true)}</td>
                <td className="py-1 text-right tabular-nums">{d.count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
