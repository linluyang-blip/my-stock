import type { Quote } from "@/lib/watchlist";
import Sparkline from "./Sparkline";
import { fmt, signArrow, signColor } from "./chartUtils";

type Props = {
  code: string;
  name: string;
  quote?: Quote;
  /** 近一個月收盤價（畫迷你走勢） */
  closes: number[];
  /** 歷史資料最後一天，若跟即時報價同一天就不重複接上即時價 */
  lastDate?: string;
  selected: boolean;
  onSelect: () => void;
  onRemove: () => void;
  removing?: boolean;
};

export default function WatchCard({ code, name, quote, closes, lastDate, selected, onSelect, onRemove, removing }: Props) {
  // 迷你走勢：近一個月收盤 + 最新即時價
  const spark = quote && quote.date !== lastDate ? [...closes, quote.price] : closes;
  const label = quote?.name ?? name;
  return (
    <div className={`group relative ${removing ? "pointer-events-none opacity-40" : ""}`}>
      <button
        onClick={onSelect}
        aria-pressed={selected}
        className={`w-full rounded-2xl border bg-[var(--surface-1)] p-4 text-left transition-colors ${
          selected ? "border-[var(--series-1)] ring-1 ring-[var(--series-1)]" : "border-[var(--grid)] hover:border-[var(--text-secondary)]"
        }`}
      >
        <div className="flex items-baseline justify-between gap-2 pr-5">
          <span className="truncate font-medium text-[var(--text-primary)]">{label}</span>
          <span className="text-xs text-[var(--text-secondary)]">{code}</span>
        </div>
        {quote ? (
          <>
            <div className={`mt-2 text-2xl font-semibold tabular-nums ${signColor(quote.change)}`}>{fmt(quote.price)}</div>
            <div className={`text-sm tabular-nums ${signColor(quote.change)}`}>
              {signArrow(quote.change)} {fmt(Math.abs(quote.change))}（{fmt(Math.abs(quote.changePercent))}%）
            </div>
          </>
        ) : (
          <div className="mt-2 h-12 animate-pulse rounded bg-[var(--grid)]" />
        )}
        <div className="mt-3">
          <Sparkline values={spark} refValue={closes.length ? closes[0] : undefined} />
        </div>
        <div className="mt-1 flex justify-between text-[11px] text-[var(--text-secondary)]">
          <span>近1個月</span>
          <span className="tabular-nums">{quote?.volume != null ? `${fmt(quote.volume, 0)} 張` : ""}</span>
        </div>
      </button>
      {/* 移除鈕放在卡片按鈕外面（按鈕裡不能再包按鈕），滑過卡片或用鍵盤聚焦時出現；手機（沒有滑鼠）一直顯示 */}
      <button
        onClick={onRemove}
        aria-label={`從追蹤清單移除 ${label}`}
        title="移除"
        className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full text-[var(--text-secondary)] opacity-0 transition-opacity hover:bg-[var(--grid)] hover:text-[var(--text-primary)] focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
