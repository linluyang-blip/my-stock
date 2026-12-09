import type { NextRequest } from "next/server";

// FinMind 籌碼面：三大法人買賣超、融資融券、外資持股
const FINMIND_URL = "https://api.finmindtrade.com/api/v4/data";

async function fetchDataset<T>(dataset: string, code: string, start: string): Promise<T[]> {
  const url = new URL(FINMIND_URL);
  url.searchParams.set("dataset", dataset);
  url.searchParams.set("data_id", code);
  url.searchParams.set("start_date", start);
  const headers: HeadersInit = {};
  if (process.env.FINMIND_TOKEN) headers.Authorization = `Bearer ${process.env.FINMIND_TOKEN}`;
  // 籌碼資料一天更新一次，快取 10 分鐘
  const res = await fetch(url, { headers, next: { revalidate: 600 } });
  const json = await res.json();
  if (!res.ok || json.status !== 200) throw new Error(`${dataset}：${json.msg ?? res.status}`);
  return json.data as T[];
}

type InstRow = { date: string; name: string; buy: number; sell: number };
type MarginRow = {
  date: string;
  MarginPurchaseTodayBalance: number;
  ShortSaleTodayBalance: number;
};
type HoldRow = { date: string; ForeignInvestmentSharesRatio: number };

// GET /api/finmind/2330/chips?start=YYYY-MM-DD（預設近 3 個月）
export async function GET(req: NextRequest, ctx: RouteContext<"/api/finmind/[code]/chips">) {
  const { code } = await ctx.params;
  const d = new Date();
  d.setMonth(d.getMonth() - 3);
  const start = req.nextUrl.searchParams.get("start") ?? d.toISOString().slice(0, 10);

  try {
    const [inst, margin, hold] = await Promise.all([
      fetchDataset<InstRow>("TaiwanStockInstitutionalInvestorsBuySell", code, start),
      fetchDataset<MarginRow>("TaiwanStockMarginPurchaseShortSale", code, start),
      fetchDataset<HoldRow>("TaiwanStockShareholding", code, start),
    ]);

    // 三大法人：依日期彙總，單位換算成「張」(1 張 = 1000 股)
    const byDate = new Map<string, { date: string; foreign: number; trust: number; dealer: number }>();
    for (const r of inst) {
      const row = byDate.get(r.date) ?? { date: r.date, foreign: 0, trust: 0, dealer: 0 };
      const net = (r.buy - r.sell) / 1000;
      if (r.name === "Foreign_Investor" || r.name === "Foreign_Dealer_Self") row.foreign += net;
      else if (r.name === "Investment_Trust") row.trust += net;
      else if (r.name === "Dealer_self" || r.name === "Dealer_Hedging") row.dealer += net;
      byDate.set(r.date, row);
    }
    const institutional = [...byDate.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((r) => ({
        date: r.date,
        foreign: Math.round(r.foreign),
        trust: Math.round(r.trust),
        dealer: Math.round(r.dealer),
        total: Math.round(r.foreign + r.trust + r.dealer),
      }));

    return Response.json({
      source: "FinMind",
      code,
      start,
      institutional, // 張
      margin: margin.map((r) => ({
        date: r.date,
        marginBalance: r.MarginPurchaseTodayBalance, // 融資餘額（張）
        shortBalance: r.ShortSaleTodayBalance, // 融券餘額（張）
      })),
      foreignHolding: hold.map((r) => ({ date: r.date, ratio: r.ForeignInvestmentSharesRatio })), // %
    });
  } catch (err) {
    return Response.json(
      { error: `取得籌碼資料失敗：${(err as Error).message}` },
      { status: 502 },
    );
  }
}
