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
    <form onSubmit={submit} className="flex flex-col gap-1">
      <div className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="輸入股票代號，例如 2603"
          aria-label="股票代號"
          inputMode="numeric"
          maxLength={6}
          disabled={disabled}
          className="w-52 rounded-lg border border-[var(--grid)] bg-[var(--surface-1)] px-3 py-1.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:border-[var(--series-1)] focus:outline-none"
        />
        <button
          type="submit"
          disabled={disabled || busy || !code.trim()}
          className="rounded-lg bg-[var(--series-1)] px-3 py-1.5 text-sm font-medium text-white transition-opacity disabled:opacity-40"
        >
          {busy ? "加入中…" : "加入追蹤"}
        </button>
      </div>
      {error && <p className="text-xs text-[var(--down)]">{error}</p>}
    </form>
  );
}
