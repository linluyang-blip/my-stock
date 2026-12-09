"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_MODEL, GEMINI_MODELS } from "@/lib/ai";

// BYOK：使用者自己的 Gemini API Key 只存在這台瀏覽器的 localStorage，
// 每次分析時放在 header 送給我們的後端，後端轉送給 Gemini，不會儲存。
const KEY_STORAGE = "my-stock.geminiApiKey";
const MODEL_STORAGE = "my-stock.geminiModel";
const EVENT = "my-stock:ai-settings";

function read(k: string): string {
  try {
    return localStorage.getItem(k) ?? "";
  } catch {
    return ""; // 隱私模式等情況下 localStorage 可能不能用
  }
}

function subscribe(cb: () => void) {
  // 同一分頁用自訂事件通知；其他分頁改了會觸發 storage 事件
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

export function saveAiSettings(apiKey: string, model: string) {
  try {
    if (apiKey) localStorage.setItem(KEY_STORAGE, apiKey);
    else localStorage.removeItem(KEY_STORAGE);
    localStorage.setItem(MODEL_STORAGE, model);
  } finally {
    window.dispatchEvent(new Event(EVENT));
  }
}

/** 在事件處理函式裡直接讀最新設定（剛儲存完、元件還沒重新 render 時也正確） */
export function getAiSettings() {
  const stored = read(MODEL_STORAGE);
  return {
    apiKey: read(KEY_STORAGE),
    model: GEMINI_MODELS.some((m) => m.id === stored) ? stored : DEFAULT_MODEL,
  };
}

export function useAiSettings() {
  const apiKey = useSyncExternalStore(subscribe, () => read(KEY_STORAGE), () => "");
  const storedModel = useSyncExternalStore(subscribe, () => read(MODEL_STORAGE), () => "");
  const model = GEMINI_MODELS.some((m) => m.id === storedModel) ? storedModel : DEFAULT_MODEL;
  return { apiKey, model, hasKey: apiKey !== "" };
}

/** 顯示用：只露出前 4 碼和後 4 碼 */
export const maskKey = (k: string) => (k.length > 10 ? `${k.slice(0, 4)}••••••••${k.slice(-4)}` : "••••••••");
