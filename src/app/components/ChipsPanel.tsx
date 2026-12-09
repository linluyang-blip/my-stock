"use client";

import { useEffect, useState } from "react";
import DivergingBars from "./DivergingBars";
import LineChart from "./LineChart";
import Alert from "./Alert";
import { fmt, signColor } from "./chartUtils";

type Inst = { date: string; foreign: number; trust: number; dealer: number; total: number };
type Margin = { date: string; marginBalance: number; shortBalance: number };
type Hold = { date: string; ratio: number };
type Chips = { institutional: Inst[]; margin: Margin[]; foreignHolding: Hold[] };

const INVESTORS = [
  { key: "foreign", label: "外資" },
  { key: "trust", label: "投信" },
  { key: "dealer", label: "自營商" },
  { key: "total", label: "三大法人合計" },
] as const;
type InvKey = (typeof INVESTORS)[number]["key"];

const lots = (n: number) => `${n > 0 ? "+" : ""}${fmt(n, 0)} 張`;
const sumLast = (rows: Inst[], k: InvKey, n: number) => rows.slice(-n).reduce((s, r) => s + r[k], 0);

export default function ChipsPanel({ code }: { code: string }) {
  const [data, setData] = useState<Chips | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [who, setWho] = useState<InvKey>("foreign");

  useEffect(() => {
    fetch(`/api/finmind/${code}/chips`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setData(j);
      })
      .catch((e) => setErr(e.message));
  }, [code]);

  if (err) return <Alert>{err}</Alert>;
  if (!data)
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton h-[84px]" />)}
        </div>
        <div className="skeleton h-56" />
      </div>
    );

  const inst = data.institutional;
  const lastInst = inst[inst.length - 1];
  const lastMargin = data.margin[data.margin.length - 1];
  const firstMargin = data.margin[0];
  const lastHold = data.foreignHolding[data.foreignHolding.length - 1];
  const firstHold = data.foreignHolding[0];

  return (
    <div className="space-y-10">
      {/* 三大法人 */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h3 className="font-semibold text-[var(--text-primary)]">三大法人買賣超</h3>
          <div className="seg" role="tablist" aria-label="法人類別">
            {INVESTORS.map((v) => (
              <button
                key={v.key}
                role="tab"
                aria-selected={who === v.key}
                onClick={() => setWho(v.key)}
                className="seg-btn"
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {lastInst && (
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {INVESTORS.map((v) => (
              <button
                key={v.key}
                onClick={() => setWho(v.key)}
                className={`rounded-2xl border p-3.5 text-left transition-all ${
                  who === v.key
                    ? "border-[var(--series-1)] bg-[var(--series-1-soft)]"
                    : "border-[var(--line)] bg-[var(--surface-2)] hover:border-[var(--text-tertiary)]"
                }`}
              >
                <div className="text-[11px] text-[var(--text-tertiary)]">{v.label}・{lastInst.date.slice(5)}</div>
                <div className={`mt-1 text-lg font-semibold tracking-tight tabular-nums ${signColor(lastInst[v.key])}`}>{lots(lastInst[v.key])}</div>
                <div className="mt-0.5 text-[11px] tabular-nums text-[var(--text-tertiary)]">
                  近5日 <span className={signColor(sumLast(inst, v.key, 5))}>{lots(sumLast(inst, v.key, 5))}</span>
                </div>
              </button>
            ))}
          </div>
        )}

        <DivergingBars
          dates={inst.map((r) => r.date)}
          values={inst.map((r) => r[who])}
          ariaLabel={`${INVESTORS.find((v) => v.key === who)!.label}每日買賣超（張）`}
          renderTooltip={(i) => (
            <div className="mt-1 grid grid-cols-[auto_auto] gap-x-3 gap-y-0.5 tabular-nums text-[var(--text-secondary)]">
              {INVESTORS.map((v) => (
                <span key={v.key} className="contents">
                  <span className={who === v.key ? "font-medium text-[var(--text-primary)]" : ""}>{v.label}</span>
                  <span className={`text-right ${signColor(inst[i][v.key])}`}>{lots(inst[i][v.key])}</span>
                </span>
              ))}
            </div>
          )}
        />
        <p className="mt-2 text-[11px] text-[var(--text-tertiary)]">零軸以上為買超、以下為賣超，單位：張</p>
      </div>

      {/* 融資、融券、外資持股：尺度不同，分成三張小圖，不共用 y 軸 */}
      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            title: "融資餘額",
            unit: "張",
            pts: data.margin.map((r) => ({ date: r.date, value: r.marginBalance })),
            last: lastMargin?.marginBalance,
            first: firstMargin?.marginBalance,
            f: (n: number) => fmt(n, 0),
          },
          {
            title: "融券餘額",
            unit: "張",
            pts: data.margin.map((r) => ({ date: r.date, value: r.shortBalance })),
            last: lastMargin?.shortBalance,
            first: firstMargin?.shortBalance,
            f: (n: number) => fmt(n, 0),
          },
          {
            title: "外資持股比例",
            unit: "%",
            pts: data.foreignHolding.map((r) => ({ date: r.date, value: r.ratio })),
            last: lastHold?.ratio,
            first: firstHold?.ratio,
            f: (n: number) => fmt(n, 2),
          },
        ].map((c) => {
          const diff = c.last !== undefined && c.first !== undefined ? c.last - c.first : 0;
          return (
            <div key={c.title} className="rounded-2xl border border-[var(--line)] bg-[var(--surface-2)]/60 p-4">
              <h3 className="text-xs text-[var(--text-tertiary)]">{c.title}</h3>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
                  {c.last !== undefined ? c.f(c.last) : "—"}
                  <span className="ml-0.5 text-sm font-normal text-[var(--text-secondary)]">{c.unit}</span>
                </span>
                <span className={`text-[11px] tabular-nums ${signColor(diff)}`}>
                  3個月 {diff > 0 ? "+" : ""}{c.f(diff)}
                </span>
              </div>
              <LineChart
                points={c.pts}
                height={180}
                width={270}
                area={false}
                yFormat={c.f}
                ariaLabel={`${c.title}走勢`}
                renderTooltip={(i) => (
                  <div className="mt-1 font-medium tabular-nums text-[var(--text-primary)]">
                    {c.f(c.pts[i].value)} {c.unit}
                  </div>
                )}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
