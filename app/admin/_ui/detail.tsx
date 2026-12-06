import type { ReactNode } from "react";
import { cn } from "./cn";

/** Titled block inside a drawer tab. */
export function Section({ title, actions, children, className }: { title?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border border-[#E6ECE9] bg-white", className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-[#EEF2F0] px-4 py-2.5">
          <h3 className="text-[13px] font-bold uppercase tracking-wide text-[#5B6B65]">{title}</h3>
          {actions}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}

/** Small metric tile. */
export function MiniStat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: "default" | "good" | "warn" | "bad" }) {
  return (
    <div className="min-w-0 rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] px-3.5 py-3">
      <div className="truncate text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]">{label}</div>
      <div className={cn("mt-1 truncate text-[18px] font-bold tabular-nums", tone === "good" ? "text-[#0C6446]" : tone === "warn" ? "text-[#8A5A00]" : tone === "bad" ? "text-[#B42323]" : "text-[#0F1F1A]")}>{value}</div>
      {hint && <div className="mt-0.5 truncate text-[12px] text-[#6B7A74]">{hint}</div>}
    </div>
  );
}

export function MiniStatGrid({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("grid grid-cols-2 gap-2.5 sm:grid-cols-3", className)}>{children}</div>;
}

/** Inline callout (info / warning / danger). */
export function Callout({ tone = "info", title, children, actions }: { tone?: "info" | "warn" | "danger" | "good"; title?: ReactNode; children?: ReactNode; actions?: ReactNode }) {
  const t = {
    info: "border-[#CFE3F7] bg-[#F1F7FD] text-[#1A5FA8]",
    warn: "border-[#F3DFA6] bg-[#FFF9E8] text-[#8A5A00]",
    danger: "border-[#F3C6C6] bg-[#FEF3F3] text-[#B42323]",
    good: "border-[#CDEBDD] bg-[#F1FAF6] text-[#0C6446]",
  }[tone];
  return (
    <div className={cn("flex flex-col gap-2 rounded-xl border px-4 py-3 text-[13.5px] sm:flex-row sm:items-center sm:justify-between", t)}>
      <div className="min-w-0">
        {title && <div className="font-bold">{title}</div>}
        {children && <div className={cn("leading-relaxed", !!title && "mt-0.5 opacity-90")}>{children}</div>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap gap-2 empty:hidden">{actions}</div>}
    </div>
  );
}

/** Skeleton for a drawer body while the detail loads. */
export function DrawerSkeleton() {
  return (
    <div className="space-y-4" aria-hidden>
      <div className="adm-skel h-16 rounded-xl" />
      <div className="grid grid-cols-3 gap-2.5">
        <div className="adm-skel h-16 rounded-xl" />
        <div className="adm-skel h-16 rounded-xl" />
        <div className="adm-skel h-16 rounded-xl" />
      </div>
      <div className="adm-skel h-40 rounded-xl" />
      <div className="adm-skel h-28 rounded-xl" />
    </div>
  );
}
