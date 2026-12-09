import { connectDB } from "@/lib/db";
import { DEFAULT_WATCHLIST, MAX_WATCH, type WatchItem as Item } from "@/lib/watchlist";
import { WatchItem } from "@/models/WatchItem";

const MIS_URL = "https://mis.twse.com.tw/stock/api/getStockInfo.jsp";

async function listItems(): Promise<Item[]> {
  const docs = await WatchItem.find().sort({ sortOrder: 1 }).lean();
  return docs.map((d) => ({ code: d.code, name: d.name }));
}

/**
 * 第一次使用時放入預設股票。用 meta 集合記一筆「已初始化」標記，
 * 這樣你把清單刪光之後不會又被塞回預設的五檔。
 */
async function seedOnce() {
  const db = (await connectDB()).connection.db!;
  const r = await db
    .collection<{ _id: string; at: Date }>("meta")
    .updateOne({ _id: "watchlistSeeded" }, { $setOnInsert: { at: new Date() } }, { upsert: true });
  if (r.upsertedCount && (await WatchItem.countDocuments()) === 0) {
    await WatchItem.insertMany(DEFAULT_WATCHLIST.map((s, i) => ({ ...s, sortOrder: i })));
  }
}

// 用證交所 MIS 確認代號存在並取得股票名稱（目前只支援上市股票）
async function lookupName(code: string): Promise<string | null> {
  const res = await fetch(`${MIS_URL}?ex_ch=tse_${code}.tw&json=1&delay=0&_=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`證交所回應 ${res.status}`);
  const json = await res.json();
  const row = (json.msgArray ?? []).find((r: Record<string, string>) => r.c === code);
  return row?.n || null;
}

// GET /api/watchlist → 目前的追蹤清單
export async function GET() {
  try {
    await connectDB();
    await seedOnce();
    return Response.json({ items: await listItems() });
  } catch (err) {
    return Response.json({ error: `讀取追蹤清單失敗：${(err as Error).message}` }, { status: 500 });
  }
}

// POST /api/watchlist  { "code": "2603" } → 加入追蹤清單
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!/^\w{4,6}$/.test(code)) {
    return Response.json({ error: "股票代號格式錯誤，請輸入 4–6 碼，例如 2603" }, { status: 400 });
  }
  try {
    await connectDB();
    if (await WatchItem.exists({ code })) {
      return Response.json({ error: `${code} 已經在追蹤清單裡了` }, { status: 409 });
    }
    if ((await WatchItem.countDocuments()) >= MAX_WATCH) {
      return Response.json({ error: `追蹤清單最多 ${MAX_WATCH} 檔，請先移除一些` }, { status: 400 });
    }
    const name = await lookupName(code);
    if (!name) {
      return Response.json({ error: `查不到上市股票 ${code}（目前只支援上市股票）` }, { status: 404 });
    }
    const last = await WatchItem.findOne().sort({ sortOrder: -1 }).lean();
    await WatchItem.create({ code, name, sortOrder: (last?.sortOrder ?? -1) + 1 });
    return Response.json({ item: { code, name }, items: await listItems() }, { status: 201 });
  } catch (err) {
    // 兩個請求同時加同一檔時，unique 索引會擋下來
    if ((err as { code?: number }).code === 11000) {
      return Response.json({ error: `${code} 已經在追蹤清單裡了` }, { status: 409 });
    }
    return Response.json({ error: `加入追蹤清單失敗：${(err as Error).message}` }, { status: 500 });
  }
}
