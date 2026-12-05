"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, Loader2, X } from "lucide-react";
import type { OrderStatus } from "../../../lib/commerceTypes";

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

export const card = "rounded-3xl bg-white border border-slate-200/80 shadow-[0_1px_2px_rgba(15,23,42,0.04)]";
export const inputCls =
  "w-full rounded-2xl bg-white border-2 border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none transition-all focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 placeholder:text-slate-300 placeholder:font-medium";
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-[#12865F] text-white font-extrabold text-[15px] shadow-[0_12px_24px_-12px_rgba(18,134,95,0.7)] hover:bg-[#0f7351] disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 h-11 px-5 rounded-full bg-white border-2 border-slate-200 text-slate-700 font-bold text-sm hover:border-[#12865F] hover:text-[#12865F] disabled:opacity-50 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]";

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-2xl bg-slate-200/70 ${className}`} aria-hidden />;
}

export function Spinner({ className = "w-5 h-5" }: { className?: string }) {
  return <Loader2 className={`${className} animate-spin`} aria-hidden />;
}

export function PageTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-6 flex-wrap">
      <div>
        <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight text-[#0D1B1E]">{title}</h1>
        {subtitle ? <p className="text-sm text-slate-500 mt-1 font-medium">{subtitle}</p> : null}
      </div>
      {right}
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

export function EmptyState({ icon, title, text, href, cta }: { icon: ReactNode; title: string; text: string; href?: string; cta?: string }) {
  return (
    <div className={`${card} p-10 lg:p-14 text-center max-w-xl mx-auto`}>
      <div className="mx-auto w-20 h-20 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center">{icon}</div>
      <h2 className="mt-5 text-xl font-extrabold">{title}</h2>
      <p className="mt-2 text-sm text-slate-500 max-w-sm mx-auto">{text}</p>
      {href && cta ? (
        <Link href={href} className={`${btnPrimary} mt-6`}>
          {cta}
        </Link>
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

export function Thumb({ src, alt = "", size = 64 }: { src: string | null | undefined; alt?: string; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} width={size} height={size} className="rounded-2xl object-cover bg-slate-100 shrink-0" style={{ width: size, height: size }} />
  ) : (
    <div className="rounded-2xl bg-[#EEFBF4] shrink-0" style={{ width: size, height: size }} aria-hidden />
  );
}

const STATUS_STYLE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "bg-amber-50 text-amber-700",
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
      <div ref={ref} tabIndex={-1} className={`fb-rise relative w-full ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl outline-none`}>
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
