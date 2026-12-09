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

const SESSION_BADGE = {
  open: { text: "盤中即時・每 5 秒更新", live: true },
  pre: { text: "盤前・09:00 開始自動更新", live: false },
  closed: { text: "已收盤・停止更新", live: false },
} as const;

const card = "rounded-2xl border border-[var(--grid)] bg-[var(--surface-1)] p-5";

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

  // 選中的股票被移除了（或還沒選）就顯示清單第一檔
  const current = list?.find((s) => s.code === selected) ?? list?.[0] ?? null;
  const quotes = new Map(rt?.quotes.map((q) => [q.code, q]));
  const selQuote = current ? quotes.get(current.code) : undefined;
  const selName = current ? (selQuote?.name ?? current.name) : "";
  const badge = rt ? SESSION_BADGE[rt.session] : null;
  const lastTime = rt?.quotes[0] ? `${rt.quotes[0].date} ${rt.quotes[0].time}` : null;

  return (
    <main className="mx-auto w-full max-w-[1400px] flex-1 space-y-5 px-4 py-6 sm:px-6">
      {/* 頂部列 */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--text-primary)]">台股監控儀表板</h1>
          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">即時報價：證交所 MIS・歷史與籌碼：FinMind・新聞：Yahoo 股市</p>
        </div>
        <div className="flex items-center gap-3 text-sm">
          {rtErr && <span className="text-[var(--down)]">⚠ {rtErr}</span>}
          {lastTime && <span className="tabular-nums text-[var(--text-secondary)]">更新於 {lastTime}</span>}
          {badge && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${
                badge.live ? "bg-[var(--up)]/10 text-[var(--up)]" : "bg-[var(--grid)] text-[var(--text-secondary)]"
              }`}
            >
              <span className={`size-1.5 rounded-full ${badge.live ? "animate-pulse bg-[var(--up)]" : "bg-[var(--text-secondary)]"}`} />
              {badge.text}
            </span>
          )}
        </div>
      </header>

      {/* 追蹤清單 */}
      <section className="space-y-3" aria-label="追蹤清單">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2 className="pt-1 text-lg font-medium text-[var(--text-primary)]">
            我的追蹤清單
            {list && (
              <span className="ml-2 text-sm font-normal tabular-nums text-[var(--text-secondary)]">
                {list.length} / {MAX_WATCH}
              </span>
            )}
          </h2>
          <AddStockForm onAdd={addStock} disabled={!list || list.length >= MAX_WATCH} />
        </div>
        {listErr && <p className="text-sm text-[var(--down)]">⚠ {listErr}</p>}
        {!list ? (
          !listErr && (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="h-40 animate-pulse rounded-2xl bg-[var(--grid)]" />
              ))}
            </div>
          )
        ) : list.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[var(--grid)] p-8 text-center text-sm text-[var(--text-secondary)]">
            追蹤清單是空的，在右上方輸入股票代號加入第一檔吧
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
            {list.map((s) => (
              <WatchCard
                key={s.code}
                code={s.code}
                name={s.name}
                quote={quotes.get(s.code)}
                closes={(history[s.code] ?? []).slice(-22).map((b) => b.close)}
                lastDate={history[s.code]?.at(-1)?.date}
                selected={current?.code === s.code}
                onSelect={() => setSelected(s.code)}
                onRemove={() => removeStock(s.code)}
                removing={removing === s.code}
              />
            ))}
          </div>
        )}
      </section>

      {current && (
        <>
          {/* 選定個股：走勢 + 即時明細 */}
          <section className="grid gap-5 lg:grid-cols-3">
            <div className={`${card} lg:col-span-2`}>
              <PriceHistory key={current.code} name={selName} bars={history[current.code]} error={histErr[current.code]} />
            </div>
            <div className={card}>
              {selQuote ? (
                <RealtimeQuote q={selQuote} />
              ) : rtErr ? (
                <p className="text-sm text-[var(--down)]">⚠ {rtErr}</p>
              ) : (
                <div className="h-72 animate-pulse rounded-lg bg-[var(--grid)]" />
              )}
            </div>
          </section>

          {/* 籌碼面 + 相關新聞 */}
          <section className="grid gap-5 lg:grid-cols-3">
            <div className={`${card} lg:col-span-2`}>
              <h2 className="mb-4 text-lg font-medium text-[var(--text-primary)]">{selName}・籌碼面（近 3 個月）</h2>
              <ChipsPanel key={current.code} code={current.code} />
            </div>
            <div className={card}>
              <NewsPanel key={current.code} code={current.code} name={selName} />
            </div>
          </section>
        </>
      )}
    </main>
  );
}
