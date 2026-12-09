"use client";

import { useEffect, useState } from "react";
import type { RealtimeResponse } from "@/lib/watchlist";

const POLL_MS = 5000;
const RETRY_MS = 10_000;

/**
 * 一次輪巡多檔即時報價：
 * 盤中每 5 秒、盤前等到 09:00 才開始、盤後停止；分頁在背景時暫停
 */
export function useRealtime(codes: readonly string[]) {
  const [data, setData] = useState<RealtimeResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = codes.join(",");

  useEffect(() => {
    if (!key) return; // 清單是空的就不用查
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const schedule = (ms: number) => {
      clearTimeout(timer);
      if (!stopped) timer = setTimeout(load, ms);
    };

    async function load() {
      if (document.hidden) return;
      try {
        const r = await fetch(`/api/realtime?codes=${key}`);
        const j: RealtimeResponse & { error?: string } = await r.json();
        if (!r.ok) throw new Error(j.error);
        if (stopped) return;
        setData(j);
        setError(null);
        if (j.session === "open") schedule(POLL_MS);
        else if (j.session === "pre" && j.msUntilOpen !== null) schedule(j.msUntilOpen + 1000);
      } catch (e) {
        if (stopped) return;
        setError((e as Error).message);
        schedule(RETRY_MS);
      }
    }

    const onVisible = () => {
      if (!document.hidden) load();
      else clearTimeout(timer);
    };

    load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [key]);

  return { data, error };
}
