"use client";

import { useMemo, useState } from "react";
import type { Bar } from "@/lib/watchlist";
import LineChart from "./LineChart";
import { fmt, signArrow, signColor } from "./chartUtils";

const RANGES = [
  { key: "1M", label: "1個月", months: 1 },
  { key: "3M", label: "3個月", months: 3 },
  { key: "6M", label: "6個月", months: 6 },
  { key: "1Y", label: "1年", months: 12 },
] as const;

export default function PriceHistory({ name, bars, error }: { name: string; bars?: Bar[]; error?: string }) {
  const [range, setRange] = useState<(typeof RANGES)[number]["key"]>("6M");
  const [showTable, setShowTable] = useState(false);

  const shown = useMemo(() => {
    if (!bars?.length) return [];
    const months = RANGES.find((r) => r.key === range)!.months;
    const from = new Date(bars[bars.length - 1].date);
    from.setMonth(from.getMonth() - months);
    const cut = from.toISOString().slice(0, 10);
    return bars.filter((d) => d.date >= cut);
  }, [bars, range]);

  const rangeChange = shown.length > 1 ? (shown[shown.length - 1].close / shown[0].close - 1) * 100 : null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-medium text-[var(--text-primary)]">{name}・收盤價走勢</h2>
          {rangeChange !== null && (
            <p className="text-sm text-[var(--text-secondary)]">
              區間漲跌{" "}
              <span className={`font-medium tabular-nums ${signColor(rangeChange)}`}>
                {signArrow(rangeChange)} {fmt(Math.abs(rangeChange))}%
              </span>
            </p>
          )}
        </div>
        <div className="flex gap-1 rounded-lg bg-[var(--grid)] p-1" role="tablist" aria-label="時間區間">
          {RANGES.map((r) => (
            <button
              key={r.key}
              role="tab"
              aria-selected={range === r.key}
              onClick={() => setRange(r.key)}
              className={`rounded-md px-3 py-1 text-sm transition-colors ${
                range === r.key
                  ? "bg-[var(--surface-1)] font-medium text-[var(--text-primary)] shadow-sm"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="text-sm text-[var(--down)]">⚠ {error}</p>
      ) : !bars ? (
        <div className="h-72 animate-pulse rounded-lg bg-[var(--grid)]" />
      ) : (
        <>
          <LineChart
            points={shown.map((d) => ({ date: d.date, value: d.close }))}
            ariaLabel={`${name}收盤價走勢，${shown[0]?.date} 至 ${shown[shown.length - 1]?.date}`}
            renderTooltip={(i) => {
              const h = shown[i];
              return (
                <div className="mt-1 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 tabular-nums text-[var(--text-secondary)]">
                  <span>收盤</span><span className="text-right font-medium text-[var(--text-primary)]">{fmt(h.close)}</span>
                  <span>開盤</span><span className="text-right">{fmt(h.open)}</span>
                  <span>最高</span><span className="text-right">{fmt(h.high)}</span>
                  <span>最低</span><span className="text-right">{fmt(h.low)}</span>
                  <span>成交量</span><span className="text-right">{fmt(h.volume / 1000, 0)} 張</span>
                </div>
              );
            }}
          />
          <button
            onClick={() => setShowTable((s) => !s)}
            className="mt-3 text-sm text-[var(--text-secondary)] underline-offset-2 hover:underline"
          >
            {showTable ? "隱藏" : "顯示"}資料表
          </button>
          {showTable && (
            <div className="mt-3 max-h-80 overflow-auto rounded-lg border border-[var(--grid)]">
              <table className="w-full text-sm tabular-nums">
                <thead className="sticky top-0 bg-[var(--surface-1)] text-[var(--text-secondary)]">
                  <tr>
                    {["日期", "開盤", "最高", "最低", "收盤", "漲跌", "成交量(張)"].map((h) => (
                      <th key={h} className="px-3 py-2 text-right font-normal first:text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-[var(--text-primary)]">
                  {[...shown].reverse().map((d) => (
                    <tr key={d.date} className="border-t border-[var(--grid)]">
                      <td className="px-3 py-1.5">{d.date}</td>
                      <td className="px-3 py-1.5 text-right">{fmt(d.open)}</td>
                      <td className="px-3 py-1.5 text-right">{fmt(d.high)}</td>
                      <td className="px-3 py-1.5 text-right">{fmt(d.low)}</td>
                      <td className="px-3 py-1.5 text-right font-medium">{fmt(d.close)}</td>
                      <td className={`px-3 py-1.5 text-right ${signColor(d.change)}`}>
                        {d.change > 0 ? "+" : ""}{fmt(d.change)}
                      </td>
                      <td className="px-3 py-1.5 text-right">{fmt(d.volume / 1000, 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
