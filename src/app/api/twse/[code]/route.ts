import type { NextRequest } from "next/server";

// 證交所 OpenAPI：全部上市股票「最新一個交易日」的日成交資訊（不需 token）
const TWSE_URL = "https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL";
const CACHE_MS = 5 * 60 * 1000;

type TwseRow = {
  Date: string; // 民國年，例如 1151207
  Code: string;
  Name: string;
  TradeVolume: string;
  TradeValue: string;
  OpeningPrice: string;
  HighestPrice: string;
  LowestPrice: string;
  ClosingPrice: string;
  Change: string;
  Transaction: string;
};

// 整包資料約數千筆，放在記憶體快取 5 分鐘，避免每次請求都打證交所
let cache: { at: number; rows: TwseRow[] } | null = null;

async function getAllRows(): Promise<TwseRow[]> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.rows;
  const res = await fetch(TWSE_URL, { cache: "no-store" });
  if (!res.ok) throw new Error(`TWSE 回應 ${res.status}`);
  const rows = (await res.json()) as TwseRow[];
  cache = { at: Date.now(), rows };
  return rows;
}

// 民國年 1151207 → 2026-12-07
function rocToIso(roc: string): string {
  const year = Number(roc.slice(0, roc.length - 4)) + 1911;
  return `${year}-${roc.slice(-4, -2)}-${roc.slice(-2)}`;
}

const num = (s: string) => Number(s.replace(/,/g, ""));

export async function GET(_req: NextRequest, ctx: RouteContext<"/api/twse/[code]">) {
  const { code } = await ctx.params;
  try {
    const row = (await getAllRows()).find((r) => r.Code === code);
    if (!row) {
      return Response.json({ error: `找不到股票代號 ${code}` }, { status: 404 });
    }
    const close = num(row.ClosingPrice);
    const change = num(row.Change);
    const prevClose = close - change;
    return Response.json({
      source: "TWSE OpenAPI",
      code: row.Code,
      name: row.Name,
      date: rocToIso(row.Date),
      open: num(row.OpeningPrice),
      high: num(row.HighestPrice),
      low: num(row.LowestPrice),
      close,
      change,
      changePercent: prevClose ? (change / prevClose) * 100 : 0,
      volume: num(row.TradeVolume),
      value: num(row.TradeValue),
      transactions: num(row.Transaction),
    });
  } catch (err) {
    return Response.json(
      { error: `取得證交所資料失敗：${(err as Error).message}` },
      { status: 502 },
    );
  }
}
