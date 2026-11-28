import { useState } from "react";
import { formatDay } from "../../lib/format";
import { monthlySummary, type HeatCell } from "../../lib/stats";
import { plural, WORDS } from "../../lib/plural";

const CELL = 12;
const GAP = 3;
const LEFT = 22;
const TOP = 16;
const DAY_LABELS = ["Po", "", "St", "", "Pá", "", ""];
const monthFormat = new Intl.DateTimeFormat("cs-CZ", { month: "short" });

const monthYearFormat = new Intl.DateTimeFormat("cs-CZ", {
  month: "long",
  year: "numeric",
});

function monthName(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return monthYearFormat.format(new Date(y, m - 1, 1));
}

function monthLabel(day: string): string {
  const [y, m] = day.split("-").map(Number);
  return monthFormat.format(new Date(y, m - 1, 1));
}

/** Heatmapa dní učení (jako na GitHubu). Najetí / klepnutí ukáže datum a počet; k dispozici i tabulka. */
export function Heatmap({ weeks }: { weeks: HeatCell[][] }) {
  const [selected, setSelected] = useState<HeatCell | null>(null);
  const width = LEFT + weeks.length * (CELL + GAP);
  const height = TOP + 7 * (CELL + GAP);
  const active = weeks.flat().filter((c) => c.count > 0 && !c.future);

  return (
    <div>
      <div className="relative overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[44rem]"
          role="img"
          aria-label={`Heatmapa učení za posledních ${weeks.length} týdnů: ${plural(active.length, WORDS.day)} s učením.`}
          onPointerLeave={() => setSelected(null)}
        >
          {weeks.map((week, w) => {
            const first = week[0].day;
            const showMonth =
              w === 0 || monthLabel(first) !== monthLabel(weeks[w - 1][0].day);
            return showMonth && w < weeks.length - 1 ? (
              <text
                key={`m${w}`}
                x={LEFT + w * (CELL + GAP)}
                y={10}
                className="fill-muted"
                fontSize={9}
              >
                {monthLabel(first)}
              </text>
            ) : null;
          })}
          {DAY_LABELS.map((label, d) =>
            label ? (
              <text
                key={label}
                x={0}
                y={TOP + d * (CELL + GAP) + CELL - 2}
                className="fill-muted"
                fontSize={9}
              >
                {label}
              </text>
            ) : null,
          )}
          {weeks.map((week, w) =>
            week.map((cell, d) =>
              cell.future ? null : (
                <rect
                  key={cell.day}
                  x={LEFT + w * (CELL + GAP)}
                  y={TOP + d * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx={2.5}
                  fill={`var(--heat-${cell.level})`}
                  stroke={selected?.day === cell.day ? "var(--text)" : "none"}
                  strokeWidth={1.5}
                  onPointerEnter={() => setSelected(cell)}
                  onClick={() => setSelected(cell)}
                >
                  <title>{`${formatDay(cell.day)}: ${plural(cell.count, WORDS.answer)}`}</title>
                </rect>
              ),
            ),
          )}
        </svg>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
        <p aria-live="polite" className="min-h-5 text-muted">
          {selected
            ? `${formatDay(selected.day)}: ${plural(selected.count, WORDS.answer)}`
            : "Najeď nebo klepni na den pro detail."}
        </p>
        <div
          className="flex items-center gap-1 text-xs text-muted"
          aria-hidden="true"
        >
          méně
          {[0, 1, 2, 3, 4].map((l) => (
            <span
              key={l}
              className="inline-block size-3 rounded-sm"
              style={{ background: `var(--heat-${l})` }}
            />
          ))}
          více
        </div>
      </div>
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-medium text-accent">
          Souhrn po měsících
        </summary>
        <table className="mt-2 w-full max-w-md text-left">
          <thead>
            <tr className="border-b border-border">
              <th scope="col" className="py-1 font-semibold">
                Měsíc
              </th>
              <th scope="col" className="py-1 text-right font-semibold">
                Dny s učením
              </th>
              <th scope="col" className="py-1 text-right font-semibold">
                Odpovědí
              </th>
            </tr>
          </thead>
          <tbody>
            {monthlySummary(weeks)
              .reverse()
              .map((m) => (
                <tr
                  key={m.month}
                  className="border-b border-border last:border-0"
                >
                  <td className="py-1">{monthName(m.month)}</td>
                  <td className="py-1 text-right tabular-nums">{m.days}</td>
                  <td className="py-1 text-right tabular-nums">{m.answers}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </div>
  );
}
