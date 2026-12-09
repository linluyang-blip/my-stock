import type { ReactNode } from "react";

/** 錯誤提示：琥珀色 + 圖示，不用紅綠（紅綠在台股代表漲跌） */
export default function Alert({ children }: { children: ReactNode }) {
  return (
    <div className="alert" role="alert">
      <svg viewBox="0 0 20 20" className="mt-0.5 size-4 shrink-0" aria-hidden="true">
        <path d="M10 2.5l8 14H2l8-14z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M10 8v3.5M10 14v.01" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <span>{children}</span>
    </div>
  );
}
