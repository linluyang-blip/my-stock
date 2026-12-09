"use client";

import type { Quote } from "@/lib/watchlist";
import { useFlash } from "../hooks/useFlash";
import { fmt, signArrow, signChip, signColor } from "./chartUtils";

/** 選定個股的即時報價明細：價格、開高低、漲跌停、最佳五檔 */
export default function RealtimeQuote({ q }: { q: Quote }) {
  const maxVol = Math.max(1, ...q.asks.map((a) => a.volume), ...q.bids.map((b) => b.volume));
  const { flashClass, flashKey } = useFlash(q.price);
  // 今日價格位置：在跌停～漲停之間的哪裡
  const range = q.limitUp !== null && q.limitDown !== null && q.limitUp > q.limitDown ? { lo: q.limitDown, hi: q.limitUp } : null;
  const pos = (v: number) => (range ? ((v - range.lo) / (range.hi - range.lo)) * 100 : 0);

  return (
    <div>
      <p className="eyebrow">Realtime</p>
      <div className="mt-1 flex items-center gap-2">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">{q.name}</h2>
        <span className="rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-xs text-[var(--text-secondary)]">{q.code}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span
          key={flashKey}
          className={`-mx-1.5 px-1.5 text-5xl font-semibold leading-none tracking-tight tabular-nums ${signColor(q.change)} ${flashClass}`}
        >
          {fmt(q.price)}
        </span>
        <span className={`text-sm tabular-nums ${signChip(q.change)}`}>
          {signArrow(q.change)} {fmt(Math.abs(q.change))}（{fmt(Math.abs(q.changePercent))}%）
        </span>
      </div>

      {/* 跌停～漲停區間條：標出今日最高最低與目前價 */}
      {range && (
        <div className="mt-6" aria-label={`今日區間：跌停 ${fmt(range.lo)}，漲停 ${fmt(range.hi)}`}>
          <div className="relative h-1.5 rounded-full bg-[var(--surface-2)] ring-1 ring-inset ring-[var(--line)]">
            {q.low !== null && q.high !== null && (
              <div
                className="absolute inset-y-0 rounded-full bg-[color-mix(in_srgb,var(--series-1)_35%,transparent)]"
                style={{ left: `${pos(q.low)}%`, width: `${Math.max(1, pos(q.high) - pos(q.low))}%` }}
              />
            )}
            <div className="absolute inset-y-[-3px] w-px bg-[var(--text-tertiary)]" style={{ left: `${pos(q.prevClose)}%` }} title="昨收" />
            <div
              className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[var(--surface-1)] bg-[var(--series-1)] shadow"
              style={{ left: `${pos(q.price)}%` }}
            />
          </div>
          <div className="mt-1.5 flex justify-between text-[11px] tabular-nums text-[var(--text-tertiary)]">
            <span>跌停 {fmt(range.lo)}</span>
            <span>漲停 {fmt(range.hi)}</span>
          </div>
        </div>
      )}

      <dl className="mt-5 grid grid-cols-3 gap-2 text-sm">
        {(
          [
            ["開盤", q.open],
            ["最高", q.high],
            ["最低", q.low],
            ["昨收", q.prevClose],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-xl bg-[var(--surface-2)] px-3 py-2">
            <dt className="text-[11px] text-[var(--text-tertiary)]">{k}</dt>
            <dd className={`mt-0.5 font-semibold tabular-nums ${v === null ? "text-[var(--text-tertiary)]" : signColor(v - q.prevClose)}`}>
              {v === null ? "—" : fmt(v)}
            </dd>
          </div>
        ))}
        <div className="col-span-2 rounded-xl bg-[var(--surface-2)] px-3 py-2">
          <dt className="text-[11px] text-[var(--text-tertiary)]">成交量</dt>
          <dd className="mt-0.5 font-semibold tabular-nums text-[var(--text-primary)]">
            {q.volume === null ? "—" : fmt(q.volume, 0)}
            <span className="ml-1 text-xs font-normal text-[var(--text-tertiary)]">張</span>
          </dd>
        </div>
      </dl>

      <div className="mb-2 mt-6 flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-[var(--text-primary)]">最佳五檔</h3>
        <span className="text-[11px] text-[var(--text-tertiary)]">單位：張</span>
      </div>
      <div className="overflow-hidden rounded-xl border border-[var(--line)]">
        <table className="w-full text-xs tabular-nums">
          <thead className="bg-[var(--surface-2)] text-[11px] text-[var(--text-tertiary)]">
            <tr>
              <th className="px-3 py-1.5 text-left font-normal">委買量</th>
              <th className="px-2 py-1.5 text-right font-normal">買價</th>
              <th className="px-2 py-1.5 text-left font-normal">賣價</th>
              <th className="px-3 py-1.5 text-right font-normal">委賣量</th>
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }, (_, i) => {
              const b = q.bids[i];
              const a = q.asks[i];
              return (
                <tr key={i} className="border-t border-[var(--line)]">
                  <td className="relative px-3 py-1.5">
                    {b && (
                      <span
                        className="absolute inset-y-1 right-0 rounded-l-md bg-[color-mix(in_srgb,var(--up)_14%,transparent)]"
                        style={{ width: `${(b.volume / maxVol) * 100}%` }}
                      />
                    )}
                    <span className="relative text-[var(--text-primary)]">{b ? fmt(b.volume, 0) : ""}</span>
                  </td>
                  <td className={`px-2 py-1.5 text-right font-medium ${b ? signColor(b.price - q.prevClose) : ""}`}>{b ? fmt(b.price) : ""}</td>
                  <td className={`border-l border-[var(--line)] px-2 py-1.5 font-medium ${a ? signColor(a.price - q.prevClose) : ""}`}>{a ? fmt(a.price) : ""}</td>
                  <td className="relative px-3 py-1.5 text-right">
                    {a && (
                      <span
                        className="absolute inset-y-1 left-0 rounded-r-md bg-[color-mix(in_srgb,var(--down)_14%,transparent)]"
                        style={{ width: `${(a.volume / maxVol) * 100}%` }}
                      />
                    )}
                    <span className="relative text-[var(--text-primary)]">{a ? fmt(a.volume, 0) : ""}</span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-[11px] text-[var(--text-tertiary)]">資料時間 {q.date} {q.time}</p>
    </div>
  );
}
