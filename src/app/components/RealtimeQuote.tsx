import type { Quote } from "@/lib/watchlist";
import { fmt, signArrow, signColor } from "./chartUtils";

/** 選定個股的即時報價明細：價格、開高低、漲跌停、最佳五檔 */
export default function RealtimeQuote({ q }: { q: Quote }) {
  const maxVol = Math.max(1, ...q.asks.map((a) => a.volume), ...q.bids.map((b) => b.volume));

  return (
    <div>
      <div className="flex items-baseline gap-2">
        <h2 className="text-lg font-medium text-[var(--text-primary)]">{q.name}</h2>
        <span className="text-sm text-[var(--text-secondary)]">{q.code}</span>
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-3">
        <span className={`text-4xl font-semibold tabular-nums ${signColor(q.change)}`}>{fmt(q.price)}</span>
        <span className={`font-medium tabular-nums ${signColor(q.change)}`}>
          {signArrow(q.change)} {fmt(Math.abs(q.change))} ({fmt(Math.abs(q.changePercent))}%)
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-4 gap-x-3 gap-y-3 text-sm">
        {(
          [
            ["開盤", q.open],
            ["最高", q.high],
            ["最低", q.low],
            ["昨收", q.prevClose],
            ["漲停", q.limitUp],
            ["跌停", q.limitDown],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-[var(--text-secondary)]">{k}</dt>
            <dd className={`mt-0.5 font-medium tabular-nums ${v === null ? "" : signColor(v - q.prevClose)}`}>
              {v === null ? "—" : fmt(v)}
            </dd>
          </div>
        ))}
        <div className="col-span-2">
          <dt className="text-xs text-[var(--text-secondary)]">成交量</dt>
          <dd className="mt-0.5 font-medium tabular-nums text-[var(--text-primary)]">
            {q.volume === null ? "—" : `${fmt(q.volume, 0)} 張`}
          </dd>
        </div>
      </dl>

      <h3 className="mb-2 mt-5 text-sm font-medium text-[var(--text-primary)]">最佳五檔</h3>
      <table className="w-full text-xs tabular-nums">
        <thead className="text-[var(--text-secondary)]">
          <tr>
            <th className="pb-1 text-left font-normal">委買量</th>
            <th className="pb-1 text-right font-normal">買價</th>
            <th className="pb-1 pl-3 text-left font-normal">賣價</th>
            <th className="pb-1 text-right font-normal">委賣量</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: 5 }, (_, i) => {
            const b = q.bids[i];
            const a = q.asks[i];
            return (
              <tr key={i}>
                <td className="relative py-1">
                  {b && <span className="absolute inset-y-0.5 right-0 rounded-l bg-[var(--up)]/12" style={{ width: `${(b.volume / maxVol) * 100}%` }} />}
                  <span className="relative text-[var(--text-primary)]">{b ? fmt(b.volume, 0) : ""}</span>
                </td>
                <td className={`py-1 text-right ${b ? signColor(b.price - q.prevClose) : ""}`}>{b ? fmt(b.price) : ""}</td>
                <td className={`py-1 pl-3 ${a ? signColor(a.price - q.prevClose) : ""}`}>{a ? fmt(a.price) : ""}</td>
                <td className="relative py-1 text-right">
                  {a && <span className="absolute inset-y-0.5 left-0 rounded-r bg-[var(--down)]/12" style={{ width: `${(a.volume / maxVol) * 100}%` }} />}
                  <span className="relative text-[var(--text-primary)]">{a ? fmt(a.volume, 0) : ""}</span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-[var(--text-secondary)]">資料時間 {q.date} {q.time}</p>
    </div>
  );
}
