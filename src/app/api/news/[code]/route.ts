import type { NextRequest } from "next/server";

// Yahoo 股市個股新聞 RSS（不需 token）：https://tw.stock.yahoo.com/rss?s=2330.TW
const RSS_URL = "https://tw.stock.yahoo.com/rss";
const MAX_ITEMS = 30;

type NewsItem = {
  title: string;
  link: string;
  pubDate: string; // ISO
  summary: string;
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decode(s: string): string {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&(\w+);/g, (m, name) => ENTITIES[name] ?? m);
}

// 取出 <tag>…</tag> 內容，支援 CDATA，並去掉 HTML 標籤
function tag(xml: string, name: string): string {
  const m = xml.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`));
  if (!m) return "";
  const raw = m[1].replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, "$1");
  return decode(raw.replace(/<[^>]+>/g, "")).trim();
}

function parseRss(xml: string): NewsItem[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
  return items
    .map((it) => {
      const date = new Date(tag(it, "pubDate"));
      return {
        title: tag(it, "title"),
        link: tag(it, "link"),
        pubDate: Number.isNaN(date.getTime()) ? "" : date.toISOString(),
        summary: tag(it, "description"),
      };
    })
    // 只接受 http(s) 連結，避免把奇怪的 scheme 放進 <a href>
    .filter((n) => n.title && /^https?:\/\//.test(n.link))
    .slice(0, MAX_ITEMS);
}

// GET /api/news/2330
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/news/[code]">) {
  const { code } = await ctx.params;
  if (!/^\w{4,6}$/.test(code)) {
    return Response.json({ error: "股票代號格式錯誤" }, { status: 400 });
  }
  try {
    const res = await fetch(`${RSS_URL}?s=${code}.TW`, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; my-stock/0.1)" },
      // RSS 的 ttl 是 5 分鐘，快取同樣時間
      next: { revalidate: 300 },
    });
    if (!res.ok) throw new Error(`Yahoo 回應 ${res.status}`);
    const items = parseRss(await res.text());
    return Response.json({ source: "Yahoo 股市 RSS", code, items });
  } catch (err) {
    return Response.json({ error: `取得新聞失敗：${(err as Error).message}` }, { status: 502 });
  }
}
