"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_WATCH, type Bar, type WatchItem } from "@/lib/watchlist";
import { useRealtime } from "./hooks/useRealtime";
import WatchCard from "./components/WatchCard";
import RealtimeQuote from "./components/RealtimeQuote";
import PriceHistory from "./components/PriceHistory";
import ChipsPanel from "./components/ChipsPanel";
import NewsPanel from "./components/NewsPanel";
import AddStockForm from "./components/AddStockForm";
import Alert from "./components/Alert";
import SettingsDialog from "./components/SettingsDialog";
import AiAnalysisDialog, { type AiState } from "./components/AiAnalysisDialog";
import { getAiSettings, useAiSettings } from "./hooks/useAiSettings";
import type { AiResult } from "@/lib/ai";

const SESSION_BADGE = {
  open: { text: "盤中即時", sub: "每 5 秒更新", live: true },
  pre: { text: "盤前", sub: "09:00 開始更新", live: false },
  closed: { text: "已收盤", sub: "停止更新", live: false },
} as const;

export default function Dashboard() {
  // 追蹤清單存在 MongoDB，經由 /api/watchlist 讀寫
  const [list, setList] = useState<WatchItem[] | null>(null);
  const [listErr, setListErr] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const codes = list?.map((s) => s.code) ?? [];
  const { data: rt, error: rtErr } = useRealtime(codes);
  const [history, setHistory] = useState<Record<string, Bar[]>>({});
  const [histErr, setHistErr] = useState<Record<string, string>>({});
  const requested = useRef(new Set<string>());

  // AI 分析：每檔股票的分析狀態、目前打開哪一檔的結果、設定視窗
  const ai = useAiSettings();
  const [aiStates, setAiStates] = useState<Record<string, AiState>>({});
  const [aiOpen, setAiOpen] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsReason, setSettingsReason] = useState<string | null>(null);
  const pendingAi = useRef<string | null>(null);

  useEffect(() => {
    fetch("/api/watchlist")
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setList(j.items);
      })
      .catch((e) => setListErr(e.message));
  }, []);

  // 每檔歷史日線打一次我們的 FinMind API（後端快取 10 分鐘）；新加入的股票才會再抓
  const codesKey = codes.join(",");
  useEffect(() => {
    for (const code of codesKey ? codesKey.split(",") : []) {
      if (requested.current.has(code)) continue;
      requested.current.add(code);
      fetch(`/api/finmind/${code}`)
        .then(async (r) => {
          const j = await r.json();
          if (!r.ok) throw new Error(j.error);
          setHistory((h) => ({ ...h, [code]: j.data }));
        })
        .catch((e) => setHistErr((h) => ({ ...h, [code]: e.message })));
    }
  }, [codesKey]);

  async function addStock(code: string) {
    const r = await fetch("/api/watchlist", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    const j = await r.json();
    if (!r.ok) throw new Error(j.error);
    setList(j.items);
    setSelected(j.item.code); // 加入後直接切到這檔
  }

  async function removeStock(code: string) {
    setRemoving(code);
    try {
      const r = await fetch(`/api/watchlist/${code}`, { method: "DELETE" });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setList(j.items);
      setListErr(null);
    } catch (e) {
      setListErr((e as Error).message);
    } finally {
      setRemoving(null);
    }
  }

  async function runAnalysis(code: string) {
    const { apiKey, model } = getAiSettings();
    if (!apiKey) {
      // 還沒設定 Key：先開設定，存好後自動接著分析這檔
      pendingAi.current = code;
      setSettingsReason("使用 AI 分析前，請先輸入你自己的 Gemini API Key。");
      setSettingsOpen(true);
      return;
    }
    setAiOpen(code);
    setAiStates((m) => ({ ...m, [code]: { ...m[code], loading: true, error: undefined } }));
    try {
      const r = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-gemini-key": apiKey },
        body: JSON.stringify({ code, model }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? `分析失敗（${r.status}）`);
      setAiStates((m) => ({ ...m, [code]: { loading: false, result: j as AiResult } }));
    } catch (e) {
      setAiStates((m) => ({ ...m, [code]: { ...m[code], loading: false, error: (e as Error).message } }));
    }
  }

  // 卡片下方的按鈕：分析過（或正在分析）就打開結果，否則開始分析
  function onAiClick(code: string) {
    const st = aiStates[code];
    if (st && (st.loading || st.result || st.error)) setAiOpen(code);
    else runAnalysis(code);
  }

  function closeSettings() {
    setSettingsOpen(false);
    setSettingsReason(null);
    const code = pendingAi.current;
    pendingAi.current = null;
    if (code && getAiSettings().apiKey) runAnalysis(code);
  }

  // 選中的股票被移除了（或還沒選）就顯示清單第一檔
  const current = list?.find((s) => s.code === selected) ?? list?.[0] ?? null;
  const quotes = new Map(rt?.quotes.map((q) => [q.code, q]));
  const selQuote = current ? quotes.get(current.code) : undefined;
  const selName = current ? (selQuote?.name ?? current.name) : "";
  const badge = rt ? SESSION_BADGE[rt.session] : null;
  const lastTime = rt?.quotes[0] ? `${rt.quotes[0].date} ${rt.quotes[0].time}` : null;

  return (
    <>
      {/* 頂部列：捲動時固定在上方，半透明毛玻璃 */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-[var(--header-bg)] backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-3">
            <div className="flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[var(--series-1)] to-[color-mix(in_srgb,var(--series-1)_55%,#000)] shadow-[0_4px_12px_-2px_var(--series-1-soft)]">
              <svg viewBox="0 0 20 20" className="size-5 text-white" aria-hidden="true">
                <path d="M3 14l4-4 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M13 6h4v4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <div className="leading-tight">
              <h1 className="text-[15px] font-semibold tracking-tight text-[var(--text-primary)]">台股監控</h1>
              <p className="eyebrow !text-[10px]">Taiwan Stock Monitor</p>
            </div>
          </div>
          <div className="flex items-center gap-3 text-sm">
            <button
              onClick={() => setSettingsOpen(true)}
              aria-label="AI 分析設定"
              title="AI 分析設定"
              className="relative flex size-9 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface-1)] text-[var(--text-secondary)] transition-colors hover:border-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
            >
              <svg viewBox="0 0 20 20" className="size-[18px]" aria-hidden="true">
                <circle cx="10" cy="10" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path
                  d="M10 2.5v2M10 15.5v2M2.5 10h2M15.5 10h2M4.7 4.7l1.4 1.4M13.9 13.9l1.4 1.4M4.7 15.3l1.4-1.4M13.9 6.1l1.4-1.4"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
              </svg>
              {/* 有設定 Key 時右上角亮一個小點 */}
              {ai.hasKey && <span className="absolute right-0.5 top-0.5 size-2 rounded-full border-2 border-[var(--surface-1)] bg-[var(--series-1)]" />}
            </button>
            {lastTime && <span className="hidden tabular-nums text-[var(--text-tertiary)] sm:inline">更新於 {lastTime}</span>}
            {badge && (
              <span
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs ${
                  badge.live
                    ? "border-[color-mix(in_srgb,var(--up)_30%,transparent)] bg-[color-mix(in_srgb,var(--up)_8%,transparent)] text-[var(--up)]"
                    : "border-[var(--line)] bg-[var(--surface-1)] text-[var(--text-secondary)]"
                }`}
              >
                <span className="relative flex size-2">
                  {badge.live && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--up)] opacity-60" />}
                  <span className={`relative size-2 rounded-full ${badge.live ? "bg-[var(--up)]" : "bg-[var(--text-tertiary)]"}`} />
                </span>
                <span className="font-medium">{badge.text}</span>
                <span className="hidden opacity-70 sm:inline">{badge.sub}</span>
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-8 px-4 pb-16 pt-8 sm:px-8">
        {rtErr && <Alert>即時報價：{rtErr}</Alert>}

        {/* 追蹤清單 */}
        <section className="space-y-4" aria-labelledby="watch-title">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Watchlist</p>
              <h2 id="watch-title" className="mt-1 flex items-baseline gap-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                我的追蹤清單
                {list && (
                  <span className="text-sm font-normal tabular-nums text-[var(--text-tertiary)]">
                    {list.length} / {MAX_WATCH}
                  </span>
                )}
              </h2>
            </div>
            <AddStockForm onAdd={addStock} disabled={!list || list.length >= MAX_WATCH} />
          </div>
          {listErr && <Alert>{listErr}</Alert>}
          {!list ? (
            !listErr && (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="skeleton h-[168px] !rounded-[20px]" />
                ))}
              </div>
            )
          ) : list.length === 0 ? (
            <div className="rounded-[20px] border border-dashed border-[var(--line)] bg-[var(--surface-1)]/50 px-6 py-14 text-center">
              <p className="font-medium text-[var(--text-primary)]">追蹤清單是空的</p>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">在右上方輸入股票代號，加入第一檔吧</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
              {list.map((s, i) => (
                <div key={s.code} className="rise" style={{ animationDelay: `${Math.min(i, 10) * 40}ms` }}>
                  <WatchCard
                    code={s.code}
                    name={s.name}
                    quote={quotes.get(s.code)}
                    closes={(history[s.code] ?? []).slice(-22).map((b) => b.close)}
                    lastDate={history[s.code]?.at(-1)?.date}
                    selected={current?.code === s.code}
                    onSelect={() => setSelected(s.code)}
                    onRemove={() => removeStock(s.code)}
                    removing={removing === s.code}
                    ai={aiStates[s.code]}
                    onAi={() => onAiClick(s.code)}
                  />
                </div>
              ))}
            </div>
          )}
        </section>

        {current && (
          <>
            {/* 選定個股：走勢 + 即時明細 */}
            <section className="grid gap-6 lg:grid-cols-3" aria-label={`${selName} 價格`}>
              <div className="card lg:col-span-2">
                <PriceHistory key={current.code} name={selName} bars={history[current.code]} error={histErr[current.code]} />
              </div>
              <div className="card">
                {selQuote ? (
                  <RealtimeQuote q={selQuote} />
                ) : rtErr ? (
                  <Alert>{rtErr}</Alert>
                ) : (
                  <div className="space-y-4">
                    <div className="skeleton h-6 w-32" />
                    <div className="skeleton h-12 w-48" />
                    <div className="skeleton h-56" />
                  </div>
                )}
              </div>
            </section>

            {/* 籌碼面 + 相關新聞 */}
            <section className="grid gap-6 lg:grid-cols-3">
              <div className="card lg:col-span-2">
                <p className="eyebrow">Chips · 3 months</p>
                <h2 className="mb-6 mt-1 text-xl font-semibold tracking-tight text-[var(--text-primary)]">{selName}・籌碼面</h2>
                <ChipsPanel key={current.code} code={current.code} />
              </div>
              <div className="card">
                <NewsPanel key={current.code} code={current.code} name={selName} />
              </div>
            </section>
          </>
        )}

        <SettingsDialog open={settingsOpen} onClose={closeSettings} reason={settingsReason} />
        {aiOpen && (
          <AiAnalysisDialog
            open
            onClose={() => setAiOpen(null)}
            code={aiOpen}
            name={quotes.get(aiOpen)?.name ?? list?.find((s) => s.code === aiOpen)?.name ?? aiOpen}
            state={aiStates[aiOpen]}
            onRetry={() => runAnalysis(aiOpen)}
          />
        )}

        <footer className="pt-4 text-center text-xs text-[var(--text-tertiary)]">
          即時報價：證交所 MIS・歷史與籌碼：FinMind・新聞：Yahoo 股市　｜　資料僅供參考，不構成投資建議
        </footer>
      </main>
    </>
  );
}
