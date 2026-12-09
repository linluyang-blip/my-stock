import type { NextRequest } from "next/server";

// FinMind：個股歷史日線。token 可選，設定環境變數 FINMIND_TOKEN 可提高呼叫上限
const FINMIND_URL = "https://api.finmindtrade.com/api/v4/data";

type FinMindRow = {
  date: string;
  stock_id: string;
  Trading_Volume: number;
  Trading_money: number;
  open: number;
  max: number;
  min: number;
  close: number;
  spread: number;
  Trading_turnover: number;
};

// GET /api/finmind/2330?start=2025-12-01&end=2026-12-08
// 未帶 start 時預設抓近一年
export async function GET(req: NextRequest, ctx: RouteContext<"/api/finmind/[code]">) {
  const { code } = await ctx.params;
  const params = req.nextUrl.searchParams;

  const oneYearAgo = new Date();
  oneYearAgo.setFullYear(oneYearAgo.getFullYear() - 1);
  const start = params.get("start") ?? oneYearAgo.toISOString().slice(0, 10);
  const end = params.get("end");

  const url = new URL(FINMIND_URL);
  url.searchParams.set("dataset", "TaiwanStockPrice");
  url.searchParams.set("data_id", code);
  url.searchParams.set("start_date", start);
  if (end) url.searchParams.set("end_date", end);

  const headers: HeadersInit = {};
  if (process.env.FINMIND_TOKEN) {
    headers.Authorization = `Bearer ${process.env.FINMIND_TOKEN}`;
  }

  try {
    // 歷史資料一天只更新一次，快取 10 分鐘即可
    const res = await fetch(url, { headers, next: { revalidate: 600 } });
    const json = await res.json();
    if (!res.ok || json.status !== 200) {
      return Response.json(
        { error: `FinMind 回應錯誤：${json.msg ?? res.status}` },
        { status: 502 },
      );
    }
    const data = (json.data as FinMindRow[]).map((r) => ({
      date: r.date,
      open: r.open,
      high: r.max,
      low: r.min,
      close: r.close,
      change: r.spread,
      volume: r.Trading_Volume,
    }));
    return Response.json({ source: "FinMind", code, start, data });
  } catch (err) {
    return Response.json(
      { error: `取得 FinMind 資料失敗：${(err as Error).message}` },
      { status: 502 },
    );
  }
}
