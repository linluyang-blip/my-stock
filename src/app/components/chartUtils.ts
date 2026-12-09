export const fmt = (n: number, d = 2) =>
  n.toLocaleString("zh-TW", { minimumFractionDigits: d, maximumFractionDigits: d });

/** 取「好看」的刻度 */
export function niceTicks(min: number, max: number, count = 5): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? raw;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + 1e-9; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

/** x 軸：每月第一個交易日的索引，太密就跳著標（最多約 6 個） */
export function monthTicks(dates: string[]): number[] {
  const starts = dates
    .map((d, i) => ({ i, m: d.slice(0, 7) }))
    .filter((d, idx, arr) => idx === 0 || d.m !== arr[idx - 1].m)
    .slice(1)
    .map((d) => d.i);
  const every = Math.ceil(starts.length / 6) || 1;
  return starts.filter((_, k) => k % every === 0);
}

/** 依正負決定台股慣例的漲跌顏色 class */
export const signColor = (n: number) =>
  n > 0 ? "text-[var(--up)]" : n < 0 ? "text-[var(--down)]" : "text-[var(--text-secondary)]";

/** 漲跌標籤（淡底色膠囊）的 class，樣式定義在 globals.css */
export const signChip = (n: number) => (n > 0 ? "chip-up" : n < 0 ? "chip-down" : "chip-flat");

export const signArrow =(n: number) => (n > 0 ? "▲" : n < 0 ? "▼" : "－");
