"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "./cn";

export interface TabItem {
  id: string;
  label: string;
  count?: number;
  icon?: ReactNode;
}

/** Controlled tabs (keyboard: arrows/Home/End). Render the panel yourself based on `value`. Scrolls sideways on phones. */
export function Tabs({ items, value, onChange, className, ariaLabel = "Sections" }: { items: TabItem[]; value: string; onChange: (id: string) => void; className?: string; ariaLabel?: string }) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const n = items.length;
    let j = -1;
    if (e.key === "ArrowRight") j = (i + 1) % n;
    else if (e.key === "ArrowLeft") j = (i - 1 + n) % n;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = n - 1;
    if (j >= 0) {
      e.preventDefault();
      onChange(items[j].id);
      refs.current[items[j].id]?.focus();
    }
  };
  return (
    <div role="tablist" aria-label={ariaLabel} className={cn("adm-scroll -mx-1 flex gap-1 overflow-x-auto border-b border-[#E6ECE9] px-1", className)}>
      {items.map((t, i) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[t.id] = el;
            }}
            role="tab"
            type="button"
            id={`tab-${t.id}`}
            aria-selected={on}
            tabIndex={on ? 0 : -1}
            onClick={() => onChange(t.id)}
            onKeyDown={(e) => onKey(e, i)}
            className={cn("relative -mb-px inline-flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-3 py-2.5 text-[13.5px] font-semibold transition-colors", on ? "border-[#12865F] text-[#0C6446]" : "border-transparent text-[#5B6B65] hover:text-[#0F1F1A]")}
          >
            {t.icon}
            {t.label}
            {t.count !== undefined && <span className={cn("rounded-full px-1.5 py-px text-[11.5px]", on ? "bg-[#E6F6EF] text-[#0C6446]" : "bg-[#EEF2F0] text-[#5B6B65]")}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}
