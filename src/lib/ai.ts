// 前後端共用的 AI 分析型別與設定

export type Sentiment = "bullish" | "bearish" | "neutral";

export type AiAnalysis = {
  sentiment: Sentiment;
  /** 信心程度 0–100 */
  confidence: number;
  /** 一句話結論 */
  summary: string;
  /** 利多因素 */
  bullish: string[];
  /** 利空因素 */
  bearish: string[];
  /** 需要注意的風險或觀察重點 */
  watch: string[];
};

export type AiResult = AiAnalysis & { code: string; name: string; model: string; at: string };

export const SENTIMENT_LABEL: Record<Sentiment, string> = {
  bullish: "偏多",
  bearish: "偏空",
  neutral: "中性",
};

/** 可選的 Gemini 模型；第一個是預設（generateContent 有支援） */
export const GEMINI_MODELS = [
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash（預設）" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash（最新）" },
  { id: "gemini-3.5-flash-lite", label: "Gemini 3.5 Flash-Lite（最省）" },
] as const;

export const DEFAULT_MODEL = GEMINI_MODELS[0].id;
