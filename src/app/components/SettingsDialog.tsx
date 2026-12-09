"use client";

import { useState, type FormEvent } from "react";
import { GEMINI_MODELS } from "@/lib/ai";
import { maskKey, saveAiSettings, useAiSettings } from "../hooks/useAiSettings";
import Modal from "./Modal";

type Props = { open: boolean; onClose: () => void; reason?: string | null };

export default function SettingsDialog({ open, onClose, reason }: Props) {
  return (
    <Modal open={open} onClose={onClose} eyebrow="Settings" title="AI 分析設定">
      {/* 每次打開都重新掛載表單，讓輸入框回到目前儲存的值 */}
      {open && <SettingsForm onClose={onClose} reason={reason} />}
    </Modal>
  );
}

function SettingsForm({ onClose, reason }: { onClose: () => void; reason?: string | null }) {
  const saved = useAiSettings();
  const [key, setKey] = useState("");
  const [model, setModel] = useState(saved.model);
  const [show, setShow] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    // 沒輸入新的 Key 就保留原本的
    saveAiSettings(key.trim() || saved.apiKey, model);
    onClose();
  }

  function clearKey() {
    saveAiSettings("", model);
    setKey("");
  }

  const field =
    "w-full rounded-xl border border-[var(--line)] bg-[var(--surface-2)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-tertiary)] transition-shadow focus:border-[var(--series-1)] focus:shadow-[0_0_0_3px_var(--series-1-soft)] focus:outline-none";

  return (
    <form onSubmit={submit} className="space-y-5">
      {reason && (
        <p className="rounded-xl bg-[var(--series-1-soft)] px-3.5 py-2.5 text-sm text-[var(--series-1)]">{reason}</p>
      )}

      <div>
        <div className="mb-1.5 flex items-baseline justify-between">
          <label htmlFor="gemini-key" className="text-sm font-medium">
            Gemini API Key
          </label>
          {saved.hasKey && (
            <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
              <span className="size-1.5 rounded-full bg-[var(--series-1)]" />
              已儲存 <span className="font-mono">{maskKey(saved.apiKey)}</span>
            </span>
          )}
        </div>
        <div className="relative">
          <input
            id="gemini-key"
            type={show ? "text" : "password"}
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={saved.hasKey ? "輸入新的 Key 以取代目前的" : "貼上你的 API Key（AIza 開頭）"}
            autoComplete="off"
            spellCheck={false}
            className={`${field} pr-16 font-mono`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--surface-1)] hover:text-[var(--text-primary)]"
          >
            {show ? "隱藏" : "顯示"}
          </button>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-tertiary)]">
          到{" "}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer" className="text-[var(--series-1)] hover:underline">
            Google AI Studio
          </a>{" "}
          免費申請。Key 只存在這台瀏覽器（localStorage），分析時經由本站後端轉送給 Gemini，伺服器不會保存。
        </p>
      </div>

      <div>
        <label htmlFor="gemini-model" className="mb-1.5 block text-sm font-medium">
          模型
        </label>
        <select id="gemini-model" value={model} onChange={(e) => setModel(e.target.value)} className={field}>
          {GEMINI_MODELS.map((m) => (
            <option key={m.id} value={m.id}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-5">
        {saved.hasKey ? (
          <button type="button" onClick={clearKey} className="text-sm text-[var(--warn)] hover:underline">
            清除已儲存的 Key
          </button>
        ) : (
          <span />
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[var(--line)] px-4 py-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            取消
          </button>
          <button
            type="submit"
            disabled={!saved.hasKey && !key.trim()}
            className="rounded-full bg-[var(--series-1)] px-5 py-2 text-sm font-medium text-white transition-all hover:brightness-110 disabled:opacity-40"
          >
            儲存
          </button>
        </div>
      </div>
    </form>
  );
}
