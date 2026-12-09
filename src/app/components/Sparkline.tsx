import { useId } from "react";

/** 迷你走勢線：無座標軸，顏色依區間漲跌（紅漲綠跌），虛線為區間起點參考線，線下淡淡漸層 */
export default function Sparkline({ values, refValue, height = 44 }: { values: number[]; refValue?: number; height?: number }) {
  const gid = useId();
  const W = 160;
  const H = height;
  if (values.length < 2) return <div className="skeleton" style={{ height }} />;
  const all = refValue !== undefined ? [...values, refValue] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const x = (i: number) => 2 + (i / (values.length - 1)) * (W - 6);
  const y = (v: number) => 4 + (1 - (v - lo) / span) * (H - 8);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const area = `${d}L${x(values.length - 1).toFixed(1)},${H}L${x(0).toFixed(1)},${H}Z`;
  const up = values[values.length - 1] >= values[0];
  const color = up ? "var(--up)" : "var(--down)";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full overflow-visible" preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.18} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      {refValue !== undefined && (
        <line x1={0} x2={W} y1={y(refValue)} y2={y(refValue)} stroke="var(--text-tertiary)" strokeWidth={1} strokeDasharray="2 3" opacity={0.5} vectorEffect="non-scaling-stroke" />
      )}
      <path d={area} fill={`url(#${gid})`} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
