import { useState } from "react";
import { formatDay } from "../../lib/format";
import { percent } from "../../lib/duration";
import { plural, WORDS } from "../../lib/plural";
import { niceTicks, type DayCorrectWrong } from "../../lib/stats";

const H = 200;
const TOP = 8;
const BOTTOM = 20;
const LEFT = 32;
const BAR = 22;
const GAP = 8;

function shortDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d}. ${m}.`;
}

/** Sloupcový graf odpovědí po dnech – správně / chybně (SVG) s bublinou a tabulkou jako alternativou. */
export function AnswersChart({ data }: { data: DayCorrectWrong[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const totals = data.map((d) => d.correct + d.wrong);
  const ticks = niceTicks(Math.max(...totals, 0));
  const top = ticks[ticks.length - 1];
  const width = LEFT + data.length * (BAR + GAP);
  const chartH = H - BOTTOM - TOP;
  const sum = totals.reduce((a, b) => a + b, 0);
  const sumCorrect = data.reduce((a, d) => a + d.correct, 0);
  const sel = selected !== null ? data[selected] : null;
  const y = (v: number) => TOP + chartH - (v / top) * chartH;

  return (
    <div>
      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${H}`}
          className="w-full min-w-[36rem]"
          role="img"
          aria-label={`Odpovědi za posledních ${data.length} dní: celkem ${sum}, z toho správně ${sumCorrect} (${percent(sumCorrect, sum)} %).`}
          onPointerLeave={() => setSelected(null)}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={LEFT}
                x2={width}
                y1={y(t) + 0.5}
                y2={y(t) + 0.5}
                stroke="var(--border)"
              />
              <text
                x={LEFT - 6}
                y={y(t) + 3}
                textAnchor="end"
                fontSize={10}
                className="fill-muted"
              >
                {t}
              </text>
            </g>
          ))}
          {data.map((d, i) => {
            const x = LEFT + i * (BAR + GAP) + GAP / 2;
            const hc = (d.correct / top) * chartH;
            const hw = (d.wrong / top) * chartH;
            const dim = selected !== null && selected !== i;
            return (
              <g
                key={d.day}
                onPointerEnter={() => setSelected(i)}
                onClick={() => setSelected(i)}
                opacity={dim ? 0.55 : 1}
              >
                <rect
                  x={x - GAP / 2}
                  y={0}
                  width={BAR + GAP}
                  height={TOP + chartH}
                  fill="transparent"
                />
                {d.correct > 0 && (
                  <rect
                    x={x}
                    y={TOP + chartH - hc}
                    width={BAR}
                    height={hc}
                    fill="var(--success)"
                    rx={2}
                  />
                )}
                {d.wrong > 0 && (
                  <rect
                    x={x}
                    y={TOP + chartH - hc - hw}
                    width={BAR}
                    height={hw}
                    fill="var(--danger)"
                    rx={2}
                  />
                )}
                <title>{`${formatDay(d.day)}: ${plural(d.correct + d.wrong, WORDS.answer)}, správně ${d.correct} (${percent(d.correct, d.correct + d.wrong)} %)`}</title>
                {i % 5 === (data.length - 1) % 5 && (
                  <text
                    x={x + BAR / 2}
                    y={H - 5}
                    textAnchor="middle"
                    fontSize={10}
                    className="fill-muted"
                  >
                    {shortDay(d.day)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p aria-live="polite" className="min-h-5 text-muted">
          {sel
            ? `${formatDay(sel.day)}: ${plural(sel.correct + sel.wrong, WORDS.answer)}, správně ${sel.correct}, chybně ${sel.wrong}${sel.correct + sel.wrong ? ` (${percent(sel.correct, sel.correct + sel.wrong)} %)` : ""}`
            : `Celkem ${plural(sum, WORDS.answer)}, úspěšnost ${percent(sumCorrect, sum)} %.`}
        </p>
        <p
          className="flex items-center gap-3 text-xs text-muted"
          aria-hidden="true"
        >
          <span className="flex items-center gap-1">
            <span className="inline-block size-3 rounded-sm bg-success" />{" "}
            správně
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block size-3 rounded-sm bg-danger" /> chybně
          </span>
        </p>
      </div>
      <details className="mt-1 text-sm">
        <summary className="cursor-pointer font-medium text-accent">
          Zobrazit jako tabulku
        </summary>
        <table className="mt-2 w-full max-w-md text-left">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-1 font-semibold">
                Den
              </th>
              <th scope="col" className="py-1 text-right font-semibold">
                Správně
              </th>
              <th scope="col" className="py-1 text-right font-semibold">
                Chybně
              </th>
            </tr>
          </thead>
          <tbody>
            {[...data].reverse().map((d) => (
              <tr key={d.day} className="border-b border-border last:border-0">
                <td className="py-1">{formatDay(d.day, true)}</td>
                <td className="py-1 text-right tabular-nums">{d.correct}</td>
                <td className="py-1 text-right tabular-nums">{d.wrong}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
