"use client";

import { useMemo, useRef, useState, type ReactNode } from "react";
import { niceTicks, monthTicks, fmt } from "./chartUtils";
import { Tooltip } from "./LineChart";

type Props = {
  dates: string[];
  values: number[];
  height?: number;
  renderTooltip?: (i: number) => ReactNode;
  ariaLabel: string;
};

const W = 800;
const PAD = { top: 12, right: 64, bottom: 28, left: 12 };

/** 正負直條圖：零軸以上紅（買超）、以下綠（賣超），位置本身就表達正負 */
export default function DivergingBars({ dates, values, height = 220, renderTooltip, ariaLabel }: Props) {
  const H = height;
  const svgRef = useRef<SVGSVGElement>(null);
  const [hover, setHover] = useState<number | null>(null);

  const geo = useMemo(() => {
    // 依實際正負範圍決定上下界，不強制對稱，避免空白浪費
    const yMax = Math.max(0, ...values) * 1.1 || 1;
    const yMin = Math.min(0, ...values) * 1.1 || -1;
    const innerW = W - PAD.left - PAD.right;
    const innerH = H - PAD.top - PAD.bottom;
    const slot = innerW / Math.max(1, values.length);
    const gap = 2; // 相鄰直條之間留 2px
    const barW = Math.max(1, slot - gap);
    const y = (v: number) => PAD.top + (1 - (v - yMin) / (yMax - yMin)) * innerH;
    const xLeft = (i: number) => PAD.left + i * slot + gap / 2;
    return { y, xLeft, slot, barW, zero: y(0), yTicks: niceTicks(yMin, yMax, 4), xTicks: monthTicks(dates) };
  }, [dates, values, H]);

  if (values.length === 0) return <p className="text-sm text-[var(--text-secondary)]">沒有資料</p>;

  // 只把遠離零軸的那一端做 4px 圓角，貼著零軸的一端保持平直
  function barPath(i: number) {
    const v = values[i];
    const x0 = geo.xLeft(i);
    const x1 = x0 + geo.barW;
    const yv = geo.y(v);
    const h = Math.abs(yv - geo.zero);
    const r = Math.min(4, geo.barW / 2, h);
    if (v >= 0) {
      return `M${x0},${geo.zero}V${yv + r}Q${x0},${yv} ${x0 + r},${yv}H${x1 - r}Q${x1},${yv} ${x1},${yv + r}V${geo.zero}Z`;
    }
    return `M${x0},${geo.zero}V${yv - r}Q${x0},${yv} ${x0 + r},${yv}H${x1 - r}Q${x1},${yv} ${x1},${yv - r}V${geo.zero}Z`;
  }

  function onMove(e: React.PointerEvent<SVGSVGElement>) {
    const rect = svgRef.current!.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W;
    const i = Math.floor((px - PAD.left) / geo.slot);
    setHover(i >= 0 && i < values.length ? i : null);
  }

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
            <line x1={PAD.left} x2={W - PAD.right} y1={geo.y(t)} y2={geo.y(t)} stroke={t === 0 ? "var(--text-secondary)" : "var(--grid)"} strokeWidth={1} />
            <text x={W - PAD.right + 8} y={geo.y(t)} dy="0.32em" fontSize={11} fill="var(--text-secondary)">
              {fmt(t, 0)}
            </text>
          </g>
        ))}
        {geo.xTicks.map((i) => (
          <text key={i} x={geo.xLeft(i) + geo.barW / 2} y={H - 8} fontSize={11} textAnchor="middle" fill="var(--text-secondary)">
            {dates[i].slice(2, 7).replace("-", "/")}
          </text>
        ))}
        {values.map((v, i) => (
          <path
            key={dates[i]}
            d={barPath(i)}
            fill={v >= 0 ? "var(--up)" : "var(--down)"}
            opacity={hover === null || hover === i ? 1 : 0.45}
          />
        ))}
      </svg>
      {hover !== null && (
        <Tooltip leftPct={((geo.xLeft(hover) + geo.barW / 2) / W) * 100} flip={hover > values.length / 2}>
          <div className="font-medium text-[var(--text-primary)]">{dates[hover]}</div>
          {renderTooltip?.(hover)}
        </Tooltip>
      )}
    </div>
  );
}
