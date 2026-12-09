"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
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
            <text x={W - PAD.right + 8} y={geo.y(t)} dy="0.32em" fontSize={11} fill="var(--text-secondary)">
              {yFormat(t)}
            </text>
          </g>
        ))}
        {geo.xTicks.map((i) => (
          <text key={i} x={geo.x(i)} y={H - 8} fontSize={11} textAnchor="middle" fill="var(--text-secondary)">
            {points[i].date.slice(2, 7).replace("-", "/")}
          </text>
        ))}

        {area && <path d={geo.areaPath} fill="var(--series-1)" opacity={0.08} />}
        <path d={geo.path} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        <circle cx={geo.x(last)} cy={geo.y(points[last].value)} r={4} fill="var(--series-1)" stroke="var(--surface-1)" strokeWidth={2} />

        {hover !== null && (
          <g pointerEvents="none">
            <line x1={geo.x(hover)} x2={geo.x(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--text-secondary)" strokeWidth={1} strokeDasharray="3 3" />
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
      className="pointer-events-none absolute top-2 z-10 whitespace-nowrap rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] px-3 py-2 text-xs shadow-md"
      style={{ left: `${leftPct}%`, transform: flip ? "translateX(calc(-100% - 12px))" : "translateX(12px)" }}
    >
      {children}
    </div>
  );
}
