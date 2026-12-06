"use client";

import { cn } from "./cn";
import { Skeleton } from "./Feedback";

export interface StatTabItem {
  id: string;
  label: string;
  count?: number | null;
  /** Subtle accent for the count when it needs attention (e.g. pending review). */
  attention?: boolean;
}

/** Quick-filter pills with live counts. Scrolls sideways on phones. */
export function StatTabs({ items, value, onChange, loading, className }: { items: StatTabItem[]; value: string; onChange: (id: string) => void; loading?: boolean; className?: string }) {
  return (
    <div role="tablist" aria-label="Quick filters" className={cn("adm-scroll -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0", className)}>
      {items.map((t) => {
        const on = t.id === value;
        return (
          <button
            key={t.id}
            role="tab"
            type="button"
            aria-selected={on}
            onClick={() => onChange(t.id)}
            className={cn(
              "inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13.5px] font-semibold transition-colors",
              on ? "border-[#12865F] bg-[#12865F] text-white shadow-[0_1px_2px_rgba(12,74,56,.25)]" : "border-[#DDE5E1] bg-white text-[#3D4D47] hover:border-[#C5D1CC] hover:bg-[#F6F8F7]",
            )}
          >
            {t.label}
            {loading && t.count === undefined ? (
              <Skeleton className="h-4 w-6 rounded-full" />
            ) : (
              t.count !== undefined &&
              t.count !== null && (
                <span className={cn("min-w-[22px] rounded-full px-1.5 py-px text-center text-[12px] tabular-nums", on ? "bg-white/20 text-white" : t.attention && t.count > 0 ? "bg-[#FFF4D9] text-[#8A5A00]" : "bg-[#EEF2F0] text-[#5B6B65]")}>{t.count.toLocaleString("en-IN")}</span>
              )
            )}
          </button>
        );
      })}
    </div>
  );
}
