"use client";

import { useId, useMemo, useRef, useState, type ReactNode } from "react";
import { niceTicks, monthTicks, fmt } from "./chartUtils";

export type Point = { date: string; value: number };

type Props = {
  points: Point[];
  height?: number;
  /** viewBox 寬度：小圖用較小的寬度，字才不會被縮得太小 */
  width?: number;
  yFormat?: (n: number) => string;
  /** 滑鼠移上去時 tooltip 的內容 */
  renderTooltip?: (i: number) => ReactNode;
  ariaLabel: string;
  area?: boolean;
};


const PAD = { top: 16, right: 64, bottom: 28, left: 12 };

export default function LineChart({ points, height = 320, width: W = 800, yFormat = (n) => fmt(n, 0), renderTooltip, ariaLabel, area = true }: Props) {
  const H = height;
  const gid = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const geo = useMemo(() => {
    const vals = points.map((d) => d.value);
    const lo = Math.min(...vals);
    const hi = Math.max(...vals);
    const padY = (hi - lo) * 0.08 || Math.abs(hi) * 0.01 || 1;
    const yMin = lo - padY;
    const yMax = hi + padY;
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const x = (i: number) => PAD.left + (points.length <= 1 ? innerW / 2 : (i / (points.length - 1)) * innerW);
    const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * innerH;
    const path = points.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.value).toFixed(1)}`).join("");
    const areaPath = `${path}L${x(points.length - 1).toFixed(1)},${H - PAD.bottom}L${x(0).toFixed(1)},${H - PAD.bottom}Z`;
    return { x, y, path, areaPath, yTicks: niceTicks(yMin, yMax, H < 250 ? 3 : 5), xTicks: monthTicks(points.map((p) => p.date)) };
  }, [points, H, W]);

  if (points.length === 0) return <p className="text-sm text-[var(--text-secondary)]">沒有資料</p>;

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const innerW = W - PAD.left - PAD.right;
    const i = Math.round(((px - PAD.left) / innerW) * (points.length - 1));
    setHover(Math.max(0, Math.min(points.length - 1, i)));
  }

  const last = points.length - 1;

  return (
    <div className="relative">
      <svg
        ref={svgRef}
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full touch-none select-none"
        role="img"
        aria-label={ariaLabel}
        onPointerMove={onMove}
        onPointerLeave={() => setHover(null)}
      >
        {geo.yTicks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={geo.y(t)} y2={geo.y(t)} stroke="var(--grid)" strokeWidth={1} />
            <text x={W - PAD.right + 10} y={geo.y(t)} dy="0.32em" fontSize={11} fill="var(--text-tertiary)">
              {yFormat(t)}
            </text>
          </g>
        ))}
        {geo.xTicks.map((i) => (
          <text key={i} x={geo.x(i)} y={H - 8} fontSize={11} textAnchor="middle" fill="var(--text-tertiary)">
            {points[i].date.slice(2, 7).replace("-", "/")}
          </text>
        ))}

        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--series-1)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--series-1)" stopOpacity={0} />
          </linearGradient>
        </defs>
        {area && <path d={geo.areaPath} fill={`url(#${gid})`} />}
        <path d={geo.path} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {/* 最新值：終點圓點 + 右側軸上的數值標籤 */}
        <line x1={geo.x(last)} x2={W - PAD.right + 4} y1={geo.y(points[last].value)} y2={geo.y(points[last].value)} stroke="var(--series-1)" strokeWidth={1} strokeDasharray="2 3" opacity={0.6} />
        <circle cx={geo.x(last)} cy={geo.y(points[last].value)} r={4.5} fill="var(--series-1)" stroke="var(--surface-1)" strokeWidth={2} />
        <g transform={`translate(${W - PAD.right + 4},${geo.y(points[last].value)})`}>
          <rect x={0} y={-10} width={PAD.right - 6} height={20} rx={6} fill="var(--series-1)" />
          <text x={(PAD.right - 6) / 2} dy="0.34em" fontSize={11} fontWeight={600} textAnchor="middle" fill="#fff">
            {yFormat(points[last].value)}
          </text>
        </g>

        {hover !== null && (
          <g pointerEvents="none">
            <line x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--text-tertiary)" strokeWidth={1} strokeDasharray="3 3" />
            <circle cx={geo.x(hover)} cy={geo.y(points[hover].value)} r={5} fill="var(--series-1)" stroke="var(--surface-1)" strokeWidth={2} />
          </g>
        )}
      </svg>

      {hover !== null && (
        <Tooltip leftPct={(geo.x(hover) / W) * 100} flip={hover > points.length / 2}>
          <div className="font-medium text-[var(--text-primary)]">{points[hover].date}</div>
          {renderTooltip ? renderTooltip(hover) : (
            <div className="mt-1 font-medium tabular-nums text-[var(--text-primary)]">{yFormat(points[hover].value)}</div>
          )}
        </Tooltip>
      )}
    </div>
  );
}

export function Tooltip({ leftPct, flip, children }: { leftPct: number; flip: boolean; children: ReactNode }) {
  return (
    <div
      className="pointer-events-none absolute top-2 z-10 whitespace-nowrap rounded-xl border border-[var(--line)] bg-[var(--surface-1)]/90 px-3.5 py-2.5 text-xs shadow-[var(--shadow-pop)] backdrop-blur-md"
      style={{ left: `${leftPct}%`, transform: flip ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
    >
      {children}
    </div>
  );
}
