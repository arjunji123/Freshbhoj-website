"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, UtensilsCrossed, X } from "lucide-react";
import type { OrderStatus } from "../../../lib/commerceTypes";
import OptimizedImage from "../../Components/OptimizedImage";

export function inr(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  const hasPaise = Math.abs(v - Math.round(v)) > 0.001;
  return `₹${v.toLocaleString("en-IN", { minimumFractionDigits: hasPaise ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function humanize(value: string): string {
  return value.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
}

export const card = "rounded-2xl bg-white shadow-[0_2px_14px_-4px_rgba(15,23,42,0.10)] ring-1 ring-slate-900/[0.04]";
export const inputCls =
  "w-full rounded-xl bg-white border border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none transition-all focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 placeholder:text-slate-300 placeholder:font-medium";
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#12865F] text-white font-extrabold text-[15px] shadow-[0_12px_24px_-12px_rgba(18,134,95,0.7)] hover:bg-[#0f7351] disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-white border border-slate-200 text-slate-700 font-bold text-sm hover:border-[#12865F] hover:text-[#12865F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-slate-200/70 ${className}`} aria-hidden />;
}

export function Spinner({ className = "w-5 h-5" }: { className?: string }) {
  return <Loader2 className={`${className} animate-spin`} aria-hidden />;
}

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 mt-2 mb-5 sm:mb-7">
      <div className="min-w-0">
        <h1 className="text-[26px] sm:text-3xl font-extrabold tracking-tight text-[#0D1B1E]">{title}</h1>
        {subtitle ? <p className="text-sm sm:text-[15px] text-slate-500 mt-1 font-medium">{subtitle}</p> : null}
      </div>
      {right ? <div className="shrink-0">{right}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className={`${card} p-8 text-center max-w-lg mx-auto`}>
      <AlertCircle className="mx-auto text-red-500" size={36} />
      <p className="mt-3 font-extrabold text-lg">Something went wrong</p>
      <p className="mt-1 text-sm text-slate-500">{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className={`${btnPrimary} mt-5`}>
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ icon, title, text, href, cta, secondary }: { icon: ReactNode; title: string; text: string; href?: string; cta?: string; secondary?: { href: string; label: string } }) {
  return (
    <div className={`${card} relative overflow-hidden px-6 py-12 sm:py-16 text-center max-w-xl mx-auto`}>
      <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[520px] h-[260px] rounded-full bg-[#EEFBF4] blur-2xl" />
      <div className="relative mx-auto w-28 h-28 flex items-center justify-center">
        <span aria-hidden className="absolute inset-0 rounded-full bg-[#DDF5E8]" />
        <span aria-hidden className="absolute inset-3 rounded-full bg-white shadow-[0_6px_20px_-6px_rgba(18,134,95,0.35)]" />
        <span className="relative text-[#12865F]">{icon}</span>
        <span aria-hidden className="absolute -top-1 -right-2 w-5 h-5 rounded-full bg-[#C6F432]" />
        <span aria-hidden className="absolute bottom-1 -left-3 w-3 h-3 rounded-full bg-[#12865F]/30" />
      </div>
      <h2 className="relative mt-6 text-xl sm:text-2xl font-extrabold text-[#0D1B1E]">{title}</h2>
      <p className="relative mt-2 text-[15px] text-slate-500 max-w-sm mx-auto leading-relaxed">{text}</p>
      {href && cta ? (
        <div className="relative mt-7 flex flex-col sm:flex-row gap-3 justify-center items-center">
          <Link href={href} className={btnPrimary}>
            {cta}
          </Link>
          {secondary ? (
            <Link href={secondary.href} className={btnGhost}>
              {secondary.label}
            </Link>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function InlineError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="mt-2 flex items-start gap-1.5 text-sm font-semibold text-red-600">
      <AlertCircle size={15} className="mt-0.5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}

/** Veg / non-veg marker. */
export function FoodDot({ type }: { type: string }) {
  const veg = type === "VEG" || type === "VEGAN";
  const color = veg ? "#12865F" : type === "EGG" ? "#F5A524" : "#D93025";
  return (
    <span className="inline-flex w-4 h-4 items-center justify-center border-2 rounded-[4px] shrink-0" style={{ borderColor: color }} title={humanize(type)}>
      <span className="w-2 h-2 rounded-full" style={{ background: color }} />
    </span>
  );
}

export function Thumb({ src, alt = "", size = 64, round = "rounded-xl" }: { src: string | null | undefined; alt?: string; size?: number; round?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  return src && failed !== src ? (
    <OptimizedImage src={src} alt={alt} width={size} height={size} loading="lazy" onError={() => setFailed(src)} className={`${round} object-cover bg-slate-100 shrink-0`} style={{ width: size, height: size }} />
  ) : (
    <div className={`${round} bg-gradient-to-br from-[#EEFBF4] to-[#D3F1E1] text-[#12865F]/60 flex items-center justify-center shrink-0`} style={{ width: size, height: size }} aria-hidden>
      <UtensilsCrossed size={Math.max(16, Math.round(size / 3))} />
    </div>
  );
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "bg-amber-50 text-amber-700",
  SCHEDULED: "bg-violet-50 text-violet-700",
  PLACED: "bg-sky-50 text-sky-700",
  ACCEPTED: "bg-sky-50 text-sky-700",
  PREPARING: "bg-amber-50 text-amber-700",
  OUT_FOR_DELIVERY: "bg-[#EEFBF4] text-[#0C4A38]",
  DELIVERED: "bg-[#12865F] text-white",
  CANCELLED: "bg-red-50 text-red-600",
};

export function StatusPill({ status, label }: { status: OrderStatus; label?: string }) {
  return <span className={`inline-flex items-center h-7 px-3 rounded-full text-xs font-extrabold ${STATUS_STYLE[status]}`}>{label || humanize(status)}</span>;
}

export function Row({ label, value, strong, tone }: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: "green" }) {
  return (
    <div className={`flex items-center justify-between gap-4 ${strong ? "text-base font-extrabold" : "text-sm font-semibold text-slate-600"} ${tone === "green" ? "text-[#12865F]" : ""}`}>
      <span>{label}</span>
      <span className={strong ? "text-[#0D1B1E]" : ""}>{value}</span>
    </div>
  );
}

/** Accessible modal (Escape / backdrop closes, focus moves in). */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-6" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" className="absolute inset-0 bg-[#0D1B1E]/50 backdrop-blur-sm cursor-default" onClick={onClose} />
      <div ref={ref} tabIndex={-1} className={`fb-rise relative w-full ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl outline-none`}>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function errMsg(err: unknown, fallback = "Something went wrong. Please try again."): string {
  return err instanceof Error && err.message ? err.message : fallback;
}

export const DAY_SHORT: Record<string, string> = { MONDAY: "Mon", TUESDAY: "Tue", WEDNESDAY: "Wed", THURSDAY: "Thu", FRIDAY: "Fri", SATURDAY: "Sat", SUNDAY: "Sun" };

const SUB_STATUS_STYLE: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700",
  ACTIVE: "bg-[#EEFBF4] text-[#0C4A38]",
  PAUSED: "bg-slate-100 text-slate-600",
  CANCELLED: "bg-red-50 text-red-600",
  REJECTED: "bg-red-50 text-red-600",
};
export function SubStatusPill({ status }: { status: string }) {
  return <span className={`inline-flex items-center h-7 px-3 rounded-full text-xs font-extrabold ${SUB_STATUS_STYLE[status] ?? "bg-slate-100"}`}>{humanize(status)}</span>;
}
