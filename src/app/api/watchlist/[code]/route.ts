import { connectDB } from "@/lib/db";
import { WatchItem } from "@/models/WatchItem";

// DELETE /api/watchlist/2330 → 從追蹤清單移除
export async function DELETE(_req: Request, ctx: RouteContext<"/api/watchlist/[code]">) {
  const { code } = await ctx.params;
  if (!/^\w{4,6}$/.test(code)) {
    return Response.json({ error: "股票代號格式錯誤" }, { status: 400 });
  }
  try {
    await connectDB();
    const r = await WatchItem.deleteOne({ code });
    if (r.deletedCount === 0) {
      return Response.json({ error: `${code} 不在追蹤清單裡` }, { status: 404 });
    }
    const docs = await WatchItem.find().sort({ sortOrder: 1 }).lean();
    return Response.json({ items: docs.map((d) => ({ code: d.code, name: d.name })) });
  } catch (err) {
    return Response.json({ error: `移除失敗：${(err as Error).message}` }, { status: 500 });
  }
}
