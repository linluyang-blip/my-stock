"use client";

import type { Quote } from "@/lib/watchlist";
import { SENTIMENT_LABEL } from "@/lib/ai";
import { SENTIMENT_STYLE, type AiState } from "./AiAnalysisDialog";
import { useFlash } from "../hooks/useFlash";
import Sparkline from "./Sparkline";
import { fmt, signArrow, signChip, signColor } from "./chartUtils";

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
  /** AI 分析狀態；按鈕：還沒分析 → 開始分析，分析過 → 打開結果 */
  ai?: AiState;
  onAi: () => void;
};

export default function WatchCard({ code, name, quote, closes, lastDate, selected, onSelect, onRemove, removing, ai, onAi }: Props) {
  // 迷你走勢：近一個月收盤 + 最新即時價
  const spark = quote && quote.date !== lastDate ? [...closes, quote.price] : closes;
  const label = quote?.name ?? name;
  const { flashClass, flashKey } = useFlash(quote?.price);

  return (
    <div className={`group relative flex h-full flex-col gap-2 transition-opacity ${removing ? "pointer-events-none opacity-40" : ""}`}>
      <button
        onClick={onSelect}
        aria-pressed={selected}
        className={`relative w-full flex-1 overflow-hidden rounded-[20px] border bg-[var(--surface-1)] p-4 text-left shadow-[var(--shadow-card)] transition-all duration-200 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--series-1)] ${
          selected
            ? "border-[var(--series-1)] shadow-[0_0_0_3px_var(--series-1-soft),var(--shadow-card)]"
            : "border-[var(--line)] hover:border-[color-mix(in_srgb,var(--text-tertiary)_50%,var(--line))]"
        }`}
      >
        {/* 選取時頂端的主色細條 */}
        <span
          className={`absolute inset-x-0 top-0 h-[3px] bg-[var(--series-1)] transition-opacity ${selected ? "opacity-100" : "opacity-0"}`}
          aria-hidden="true"
        />
        <div className="flex items-center gap-2 pr-6">
          <span className="truncate font-semibold text-[var(--text-primary)]">{label}</span>
          <span className="shrink-0 rounded-md bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
            {code}
          </span>
        </div>
        {quote ? (
          <>
            <div
              key={flashKey}
              className={`-mx-1 mt-3 inline-block px-1 text-[26px] font-semibold leading-none tracking-tight tabular-nums ${signColor(quote.change)} ${flashClass}`}
            >
              {fmt(quote.price)}
            </div>
            <div className="mt-2">
              <span className={`text-xs tabular-nums ${signChip(quote.change)}`}>
                {signArrow(quote.change)} {fmt(Math.abs(quote.change))}
                <span className="opacity-80">（{fmt(Math.abs(quote.changePercent))}%）</span>
              </span>
            </div>
          </>
        ) : (
          <div className="mt-3 space-y-2">
            <div className="skeleton h-7 w-24" />
            <div className="skeleton h-5 w-28" />
          </div>
        )}
        <div className="mt-4">
          <Sparkline values={spark} refValue={closes.length ? closes[0] : undefined} />
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-[var(--text-tertiary)]">
          <span>近 1 個月</span>
          <span className="tabular-nums">{quote?.volume != null ? `${fmt(quote.volume, 0)} 張` : ""}</span>
        </div>
      </button>
      {/* AI 分析按鈕 */}
      <button
        onClick={onAi}
        disabled={ai?.loading}
        aria-label={`AI 分析 ${label}`}
        className="group/ai flex w-full items-center justify-between gap-2 rounded-full border border-[var(--line)] bg-[var(--surface-1)] py-1.5 pl-3 pr-1.5 text-xs shadow-[var(--shadow-card)] transition-all hover:border-[var(--series-1)] disabled:cursor-wait"
      >
        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)] transition-colors group-hover/ai:text-[var(--series-1)]">
          {ai?.loading ? (
            <span className="size-3.5 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--series-1)]" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 16 16" className="size-3.5 text-[var(--series-1)]" aria-hidden="true">
              <path d="M8 1.5l1.4 3.6L13 6.5 9.4 7.9 8 11.5 6.6 7.9 3 6.5l3.6-1.4L8 1.5zM12.5 10.5l.6 1.4 1.4.6-1.4.6-.6 1.4-.6-1.4-1.4-.6 1.4-.6.6-1.4z" fill="currentColor" />
            </svg>
          )}
          {ai?.loading ? "分析中…" : "AI 分析"}
        </span>
        {ai?.result && !ai.loading ? (
          <span className={`text-[11px] ${SENTIMENT_STYLE[ai.result.sentiment].chip}`}>
            {SENTIMENT_STYLE[ai.result.sentiment].arrow} {SENTIMENT_LABEL[ai.result.sentiment]} {ai.result.confidence}%
          </span>
        ) : ai?.error && !ai.loading ? (
          <span className="rounded-full px-2 py-0.5 text-[11px] text-[var(--warn)]">失敗，點此查看</span>
        ) : (
          <span className="rounded-full px-2 py-0.5 text-[11px] text-[var(--text-tertiary)]">{ai?.loading ? "" : "利多／利空"}</span>
        )}
      </button>
      {/* 移除鈕放在卡片按鈕外面（按鈕裡不能再包按鈕），滑過卡片或用鍵盤聚焦時出現；手機（沒有滑鼠）一直顯示 */}
      <button
        onClick={onRemove}
        aria-label={`從追蹤清單移除 ${label}`}
        title="移除"
        className="absolute right-2.5 top-3 flex size-7 items-center justify-center rounded-full text-[var(--text-tertiary)] opacity-0 transition-all hover:bg-[color-mix(in_srgb,var(--warn)_12%,transparent)] hover:text-[var(--warn)] focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100"
      >
        <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
          <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      </button>
    </div>
  );
}
