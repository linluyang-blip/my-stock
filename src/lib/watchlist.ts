// 追蹤清單存在 MongoDB；這是第一次使用（資料庫還沒有清單）時預設放入的股票
export const DEFAULT_WATCHLIST = [
  { code: "2330", name: "台積電" },
  { code: "2317", name: "鴻海" },
  { code: "2454", name: "聯發科" },
  { code: "2308", name: "台達電" },
  { code: "2881", name: "富邦金" },
] as const;

/** 追蹤清單上限（即時報價一次最多查 20 檔） */
export const MAX_WATCH = 20;

export type WatchItem = { code: string; name: string };

export type Level = { price: number; volume: number };

export type Quote = {
  code: string;
  name: string;
  date: string;
  time: string;
  price: number;
  prevClose: number;
  change: number;
  changePercent: number;
  open: number | null;
  high: number | null;
  low: number | null;
  limitUp: number | null;
  limitDown: number | null;
  volume: number | null;
  asks: Level[];
  bids: Level[];
};

export type Session = "pre" | "open" | "closed";

export type RealtimeResponse = {
  source: string;
  session: Session;
  msUntilOpen: number | null;
  quotes: Quote[];
};

export type Bar = {
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  change: number;
  volume: number;
};
