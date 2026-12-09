"use client";

import { useState } from "react";

/**
 * 價格變動時回傳一個閃爍 class（漲閃紅、跌閃綠）和一個會遞增的 key；
 * 把 key 放到元素上可讓動畫每次變動都重新播放。第一次顯示不閃。
 */
export function useFlash(value: number | undefined) {
  const [prev, setPrev] = useState(value);
  const [state, setState] = useState({ cls: "", n: 0 });
  // React 建議的「依前一次 render 調整 state」寫法，不需要 useEffect
  if (value !== prev) {
    setPrev(value);
    if (prev !== undefined && value !== undefined) {
      setState((s) => ({ cls: value > prev ? "flash-up" : "flash-down", n: s.n + 1 }));
    }
  }
  return { flashClass: state.cls, flashKey: state.n };
}
