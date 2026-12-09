"use client";

import { useEffect, useState } from "react";
import Alert from "./Alert";

type NewsItem = { title: string; link: string; pubDate: string; summary: string };

function timeAgo(iso: string): string {
  if (!iso) return "";
  const diff = (Date.now() - new Date(iso).getTime()) / 1000;
  if (diff < 60) return "剛剛";
  if (diff < 3600) return `${Math.floor(diff / 60)} 分鐘前`;
  if (diff < 86400) return `${Math.floor(diff / 3600)} 小時前`;
  if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} 天前`;
  return new Date(iso).toLocaleDateString("zh-TW");
}

/** 個股相關新聞（Yahoo 股市 RSS），可只看標題提到該股的新聞 */
export default function NewsPanel({ code, name }: { code: string; name: string }) {
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [onlyMentioned, setOnlyMentioned] = useState(false);

  useEffect(() => {
    fetch(`/api/news/${code}`)
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j.error);
        setItems(j.items);
      })
      .catch((e) => setErr(e.message));
  }, [code]);

  const mentions = (n: NewsItem) => n.title.includes(name) || n.title.includes(code);
  const shown = items ? (onlyMentioned ? items.filter(mentions) : items) : [];

  return (
    <div className="flex h-full flex-col">
      <p className="eyebrow">News</p>
      <div className="mb-4 mt-1 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold tracking-tight text-[var(--text-primary)]">{name}・相關新聞</h2>
        <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--line)] px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--text-tertiary)] has-[:checked]:border-[var(--series-1)] has-[:checked]:bg-[var(--series-1-soft)] has-[:checked]:text-[var(--series-1)]">
          <input
            type="checkbox"
            checked={onlyMentioned}
            onChange={(e) => setOnlyMentioned(e.target.checked)}
            className="accent-[var(--series-1)]"
          />
          只看標題提到{name}
        </label>
      </div>

      {err ? (
        <Alert>{err}</Alert>
      ) : !items ? (
        <div className="space-y-3">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="skeleton h-16" />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <p className="text-sm text-[var(--text-secondary)]">目前沒有{onlyMentioned ? `標題提到${name}的` : ""}新聞</p>
      ) : (
        <ul className="-mx-2 min-h-0 flex-1 space-y-0.5 overflow-y-auto pr-1 lg:max-h-[680px]">
          {shown.map((n) => (
            <li key={n.link}>
              <a
                href={n.link}
                target="_blank"
                rel="noopener noreferrer"
                className="group/news block rounded-xl px-3 py-3 transition-colors hover:bg-[var(--surface-2)]"
              >
                <div className="text-sm font-medium leading-snug text-[var(--text-primary)] transition-colors group-hover/news:text-[var(--series-1)]">
                  {mentions(n) && <span className="mr-1.5 inline-block size-1.5 translate-y-[-2px] rounded-full bg-[var(--series-1)]" aria-label="標題提到此股" />}
                  {n.title}
                </div>
                {n.summary && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">{n.summary}</p>}
                <div className="mt-1.5 text-[11px] text-[var(--text-tertiary)]">{timeAgo(n.pubDate)}</div>
              </a>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-[var(--text-tertiary)]">來源：Yahoo 股市 RSS・藍點表示標題提到{name}</p>
    </div>
  );
}
