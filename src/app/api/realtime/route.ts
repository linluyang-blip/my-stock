import type { NextRequest } from "next/server";
import type { Quote, RealtimeResponse } from "@/lib/watchlist";

// 證交所 MIS 盤中即時報價（不需 token），約每 5 秒更新一次
// 一次請求可帶多檔股票：ex_ch=tse_2330.tw|tse_2317.tw|...
const MIS_URL = "https://mis.twse.com.tw/stock/api/getStockInfo.jsp";
const CACHE_MS = 4000;
const MAX_CODES = 20;

// MIS 欄位是縮寫，對照：
// z 最近成交價  y 昨收  o 開盤  h 最高  l 最低  u 漲停  w 跌停
// v 累積成交量(張)  a/f 委賣五檔價/量  b/g 委買五檔價/量  d 日期  t 時間  n 名稱  c 代號
type MisRow = Record<string, string>;

const cache = new Map<string, { at: number; body: RealtimeResponse }>();

const toNum = (s?: string) => {
  const n = Number(s);
  return s && s !== "-" && Number.isFinite(n) ? n : null;
};

// "2135.0000_2140.0000_..._" → [2135, 2140, ...]
const levels = (s?: string) => (s ?? "").split("_").filter(Boolean).map(Number);

function taipeiNow() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Taipei",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, weekday: "short",
  }).formatToParts(new Date());
  const p = Object.fromEntries(parts.map((x) => [x.type, x.value]));
  const secOfDay = (Number(p.hour) % 24) * 3600 + Number(p.minute) * 60 + Number(p.second);
  return { date: `${p.year}${p.month}${p.day}`, secOfDay, weekday: p.weekday };
}

const OPEN_SEC = 9 * 3600; // 09:00
const CLOSE_SEC = 13 * 3600 + 31 * 60; // 13:31，多留 1 分鐘拿最後一筆收盤撮合

/**
 * 盤前 pre：平日 09:00 前，前端等到開盤再開始輪巡
 * 盤中 open：前端每 5 秒輪巡
 * 盤後 closed：前端停止輪巡（週末、假日也是）
 */
function marketSession(misDate: string | undefined) {
  const now = taipeiNow();
  const weekday = !["Sat", "Sun"].includes(now.weekday);
  if (weekday && now.secOfDay < OPEN_SEC) {
    return { session: "pre" as const, msUntilOpen: (OPEN_SEC - now.secOfDay) * 1000 };
  }
  // MIS 回傳的日期不是今天 → 今天沒開盤（假日、颱風假等）
  if (weekday && misDate === now.date && now.secOfDay < CLOSE_SEC) {
    return { session: "open" as const, msUntilOpen: 0 };
  }
  return { session: "closed" as const, msUntilOpen: null };
}

function toQuote(r: MisRow): Quote {
  const prevClose = toNum(r.y) ?? 0;
  const asks = levels(r.a);
  const bids = levels(r.b);
  // z 為 "-" 代表這 5 秒內沒有成交，改用最佳買價或昨收
  const price = toNum(r.z) ?? toNum(r.pz) ?? bids[0] ?? prevClose;
  const change = price - prevClose;
  return {
    code: r.c,
    name: r.n,
    date: `${r.d.slice(0, 4)}-${r.d.slice(4, 6)}-${r.d.slice(6)}`,
    time: r.t,
    price,
    prevClose,
    change,
    changePercent: prevClose ? (change / prevClose) * 100 : 0,
    open: toNum(r.o),
    high: toNum(r.h),
    low: toNum(r.l),
    limitUp: toNum(r.u),
    limitDown: toNum(r.w),
    volume: toNum(r.v), // 張
    asks: asks.map((p, i) => ({ price: p, volume: levels(r.f)[i] ?? 0 })),
    bids: bids.map((p, i) => ({ price: p, volume: levels(r.g)[i] ?? 0 })),
  };
}

// GET /api/realtime?codes=2330,2317,2454
export async function GET(req: NextRequest) {
  const codes = (req.nextUrl.searchParams.get("codes") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter((s) => /^\w{4,6}$/.test(s));
  if (codes.length === 0 || codes.length > MAX_CODES) {
    return Response.json({ error: `請帶 codes 參數（1–${MAX_CODES} 檔），例如 ?codes=2330,2317` }, { status: 400 });
  }

  const key = codes.join(",");
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return Response.json(hit.body);

  try {
    const exCh = codes.map((c) => `tse_${c}.tw`).join("|");
    const res = await fetch(`${MIS_URL}?ex_ch=${encodeURIComponent(exCh)}&json=1&delay=0&_=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`MIS 回應 ${res.status}`);
    const json = await res.json();
    const rows: MisRow[] = json.msgArray ?? [];
    const byCode = new Map(rows.map((r) => [r.c, r]));
    // 依請求順序回傳，查不到的代號略過
    const quotes = codes.flatMap((c) => (byCode.has(c) ? [toQuote(byCode.get(c)!)] : []));

    const body: RealtimeResponse = {
      source: "TWSE MIS",
      ...marketSession(rows[0]?.d),
      quotes,
    };
    cache.set(key, { at: Date.now(), body });
    return Response.json(body);
  } catch (err) {
    return Response.json({ error: `取得即時報價失敗：${(err as Error).message}` }, { status: 502 });
  }
}
