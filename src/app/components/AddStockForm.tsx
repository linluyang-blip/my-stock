"use client";

import { useState, type FormEvent } from "react";

type Props = {
  /** 送出代號；失敗時 throw Error，訊息會顯示在輸入框下方 */
  onAdd: (code: string) => Promise<void>;
  disabled?: boolean;
};

export default function AddStockForm({ onAdd, disabled }: Props) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const c = code.trim();
    if (!c || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onAdd(c);
      setCode("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col items-end gap-1.5">
      <div
        className={`flex items-center gap-1 rounded-full border bg-[var(--surface-1)] p-1 pl-4 shadow-[var(--shadow-card)] transition-all focus-within:border-[var(--series-1)] focus-within:shadow-[0_0_0_3px_var(--series-1-soft)] ${
          error ? "border-[var(--warn)]" : "border-[var(--line)]"
        }`}
      >
        <svg viewBox="0 0 20 20" className="size-4 shrink-0 text-[var(--text-tertiary)]" aria-hidden="true">
          <circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
          <path d="M13.5 13.5L17 17" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
        <input
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setError(null);
          }}
          placeholder="輸入股票代號，例如 2603"
          aria-label="股票代號"
          aria-invalid={!!error}
          inputMode="numeric"
          maxLength={6}
          disabled={disabled}
          className="w-48 bg-transparent px-1 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] focus:outline-none disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={disabled || busy || !code.trim()}
          className="inline-flex items-center gap-1 rounded-full bg-[var(--series-1)] px-4 py-1.5 text-sm font-medium text-white shadow-sm transition-all hover:brightness-110 active:scale-[0.97] disabled:opacity-40 disabled:hover:brightness-100"
        >
          {busy ? (
            <span className="size-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden="true" />
          ) : (
            <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden="true">
              <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
          {busy ? "加入中" : "加入追蹤"}
        </button>
      </div>
      {error && (
        <p className="pr-3 text-xs text-[var(--warn)]" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
