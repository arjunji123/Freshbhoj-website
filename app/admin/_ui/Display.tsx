import type { ReactNode } from "react";
import { formatDateTime, formatMoney, formatNumber, formatRelative } from "../../../lib/admin/format";
import { cn } from "./cn";

/** ₹ amount (rupees; pass `paise` when the API gives paise). */
export function Money({ value, paise, decimals, className, muted }: { value: number | string | null | undefined; paise?: boolean; decimals?: boolean; className?: string; muted?: boolean }) {
  return <span className={cn("whitespace-nowrap tabular-nums", muted && "text-[#5B6B65]", className)}>{formatMoney(value, { paise, decimals })}</span>;
}
export function NumberText({ value, className }: { value: number | null | undefined; className?: string }) {
  return <span className={cn("tabular-nums", className)}>{formatNumber(value)}</span>;
}
/** IST date-time. `relative` shows "3h ago" with the full IST time on hover. */
export function DateTime({ value, relative, seconds, className }: { value: string | number | Date | null | undefined; relative?: boolean; seconds?: boolean; className?: string }) {
  const full = formatDateTime(value, { seconds });
  return (
    <time dateTime={value ? new Date(value).toISOString() : undefined} title={relative ? full : undefined} className={cn("whitespace-nowrap tabular-nums", className)}>
      {relative ? formatRelative(value) : full}
    </time>
  );
}

export function PageHeader({ title, description, actions, className }: { title: string; description?: ReactNode; actions?: ReactNode; className?: string }) {
  return (
    <div className={cn("mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0">
        <h1 className="text-[22px] font-bold leading-tight tracking-tight text-[#0F1F1A] sm:text-[24px]">{title}</h1>
        {description && <p className="mt-1 max-w-[640px] text-[13.5px] text-[#5B6B65]">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** White card with the standard border + soft shadow. */
export function Card({ children, className, title, actions, padded = true }: { children: ReactNode; className?: string; title?: ReactNode; actions?: ReactNode; padded?: boolean }) {
  return (
    <section className={cn("adm-card min-w-0", className)}>
      {(title || actions) && (
        <header className="flex items-center justify-between gap-3 border-b border-[#EEF2F0] px-4 py-3 sm:px-5">
          <h2 className="text-[14px] font-bold text-[#0F1F1A]">{title}</h2>
          {actions}
        </header>
      )}
      <div className={cn(padded && "p-4 sm:p-5")}>{children}</div>
    </section>
  );
}

export interface KeyValueItem {
  label: string;
  value: ReactNode;
  /** Span the full row. */
  wide?: boolean;
}
/** Label / value pairs in a responsive grid (details drawers, entity pages). */
export function KeyValueGrid({ items, columns = 2, className }: { items: KeyValueItem[]; columns?: 1 | 2 | 3; className?: string }) {
  return (
    <dl className={cn("grid gap-x-6 gap-y-4", columns === 1 ? "grid-cols-1" : columns === 2 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3", className)}>
      {items.map((it) => (
        <div key={it.label} className={cn("min-w-0", it.wide && "sm:col-span-full")}>
          <dt className="text-[12px] font-semibold uppercase tracking-wide text-[#8A9791]">{it.label}</dt>
          <dd className="mt-1 break-words text-[13.5px] text-[#0F1F1A]">{it.value === null || it.value === undefined || it.value === "" ? <span className="text-[#8A9791]">—</span> : it.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export interface TimelineItem {
  id?: string;
  title: ReactNode;
  description?: ReactNode;
  time?: string | number | Date | null;
  tone?: "green" | "amber" | "red" | "blue" | "gray";
  icon?: ReactNode;
}
const DOT = { green: "bg-[#12865F]", amber: "bg-[#F2A900]", red: "bg-[#D14343]", blue: "bg-[#1E7BD8]", gray: "bg-[#B6C2BD]" } as const;
export function Timeline({ items, className }: { items: TimelineItem[]; className?: string }) {
  return (
    <ol className={cn("relative", className)}>
      {items.map((it, i) => (
        <li key={it.id ?? i} className="relative flex gap-3 pb-5 last:pb-0">
          {i < items.length - 1 && <span className="absolute bottom-0 left-[9px] top-5 w-px bg-[#E6ECE9]" aria-hidden />}
          <span className="relative mt-0.5 grid h-[19px] w-[19px] shrink-0 place-items-center rounded-full bg-white ring-1 ring-[#E6ECE9]">{it.icon ?? <span className={cn("h-2 w-2 rounded-full", DOT[it.tone ?? "green"])} />}</span>
          <div className="min-w-0 flex-1">
            <div className="text-[13.5px] font-semibold text-[#0F1F1A]">{it.title}</div>
            {it.description && <div className="mt-0.5 text-[13px] text-[#5B6B65]">{it.description}</div>}
            {it.time && <DateTime value={it.time} className="mt-0.5 block text-[12px] text-[#8A9791]" />}
          </div>
        </li>
      ))}
    </ol>
  );
}
