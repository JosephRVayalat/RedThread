import { useState } from "react";
import { formatDate } from "../../lib/format";

// Single-series weekly bar chart: one hue, rounded data ends sitting on
// the baseline, a hover/focus tooltip per bar, and a hidden table for
// screen readers.
export default function WeeklyBars({ data, label = "Donations" }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.count));
  const total = data.reduce((n, d) => n + d.count, 0);
  const H = 140;

  return (
    <div className="flex flex-col gap-2">
      <div className="relative" style={{ height: H + 24 }}>
        {/* recessive grid: baseline + max line */}
        <div className="absolute inset-x-0 border-t border-dashed border-zinc-200" style={{ top: 0 }} />
        <span className="absolute -top-2 right-0 bg-white pl-1 text-[11px] tabular-nums text-zinc-400">{max}</span>
        <div className="absolute inset-x-0 border-t border-zinc-300" style={{ top: H }} />

        <div className="absolute inset-x-0 top-0 flex items-end gap-[2px]" style={{ height: H }} aria-hidden="true">
          {data.map((d, i) => (
            <div
              key={d.start.toISOString()}
              className="group relative flex h-full flex-1 cursor-default items-end justify-center"
              onMouseEnter={() => setHover(i)}
              onMouseLeave={() => setHover(null)}
            >
              <div
                className={`w-full max-w-[28px] rounded-t transition-colors ${hover === i ? "bg-blue-700" : "bg-blue-600"}`}
                style={{ height: d.count ? Math.max(4, (d.count / max) * H) : 0 }}
              />
              {hover === i && (
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 whitespace-nowrap rounded-md border border-zinc-200 bg-white px-2 py-1 text-xs shadow-md">
                  <span className="font-semibold tabular-nums text-zinc-900">{d.count}</span>
                  <span className="text-zinc-500"> · week of {formatDate(d.start, { year: undefined })}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="absolute inset-x-0 flex justify-between text-[11px] text-zinc-400" style={{ top: H + 6 }} aria-hidden="true">
          <span>{formatDate(data[0].start, { year: undefined })}</span>
          <span>This week</span>
        </div>
      </div>

      <table className="sr-only">
        <caption>
          {label} per week, {total} in total
        </caption>
        <thead>
          <tr>
            <th>Week starting</th>
            <th>{label}</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.start.toISOString()}>
              <td>{formatDate(d.start)}</td>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
