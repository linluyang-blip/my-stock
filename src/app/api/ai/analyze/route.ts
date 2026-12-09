import type { NextRequest } from "next/server";
import { DEFAULT_MODEL, GEMINI_MODELS, type AiAnalysis, type AiResult, type Sentiment } from "@/lib/ai";
import type { Bar, Quote, RealtimeResponse } from "@/lib/watchlist";

/**
 * POST /api/ai/analyze
 * Header：x-gemini-key: <使用者自己的 Gemini API Key>（BYOK，伺服器不儲存、不記錄）
 * Body：{ "code": "2330", "model"?: "gemini-3.6-flash" }
 *
 * 後端自己收集這檔股票目前的資訊（即時報價、近一年日線、籌碼、新聞標題），
 * 整理成精簡摘要交給 Gemini，回傳利多／利空判斷與原因。
 */

const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const ALLOWED_MODELS = new Set<string>(GEMINI_MODELS.map((m) => m.id));

type Inst = { date: string; foreign: number; trust: number; dealer: number; total: number };
type Chips = {
  institutional: Inst[];
  margin: { date: string; marginBalance: number; shortBalance: number }[];
  foreignHolding: { date: string; ratio: number }[];
};
type News = { title: string; pubDate: string };

// Gemini 依這個 JSON Schema 回傳結構化結果
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    sentiment: { type: "string", enum: ["bullish", "bearish", "neutral"], description: "整體判斷：bullish 利多、bearish 利空、neutral 中性" },
    confidence: { type: "integer", minimum: 0, maximum: 100, description: "對判斷的信心程度" },
    summary: { type: "string", description: "一到兩句話的結論，繁體中文" },
    bullish: { type: "array", items: { type: "string" }, description: "利多因素，每點一句並引用具體數據" },
    bearish: { type: "array", items: { type: "string" }, description: "利空因素，每點一句並引用具體數據" },
    watch: { type: "array", items: { type: "string" }, description: "接下來值得觀察的重點或風險" },
  },
  required: ["sentiment", "confidence", "summary", "bullish", "bearish", "watch"],
};

const SYSTEM_PROMPT = `你是台股分析助理。根據使用者提供的單一個股資料（即時報價、技術面統計、三大法人籌碼、融資融券、外資持股、近期新聞標題），判斷目前整體偏「利多」、「利空」或「中性」，並說明原因。
規則：
- 全部使用繁體中文（台灣用語），台股慣例紅漲綠跌。
- 只根據提供的資料推論，不要編造資料中沒有的數字或事件；新聞只有標題，不要過度延伸。
- 每個原因都要具體，盡量引用數據（例如「外資近 5 日賣超 1.6 萬張」「股價跌破 20 日均線」）。
- 利多、利空各列 2–5 點，資料不足就少列；觀察重點 1–3 點。
- 信心程度反映資料是否一致：多空訊號互相矛盾時降低信心。
- 這是資訊整理，不是投資建議，不要叫使用者買進或賣出。`;

async function getJson<T>(origin: string, path: string): Promise<T | null> {
  try {
    const r = await fetch(new URL(path, origin), { cache: "no-store" });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
const pct = (a: number, b: number) => ((a / b - 1) * 100).toFixed(2) + "%";
const round = (n: number, d = 2) => (Number.isFinite(n) ? Number(n.toFixed(d)) : null);

/** 把收集到的資料整理成給模型看的精簡文字（避免把整年原始資料全丟進去） */
function buildContext(code: string, quote: Quote | undefined, bars: Bar[], chips: Chips | null, news: News[]) {
  const lines: string[] = [`股票代號：${code}${quote ? `　名稱：${quote.name}` : ""}`];

  if (quote) {
    lines.push(
      "",
      "【即時報價】",
      `資料時間 ${quote.date} ${quote.time}；成交價 ${quote.price}，昨收 ${quote.prevClose}，漲跌 ${round(quote.change)}（${round(quote.changePercent)}%）`,
      `開 ${quote.open ?? "-"} 高 ${quote.high ?? "-"} 低 ${quote.low ?? "-"}；漲停 ${quote.limitUp ?? "-"} 跌停 ${quote.limitDown ?? "-"}；成交量 ${quote.volume ?? "-"} 張`,
    );
  }

  if (bars.length > 1) {
    const closes = bars.map((b) => b.close);
    const last = closes[closes.length - 1];
    const ago = (n: number) => closes[Math.max(0, closes.length - 1 - n)];
    const ma = (n: number) => round(avg(closes.slice(-n)));
    const vol = (n: number) => round(avg(bars.slice(-n).map((b) => b.volume / 1000)), 0);
    lines.push(
      "",
      `【技術面】（日線，最後一筆 ${bars[bars.length - 1].date}，收盤 ${last}）`,
      `報酬：5 日 ${pct(last, ago(5))}、20 日 ${pct(last, ago(20))}、60 日 ${pct(last, ago(60))}、約一年 ${pct(last, closes[0])}`,
      `均線：MA5 ${ma(5)}、MA20 ${ma(20)}、MA60 ${ma(60)}、MA120 ${ma(120)}`,
      `一年區間：最高 ${Math.max(...bars.map((b) => b.high))}、最低 ${Math.min(...bars.map((b) => b.low))}`,
      `均量：近 5 日 ${vol(5)} 張、近 20 日 ${vol(20)} 張`,
      `近 20 日收盤：${closes.slice(-20).join(", ")}`,
    );
  }

  if (chips) {
    const inst = chips.institutional;
    if (inst.length) {
      const sum = (k: keyof Omit<Inst, "date">, n: number) => inst.slice(-n).reduce((s, r) => s + r[k], 0);
      lines.push(
        "",
        "【三大法人買賣超】（單位：張，正為買超）",
        ...(["foreign", "trust", "dealer", "total"] as const).map(
          (k) => `${{ foreign: "外資", trust: "投信", dealer: "自營商", total: "合計" }[k]}：近 5 日 ${sum(k, 5)}、近 20 日 ${sum(k, 20)}`,
        ),
        `最近 10 日明細（日期 外資/投信/自營/合計）：`,
        ...inst.slice(-10).map((r) => `${r.date} ${r.foreign}/${r.trust}/${r.dealer}/${r.total}`),
      );
    }
    const m = chips.margin;
    if (m.length > 1) {
      lines.push(
        "",
        "【信用交易】（張）",
        `融資餘額 ${m[0].marginBalance} → ${m[m.length - 1].marginBalance}；融券餘額 ${m[0].shortBalance} → ${m[m.length - 1].shortBalance}（${m[0].date} 至 ${m[m.length - 1].date}）`,
      );
    }
    const h = chips.foreignHolding;
    if (h.length > 1) {
      lines.push(`外資持股比例 ${h[0].ratio}% → ${h[h.length - 1].ratio}%（${h[0].date} 至 ${h[h.length - 1].date}）`);
    }
  }

  if (news.length) {
    lines.push("", "【近期新聞標題】", ...news.slice(0, 12).map((n) => `- ${n.pubDate.slice(0, 10)} ${n.title}`));
  }
  return lines.join("\n");
}

function toStrings(x: unknown, max = 6): string[] {
  return Array.isArray(x) ? x.filter((s): s is string => typeof s === "string" && s.trim() !== "").slice(0, max) : [];
}

/** 驗證並整理模型輸出，避免格式不對時前端壞掉 */
function normalize(raw: unknown): AiAnalysis {
  const o = (raw ?? {}) as Record<string, unknown>;
  const s = o.sentiment;
  const sentiment: Sentiment = s === "bullish" || s === "bearish" || s === "neutral" ? s : "neutral";
  const c = Number(o.confidence);
  return {
    sentiment,
    confidence: Number.isFinite(c) ? Math.max(0, Math.min(100, Math.round(c))) : 50,
    summary: typeof o.summary === "string" ? o.summary : "",
    bullish: toStrings(o.bullish),
    bearish: toStrings(o.bearish),
    watch: toStrings(o.watch, 4),
  };
}

/** 把 Gemini 的錯誤轉成看得懂的中文 */
function geminiError(status: number, message: string) {
  if (/API key not valid|API_KEY_INVALID/i.test(message)) return { status: 401, error: "Gemini API Key 無效，請到設定重新輸入" };
  if (status === 403) return { status: 403, error: "這組 API Key 沒有權限使用 Gemini API" };
  if (status === 429) return { status: 429, error: "Gemini 用量已達上限，請稍後再試" };
  if (status === 404) return { status: 400, error: `找不到這個模型，請到設定換一個模型（${message}）` };
  return { status: 502, error: `Gemini 回應錯誤（${status}）：${message}` };
}

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get("x-gemini-key")?.trim();
  if (!apiKey) {
    return Response.json({ error: "請先在設定中輸入你的 Gemini API Key" }, { status: 401 });
  }
  const body = await req.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!/^\w{4,6}$/.test(code)) {
    return Response.json({ error: "股票代號格式錯誤" }, { status: 400 });
  }
  const model = typeof body?.model === "string" && ALLOWED_MODELS.has(body.model) ? body.model : DEFAULT_MODEL;

  // 1) 收集資料：直接呼叫我們自己的 API，任何一項失敗就略過那一項
  const origin = req.nextUrl.origin;
  const [rt, hist, chips, news] = await Promise.all([
    getJson<RealtimeResponse>(origin, `/api/realtime?codes=${code}`),
    getJson<{ data: Bar[] }>(origin, `/api/finmind/${code}`),
    getJson<Chips>(origin, `/api/finmind/${code}/chips`),
    getJson<{ items: News[] }>(origin, `/api/news/${code}`),
  ]);
  const quote = rt?.quotes.find((q) => q.code === code);
  const bars = hist?.data ?? [];
  if (!quote && bars.length === 0) {
    return Response.json({ error: `取不到 ${code} 的行情資料，無法分析` }, { status: 502 });
  }
  const context = buildContext(code, quote, bars, chips, news?.items ?? []);

  // 2) 呼叫 Gemini，要求依 JSON Schema 回傳
  let res: Response;
  try {
    res = await fetch(`${GEMINI_URL}/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: [{ role: "user", parts: [{ text: `請分析這檔股票目前偏利多還是利空：\n\n${context}` }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseJsonSchema: RESPONSE_SCHEMA,
        },
      }),
      signal: AbortSignal.timeout(60_000),
    });
  } catch (err) {
    return Response.json({ error: `連線 Gemini 失敗：${(err as Error).message}` }, { status: 502 });
  }

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const e = geminiError(res.status, json?.error?.message ?? res.statusText);
    return Response.json({ error: e.error }, { status: e.status });
  }

  // 回應的文字在 candidates[0].content.parts，略過思考過程（thought: true）的部分
  const cand = json?.candidates?.[0];
  const text: string = (cand?.content?.parts ?? [])
    .filter((p: { thought?: boolean; text?: string }) => !p.thought && typeof p.text === "string")
    .map((p: { text: string }) => p.text)
    .join("");
  if (!text) {
    const reason = cand?.finishReason ?? json?.promptFeedback?.blockReason ?? "未知原因";
    return Response.json({ error: `Gemini 沒有回傳內容（${reason}）` }, { status: 502 });
  }

  let parsed: unknown;
  try {
    // 保險起見去掉可能出現的 ```json 圍欄
    parsed = JSON.parse(text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, ""));
  } catch {
    return Response.json({ error: "Gemini 回傳的格式無法解析，請再試一次" }, { status: 502 });
  }

  const result: AiResult = {
    ...normalize(parsed),
    code,
    name: quote?.name ?? code,
    model,
    at: new Date().toISOString(),
  };
  return Response.json(result);
}
