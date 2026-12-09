"use client";

import { useEffect, useRef, type ReactNode } from "react";

type Props = {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  eyebrow?: string;
  children: ReactNode;
  width?: string;
};

/** 用原生 <dialog>：內建焦點鎖定、Esc 關閉，點背景也會關閉 */
export default function Modal({ open, onClose, title, eyebrow, children, width = "max-w-lg" }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={`m-auto w-[calc(100%-2rem)] ${width} rounded-3xl border border-[var(--line)] bg-[var(--surface-1)] p-0 text-[var(--text-primary)] shadow-[var(--shadow-pop)] backdrop:bg-black/40 backdrop:backdrop-blur-sm open:animate-[rise_0.25s_cubic-bezier(0.2,0.7,0.2,1)]`}
    >
      {open && (
        <div className="p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              {eyebrow && <p className="eyebrow">{eyebrow}</p>}
              <h2 className="mt-1 text-xl font-semibold tracking-tight">{title}</h2>
            </div>
            <button
              onClick={onClose}
              aria-label="關閉"
              className="flex size-8 shrink-0 items-center justify-center rounded-full text-[var(--text-tertiary)] transition-colors hover:bg-[var(--surface-2)] hover:text-[var(--text-primary)]"
            >
              <svg viewBox="0 0 16 16" className="size-4" aria-hidden="true">
                <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
