"use client";

import { SENTIMENT_LABEL, type AiResult, type Sentiment } from "@/lib/ai";
import Alert from "./Alert";
import Modal from "./Modal";

export type AiState = { loading: boolean; result?: AiResult; error?: string };

// 台股慣例：偏多用紅、偏空用綠
export const SENTIMENT_STYLE: Record<Sentiment, { chip: string; bar: string; arrow: string }> = {
  bullish: { chip: "chip-up", bar: "bg-[var(--up)]", arrow: "▲" },
  bearish: { chip: "chip-down", bar: "bg-[var(--down)]", arrow: "▼" },
  neutral: { chip: "chip-flat", bar: "bg-[var(--text-tertiary)]", arrow: "－" },
};

type Props = {
  open: boolean;
  onClose: () => void;
  name: string;
  code: string;
  state?: AiState;
  onRetry: () => void;
};

export default function AiAnalysisDialog({ open, onClose, name, code, state, onRetry }: Props) {
  const r = state?.result;
  return (
    <Modal open={open} onClose={onClose} eyebrow="AI Analysis" title={`${name}・AI 多空分析`} width="max-w-2xl">
      {state?.loading ? (
        <div className="space-y-4" aria-busy="true">
          <p className="flex items-center gap-2 text-sm text-[var(--text-secondary)]">
            <span className="size-4 animate-spin rounded-full border-2 border-[var(--line)] border-t-[var(--series-1)]" aria-hidden="true" />
            正在整理 {name} 的報價、籌碼與新聞，交給 Gemini 分析…
          </p>
          <div className="skeleton h-20" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="skeleton h-40" />
            <div className="skeleton h-40" />
          </div>
        </div>
      ) : state?.error ? (
        <div className="space-y-4">
          <Alert>{state.error}</Alert>
          <RetryButton onClick={onRetry} />
        </div>
      ) : r ? (
        <div className="space-y-5">
          {/* 結論 */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)] p-4">
            <div className="flex flex-wrap items-center gap-3">
              <span className={`text-base ${SENTIMENT_STYLE[r.sentiment].chip} !px-3 !py-1`}>
                {SENTIMENT_STYLE[r.sentiment].arrow} {SENTIMENT_LABEL[r.sentiment]}
              </span>
              <div className="flex min-w-40 flex-1 items-center gap-2">
                <span className="text-xs text-[var(--text-tertiary)]">信心</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--line)]">
                  <div className={`h-full rounded-full ${SENTIMENT_STYLE[r.sentiment].bar}`} style={{ width: `${r.confidence}%` }} />
                </div>
                <span className="text-sm font-semibold tabular-nums">{r.confidence}%</span>
              </div>
            </div>
            {r.summary && <p className="mt-3 leading-relaxed">{r.summary}</p>}
          </div>

          {/* 利多／利空原因 */}
          <div className="grid gap-3 sm:grid-cols-2">
            <ReasonList title="利多因素" arrow="▲" tone="up" items={r.bullish} />
            <ReasonList title="利空因素" arrow="▼" tone="down" items={r.bearish} />
          </div>

          {r.watch.length > 0 && (
            <div>
              <h3 className="mb-2 text-sm font-semibold">觀察重點</h3>
              <ul className="space-y-1.5 text-sm text-[var(--text-secondary)]">
                {r.watch.map((w, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-[var(--series-1)]" aria-hidden="true" />
                    {w}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4 text-[11px] text-[var(--text-tertiary)]">
            <span>
              {r.model}・{new Date(r.at).toLocaleString("zh-TW", { hour12: false })}・{code}
              <br />
              AI 依報價、技術面、籌碼與新聞標題自動產生，可能有誤，不構成投資建議
            </span>
            <RetryButton onClick={onRetry} label="重新分析" />
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

function ReasonList({ title, arrow, tone, items }: { title: string; arrow: string; tone: "up" | "down"; items: string[] }) {
  const color = tone === "up" ? "var(--up)" : "var(--down)";
  return (
    <div
      className="rounded-2xl border p-4"
      style={{
        borderColor: `color-mix(in srgb, ${color} 25%, var(--line))`,
        background: `color-mix(in srgb, ${color} 5%, transparent)`,
      }}
    >
      <h3 className="mb-2.5 flex items-center gap-1.5 text-sm font-semibold" style={{ color }}>
        <span aria-hidden="true">{arrow}</span>
        {title}
        <span className="font-normal text-[var(--text-tertiary)]">{items.length}</span>
      </h3>
      {items.length === 0 ? (
        <p className="text-sm text-[var(--text-tertiary)]">資料中沒有明顯的{title.slice(0, 2)}</p>
      ) : (
        <ul className="space-y-2 text-sm leading-relaxed text-[var(--text-primary)]">
          {items.map((t, i) => (
            <li key={i} className="flex gap-2">
              <span className="mt-[0.55em] size-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
              {t}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RetryButton({ onClick, label = "再試一次" }: { onClick: () => void; label?: string }) {
  return (
    <button
      onClick={onClick}
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--series-1)] hover:text-[var(--series-1)]"
    >
      <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
        <path d="M13 8a5 5 0 1 1-1.5-3.6M13 3v3h-3" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </button>
  );
}
