"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { AlertCircle, ArrowLeft, Check, ChevronRight, Inbox } from "lucide-react";
import { CustomerApiError } from "../../../lib/customerApi";
import OptimizedImage from "../../Components/OptimizedImage";

export const GREEN = "#12865F";
export const GRADIENT = "linear-gradient(150deg,#2BBE82 0%,#12865F 45%,#0C4A38 100%)";
export const inputCls =
  "w-full rounded-2xl bg-white border-2 border-slate-200 px-4 py-3.5 text-base font-semibold outline-none transition-all focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 placeholder:text-slate-300 placeholder:font-medium";

export const formatINR = (n: number | null | undefined) => `₹${Math.round(n ?? 0).toLocaleString("en-IN")}`;

export function errMsg(err: unknown, fallback = "Something went wrong. Please try again."): string {
  return err instanceof CustomerApiError ? err.message : fallback;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
}

/** Loads on mount / when `deps` change. `reload` re-runs; `setData` allows optimistic edits. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  useEffect(() => { fnRef.current = fn; });
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fnRef.current()
      .then((d) => alive && setData(d))
      .catch((e) => alive && setError(errMsg(e, "We couldn't load this right now.")))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, setData, error, loading, reload };
}

/** Non-blocking confirmation (replaces window.confirm): the first tap arms the action for 4s, the second tap runs it. */
export function useTapConfirm(ms = 4000) {
  const [armed, setArmed] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  /** Returns true when the caller should go ahead (second tap on the same id). */
  const tap = useCallback((id: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (armed === id) {
      setArmed(null);
      return true;
    }
    setArmed(id);
    timer.current = setTimeout(() => setArmed(null), ms);
    return false;
  }, [armed, ms]);
  return { armed, tap };
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const show = useCallback((m: string) => {
    setMsg(m);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 3200);
  }, []);
  const node = msg ? (
    <div role="status" className="fb-rise fixed bottom-28 lg:bottom-8 left-1/2 max-w-[calc(100vw-2rem)] -translate-x-1/2 z-[70] flex items-center gap-2 rounded-full bg-[#0D1B1E] text-white px-5 py-3 text-sm font-bold shadow-xl">
      <Check size={16} className="text-[#34C98A]" /> {msg}
    </div>
  ) : null;
  return { show, node };
}

export function PageHeader({ title, subtitle, back, action }: { title: string; subtitle?: string; back?: string; action?: ReactNode }) {
  return (
    <header className="mb-6 sm:mb-8 flex items-start justify-between gap-4">
      <div className="min-w-0">
        {back ? (
          <Link href={back} className="inline-flex items-center gap-1.5 -ml-1 pl-1 pr-3 h-9 rounded-full text-sm font-bold text-slate-600 hover:bg-white hover:text-[#12865F] hover:shadow-sm mb-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            <ArrowLeft size={16} /> Back
          </Link>
        ) : null}
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0D1B1E] leading-tight">{title}</h1>
        {subtitle ? <p className="text-slate-500 mt-1 max-w-2xl text-[15px]">{subtitle}</p> : null}
      </div>
      {action}
    </header>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden className={`rounded-2xl bg-slate-100 animate-pulse ${className}`} />;
}

export function SkeletonGrid({ count = 8, aspect = "aspect-[4/3]" }: { count?: number; aspect?: string }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5" aria-busy aria-label="Loading">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] p-3">
          <Skeleton className={`${aspect} mb-4`} />
          <Skeleton className="h-4 w-2/3 mb-2 !rounded-full" />
          <Skeleton className="h-3 w-1/3 !rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonList({ rows = 5 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-busy aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => <Skeleton key={i} className="h-20" />)}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] p-8 sm:p-10 text-center">
      <span className="mx-auto w-14 h-14 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mb-4"><AlertCircle size={26} /></span>
      <p className="font-extrabold text-lg text-[#0D1B1E]">Couldn&apos;t load this</p>
      <p className="text-slate-500 mt-1">{message}</p>
      {onRetry ? <button type="button" onClick={onRetry} className="mt-5 h-11 px-6 rounded-full bg-[#12865F] text-white font-bold hover:bg-[#0C4A38] transition-colors">Try again</button> : null}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, cta }: { icon?: ComponentType<{ size?: number }>; title: string; text: string; cta?: { href: string; label: string } }) {
  return (
    <div className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] px-6 py-12 sm:py-16 text-center">
      <span className="mx-auto w-20 h-20 rounded-full bg-[#EEFBF4] ring-8 ring-[#EEFBF4]/50 text-[#12865F] flex items-center justify-center mb-4"><Icon size={30} /></span>
      <p className="font-extrabold text-lg sm:text-xl text-[#0D1B1E]">{title}</p>
      <p className="text-slate-500 mt-1.5 max-w-md mx-auto">{text}</p>
      {cta ? <Link href={cta.href} className="inline-flex mt-6 h-11 items-center px-6 rounded-full bg-[#12865F] text-white font-bold hover:bg-[#0C4A38] transition-colors">{cta.label}</Link> : null}
    </div>
  );
}

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] ${className}`}>{children}</div>;
}

export function RowLink({ href, icon: Icon, title, subtitle, tone }: { href: string; icon: ComponentType<{ size?: number; className?: string }>; title: string; subtitle?: string; tone?: "danger" }) {
  return (
    <Link href={href} className="group flex items-center gap-4 px-4 sm:px-5 py-3.5 hover:bg-[#F3FBF7] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]">
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${tone === "danger" ? "bg-red-50 text-red-500" : "bg-[#EEFBF4] text-[#12865F]"}`}><Icon size={19} /></span>
      <span className="min-w-0 flex-1">
        <span className={`block font-semibold ${tone === "danger" ? "text-red-600" : "text-[#0D1B1E]"}`}>{title}</span>
        {subtitle ? <span className="block text-sm text-slate-500 truncate">{subtitle}</span> : null}
      </span>
      <ChevronRight size={18} className="text-slate-300 group-hover:text-[#12865F] group-hover:translate-x-0.5 transition-all" />
    </Link>
  );
}

export function PrimaryBtn({ children, className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full text-white font-extrabold bg-[#12865F] hover:bg-[#0C4A38] disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${className}`}>
      {children}
    </button>
  );
}

export function GhostBtn({ children, className = "", ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" {...p} className={`inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${className}`}>
      {children}
    </button>
  );
}

export function Field({ id, label, error, children, hint }: { id: string; label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-bold text-slate-700 mb-2">{label}</label>
      {children}
      {error ? <p role="alert" className="text-sm text-red-600 mt-1.5 font-semibold">{error}</p> : hint ? <p className="text-xs text-slate-400 mt-1.5">{hint}</p> : null}
    </div>
  );
}

export function Avatar({ name, image, size = 96 }: { name: string | null; image: string | null; size?: number }) {
  const initial = (name?.trim()[0] ?? "F").toUpperCase();
  return image ? (
    <OptimizedImage src={image} alt="" width={size} height={size} className="rounded-full object-cover bg-slate-100" style={{ width: size, height: size }} />
  ) : (
    <span className="rounded-full bg-white/20 text-white font-extrabold flex items-center justify-center" style={{ width: size, height: size, fontSize: size * 0.4 }}>{initial}</span>
  );
}

export function LoadMore({ hasMore, loading, onClick }: { hasMore: boolean; loading: boolean; onClick: () => void }) {
  if (!hasMore) return null;
  return (
    <div className="flex justify-center mt-6">
      <button type="button" onClick={onClick} disabled={loading} className="h-12 px-8 rounded-full bg-white border-2 border-slate-200 font-bold text-slate-700 hover:border-[#12865F] hover:text-[#12865F] disabled:opacity-60 transition-colors">
        {loading ? "Loading…" : "Load more"}
      </button>
    </div>
  );
}

/** Simple paginated list loader (append pages). */
export function usePaged<T>(fetchPage: (page: number) => Promise<{ items: T[]; meta: { hasNextPage: boolean } }>, deps: unknown[] = []) {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fetchPage);
  useEffect(() => { fnRef.current = fetchPage; });
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    fnRef.current(1)
      .then((r) => { if (!alive) return; setItems(r.items); setPage(1); setHasMore(r.meta.hasNextPage); })
      .catch((e) => alive && setError(errMsg(e, "We couldn't load this right now.")))
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);
  const loadMore = useCallback(async () => {
    setMore(true);
    try {
      const r = await fnRef.current(page + 1);
      setItems((prev) => [...prev, ...r.items]);
      setPage((p) => p + 1);
      setHasMore(r.meta.hasNextPage);
    } catch (e) {
      setError(errMsg(e));
    } finally {
      setMore(false);
    }
  }, [page]);
  return { items, setItems, hasMore, loading, more, error, loadMore, reload: () => setTick((t) => t + 1) };
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") closeRef.current(); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, []);
  return (
    <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className="fb-rise bg-white w-full sm:max-w-lg max-h-[94vh] overflow-y-auto rounded-t-[2rem] sm:rounded-[2rem] outline-none">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <h2 className="text-xl font-extrabold text-[#0D1B1E]">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center text-lg font-bold text-slate-500">×</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}

/** Pill tabs; scrolls horizontally on small screens instead of wrapping. */
export function Pills<T extends string>({ items, value, onChange, label }: { items: Array<{ key: T; label: string; icon?: ComponentType<{ size?: number }>; badge?: number | null }>; value: T; onChange: (k: T) => void; label: string }) {
  return (
    <div role="tablist" aria-label={label} className="-mx-4 sm:mx-0 px-4 sm:px-0 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((t) => {
        const on = value === t.key;
        return (
          <button key={t.key} role="tab" type="button" aria-selected={on} onClick={() => onChange(t.key)} className={`shrink-0 inline-flex items-center gap-2 h-10 px-4 sm:px-5 rounded-full text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${on ? "bg-[#12865F] text-white shadow-sm" : "bg-white text-slate-600 ring-1 ring-slate-900/[0.07] hover:text-[#12865F] hover:ring-[#12865F]/40"}`}>
            {t.icon ? <t.icon size={16} /> : null}
            {t.label}
            {t.badge ? <span className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-extrabold flex items-center justify-center ${on ? "bg-white text-[#0C4A38]" : "bg-[#FFC21A] text-[#0D1B1E]"}`}>{t.badge}</span> : null}
          </button>
        );
      })}
    </div>
  );
}

/** Soft section heading used inside pages. */
export function SectionTitle({ children, hint, action }: { children: ReactNode; hint?: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-3 mb-4">
      <div className="min-w-0">
        <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0D1B1E]">{children}</h2>
        {hint ? <p className="text-sm text-slate-500 mt-0.5">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}
