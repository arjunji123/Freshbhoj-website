"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck, Heart, Leaf, Clock, Star, SearchX, TriangleAlert } from "lucide-react";
import { CustomerApiError } from "../../../lib/customerApi";
import { FOOD_TYPE_LABEL, mealsApi, ratingLabel, rupees } from "../../../lib/browseApi";
import type { FoodType, KitchenCard, MealCard } from "../../../lib/browseTypes";

// ── Data hook ─────────────────────────────────────────────────────────────

export function errMsg(e: unknown): string {
  return e instanceof CustomerApiError ? e.message : "Something went wrong, please try again";
}

export interface AsyncState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => void;
  setData: (updater: (prev: T | null) => T | null) => void;
}

/** Runs `fn` on mount and whenever `key` changes; ignores stale results. Loading is derived, not set in the effect. */
export function useAsync<T>(fn: () => Promise<T>, key: string, enabled = true): AsyncState<T> {
  const [res, setRes] = useState<{ fkey: string; data: T | null; error: string | null } | null>(null);
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const fkey = `${key}#${nonce}`;

  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fnRef
      .current()
      .then((d) => live && setRes({ fkey, data: d, error: null }))
      .catch((e) => live && setRes({ fkey, data: null, error: errMsg(e) }));
    return () => {
      live = false;
    };
  }, [fkey, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((u: (prev: T | null) => T | null) => setRes((p) => (p ? { ...p, data: u(p.data) } : p)), []);
  const current = res?.fkey === fkey ? res : null;
  return { data: current?.data ?? null, loading: enabled && !current, error: current?.error ?? null, reload, setData };
}

// ── Primitives ────────────────────────────────────────────────────────────

export function Img({ src, alt = "", className = "", ...rest }: { src: string | null | undefined; alt?: string; className?: string } & Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src" | "alt" | "className">) {
  if (!src) {
    return (
      <div className={`flex items-center justify-center bg-[linear-gradient(135deg,#EEFBF4,#cdeedd)] text-[#12865F]/50 ${className}`} aria-hidden>
        <Leaf size={28} />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" className={className} {...rest} />;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200/70 ${className}`} aria-hidden />;
}

export function SectionHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4 mb-4">
      <div>
        <h2 className="text-xl lg:text-2xl font-extrabold text-[#0D1B1E]">{title}</h2>
        {subtitle ? <p className="text-sm text-slate-500 mt-0.5">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-3xl bg-white border border-red-100 p-8 text-center">
      <TriangleAlert className="mx-auto text-red-500 mb-3" size={28} />
      <p className="font-bold text-slate-800">{message}</p>
      {onRetry ? (
        <button type="button" onClick={onRetry} className="mt-4 h-10 px-5 rounded-full bg-[#12865F] text-white text-sm font-extrabold hover:bg-[#0C4A38]">
          Try again
        </button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, hint, action }: { title: string; hint?: string; action?: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white border border-slate-200/70 p-10 text-center">
      <span className="mx-auto mb-3 w-14 h-14 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center">
        <SearchX size={26} />
      </span>
      <p className="font-extrabold text-lg text-[#0D1B1E]">{title}</p>
      {hint ? <p className="text-sm text-slate-500 mt-1 max-w-md mx-auto">{hint}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function FoodTypeMark({ type, withLabel = false }: { type: FoodType; withLabel?: boolean }) {
  const color = type === "NON_VEG" ? "#C0392B" : type === "EGG" ? "#D99A00" : "#12865F";
  return (
    <span className="inline-flex items-center gap-1.5" title={FOOD_TYPE_LABEL[type]}>
      <span className="w-4 h-4 border-2 rounded-[4px] flex items-center justify-center" style={{ borderColor: color }}>
        <span className="w-2 h-2 rounded-full" style={{ background: color }} />
      </span>
      {withLabel ? <span className="text-xs font-bold text-slate-600">{FOOD_TYPE_LABEL[type]}</span> : <span className="sr-only">{FOOD_TYPE_LABEL[type]}</span>}
    </span>
  );
}

export function RatingPill({ rating, count }: { rating: number | null | undefined; count?: number | null }) {
  const label = ratingLabel(rating, count);
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-xs font-extrabold px-2 py-1">
      {label === "New" ? null : <Star size={11} className="fill-[#12865F] text-[#12865F]" />}
      {label}
    </span>
  );
}

// ── Cards ─────────────────────────────────────────────────────────────────

export function MealTile({ meal, onFavorite }: { meal: MealCard; onFavorite?: (m: MealCard) => void }) {
  return (
    <div className="group relative rounded-3xl bg-white border border-slate-200/70 overflow-hidden hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.45)] hover:-translate-y-0.5 transition-all">
      <Link href={`/meal/${meal.id}`} className="block focus-visible:outline-2 focus-visible:outline-[#12865F]">
        <div className="relative aspect-[4/3] bg-slate-100 overflow-hidden">
          <Img src={meal.image} alt={meal.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
          {meal.isBestseller ? <span className="absolute top-3 left-3 rounded-full bg-[#FFC21A] text-[#0D1B1E] text-[11px] font-extrabold px-2.5 py-1">Bestseller</span> : null}
          {!meal.isOrderable ? <span className="absolute inset-0 bg-white/60 flex items-center justify-center text-sm font-extrabold text-slate-700">Currently unavailable</span> : null}
        </div>
        <div className="p-4">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-extrabold text-[#0D1B1E] leading-snug line-clamp-2">{meal.name}</h3>
            <FoodTypeMark type={meal.foodType} />
          </div>
          <p className="text-xs text-slate-500 mt-1 truncate flex items-center gap-1">
            {meal.kitchen.name}
            {meal.kitchen.isVerified ? <BadgeCheck size={13} className="text-[#12865F] shrink-0" /> : null}
          </p>
          <div className="mt-3 flex items-center justify-between">
            <p className="font-extrabold text-[#0D1B1E]">
              {rupees(meal.price)}
              {meal.mrp && meal.mrp > meal.price ? <span className="ml-1.5 text-xs font-semibold text-slate-400 line-through">{rupees(meal.mrp)}</span> : null}
            </p>
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 inline-flex items-center gap-1"><Clock size={12} />{meal.prepTimeMins}m</span>
              <RatingPill rating={meal.rating} count={meal.ratingCount} />
            </div>
          </div>
        </div>
      </Link>
      {onFavorite ? (
        <button
          type="button"
          onClick={() => onFavorite(meal)}
          aria-label={meal.isFavorite ? `Remove ${meal.name} from favourites` : `Save ${meal.name} to favourites`}
          aria-pressed={meal.isFavorite}
          className="absolute top-3 right-3 w-9 h-9 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow hover:scale-110 transition-transform"
        >
          <Heart size={17} className={meal.isFavorite ? "fill-red-500 text-red-500" : "text-slate-600"} />
        </button>
      ) : null}
    </div>
  );
}

export function KitchenTile({ kitchen }: { kitchen: KitchenCard }) {
  return (
    <Link
      href={`/k/${kitchen.slug}`}
      className="group block rounded-3xl bg-white border border-slate-200/70 overflow-hidden hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.45)] hover:-translate-y-0.5 transition-all focus-visible:outline-2 focus-visible:outline-[#12865F]"
    >
      <div className="relative h-32 bg-slate-100">
        <Img src={kitchen.coverImage} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        <span className={`absolute top-3 right-3 rounded-full text-[11px] font-extrabold px-2.5 py-1 ${kitchen.isOpenNow ? "bg-[#12865F] text-white" : "bg-slate-800/80 text-white"}`}>
          {kitchen.isOpenNow ? "Open" : "Closed"}
        </span>
      </div>
      <div className="px-4 pb-4 -mt-7 relative">
        <Img src={kitchen.logoUrl} alt="" className="w-14 h-14 rounded-2xl object-cover border-4 border-white bg-white shadow" />
        <div className="mt-2 flex items-center gap-1.5">
          <h3 className="font-extrabold text-[#0D1B1E] truncate">{kitchen.name}</h3>
          {kitchen.isVerified ? <BadgeCheck size={15} className="text-[#12865F] shrink-0" /> : null}
        </div>
        <p className="text-xs text-slate-500 truncate">{kitchen.tagline || [kitchen.locality, kitchen.city].filter(Boolean).join(", ")}</p>
        <div className="mt-2.5 flex items-center gap-2 text-xs text-slate-500">
          <RatingPill rating={kitchen.rating} count={kitchen.ratingCount} />
          <span className="inline-flex items-center gap-1"><Clock size={12} />{kitchen.prepTimeMins} min</span>
        </div>
      </div>
    </Link>
  );
}

export function MealGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4" aria-busy aria-label="Loading dishes">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-3xl bg-white border border-slate-200/70 p-3">
          <Skeleton className="aspect-[4/3] mb-3 rounded-2xl" />
          <Skeleton className="h-4 w-3/4 mb-2" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </div>
  );
}

export function KitchenGridSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4 gap-4" aria-busy aria-label="Loading kitchens">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-3xl bg-white border border-slate-200/70 overflow-hidden">
          <Skeleton className="h-32 rounded-none" />
          <div className="p-4"><Skeleton className="h-4 w-2/3 mb-2" /><Skeleton className="h-3 w-1/2" /></div>
        </div>
      ))}
    </div>
  );
}

/** Optimistic favourite toggle for a list held in state. */
export function useMealFavorite(update: (id: string, fav: boolean) => void) {
  return useCallback(
    async (m: MealCard) => {
      update(m.id, !m.isFavorite);
      try {
        const r = await mealsApi.toggleFavorite(m.id);
        update(m.id, r.isFavorite);
      } catch {
        update(m.id, m.isFavorite);
      }
    },
    [update],
  );
}
