/** 迷你走勢線：無座標軸，顏色依區間漲跌（紅漲綠跌），虛線為昨收參考線 */
export default function Sparkline({ values, refValue, height = 40 }: { values: number[]; refValue?: number; height?: number }) {
  const W = 160;
  const H = height;
  if (values.length < 2) return <div style={{ height }} />;
  const all = refValue !== undefined ? [...values, refValue] : values;
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const span = hi - lo || 1;
  const x = (i: number) => 2 + (i / (values.length - 1)) * (W - 4);
  const y = (v: number) => 3 + (1 - (v - lo) / span) * (H - 6);
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const up = values[values.length - 1] >= values[0];
  const color = up ? "var(--up)" : "var(--down)";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" preserveAspectRatio="none" aria-hidden>
      {refValue !== undefined && (
        <line x1={0} x2={W} y1={y(refValue)} y2={y(refValue)} stroke="var(--text-secondary)" strokeWidth={1} strokeDasharray="2 3" opacity={0.6} />
      )}
      <path d={d} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={2.5} fill={color} />
    </svg>
  );
}
