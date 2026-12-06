"use client";

import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck, Heart, Clock, Star, SearchX, TriangleAlert } from "lucide-react";
import { CustomerApiError } from "../../../lib/customerApi";
import { hasSession } from "../../../lib/guestGate";
import { FOOD_TYPE_LABEL, mealsApi, ratingLabel, rupees } from "../../../lib/browseApi";
import type { FoodType, KitchenCard, MealCard } from "../../../lib/browseTypes";
import OptimizedImage, { type OptimizedImageProps } from "../../Components/OptimizedImage";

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
export function useAsync<T>(fn: () => Promise<T>, key: string, enabled = true, initial?: T | null): AsyncState<T> {
  // `initial` = data the server already rendered (public, anonymous view): shown instantly with no client fetch for guests;
  // a signed-in visitor refetches to get the personalised flags (favourite, follow ...) without ever showing a skeleton.
  const [res, setRes] = useState<{ fkey: string; data: T | null; error: string | null } | null>(initial ? { fkey: `${key}#0`, data: initial, error: null } : null);
  const [nonce, setNonce] = useState(0);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const fkey = `${key}#${nonce}`;

  useEffect(() => {
    if (!enabled) return;
    if (initial && nonce === 0 && !hasSession()) return;
    let live = true;
    fnRef
      .current()
      .then((d) => live && setRes({ fkey, data: d, error: null }))
      .catch((e) => live && setRes({ fkey, data: null, error: errMsg(e) }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fkey, enabled]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((u: (prev: T | null) => T | null) => setRes((p) => (p ? { ...p, data: u(p.data) } : p)), []);
  const current = res?.fkey === fkey ? res : null;
  return { data: current?.data ?? null, loading: enabled && !current, error: current?.error ?? null, reload, setData };
}

// ── Primitives ────────────────────────────────────────────────────────────

/** Branded, CDN-sized, lazy image with a graceful fallback. See app/Components/OptimizedImage.tsx. */
export function Img(props: OptimizedImageProps) {
  return <OptimizedImage {...props} />;
}

/** Soft green tile with the first letters of a name; used when an image is missing or broken. */
export function initialsOf(name: string | null | undefined, n = 2): string {
  const words = (name ?? "").replace(/[^\p{L}\p{N} ]/gu, "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "FB";
  return words.slice(0, n).map((w) => w[0]!.toUpperCase()).join("");
}

export function InitialsMark({ name, className = "" }: { name: string | null | undefined; className?: string }) {
  return <span className={`font-extrabold tracking-tight text-[#12865F]/70 ${className}`}>{initialsOf(name)}</span>;
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`fb-skeleton rounded-xl ${className}`} aria-hidden />;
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

function MealTileInner({ meal, onFavorite, variant = "auto" }: { meal: MealCard; onFavorite?: (m: MealCard) => void; variant?: "auto" | "card" }) {
  const row = variant === "auto";
  const unavailable = !meal.isOrderable;
  return (
    <div className="group relative h-full flex flex-col rounded-3xl bg-white border border-slate-200/70 overflow-hidden hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.45)] hover:-translate-y-0.5 active:scale-[0.99] transition-all duration-300 motion-reduce:transition-none motion-reduce:hover:translate-y-0">
      <Link href={`/meal/${meal.id}`} className={`flex flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] rounded-3xl ${row ? "flex-row sm:flex-col" : "flex-col"}`}>
        <div className={`relative bg-slate-100 overflow-hidden ${row ? "w-[118px] sm:w-auto aspect-square sm:aspect-[4/3] shrink-0 m-3 sm:m-0 rounded-2xl sm:rounded-none" : "aspect-[4/3]"}`}>
          <Img
            src={meal.thumbnailUrl ?? meal.image}
            alt={meal.name}
            sizes="(min-width:1280px) 290px, (min-width:1024px) 30vw, (min-width:640px) 45vw, 92vw"
            fallback={<InitialsMark name={meal.name} className="text-4xl" />}
            className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none ${unavailable ? "grayscale opacity-70" : ""}`}
          />
          {meal.isBestseller ? <span className={`absolute top-2 left-2 sm:top-3 sm:left-3 rounded-full bg-[#FFC21A] text-[#0D1B1E] text-[11px] font-extrabold px-2.5 py-1 shadow-sm ${row ? "hidden sm:block" : ""}`}>Bestseller</span> : null}
          {unavailable ? <span className="absolute bottom-2 left-2 sm:bottom-3 sm:left-3 rounded-full bg-slate-900/80 text-white text-[10px] sm:text-[11px] font-bold px-2 sm:px-2.5 py-1">Unavailable</span> : null}
        </div>
        <div className={`flex flex-col flex-1 min-w-0 ${row ? "py-3 pr-3 pl-0 sm:p-4" : "p-4"}`}>
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-extrabold text-[#0D1B1E] leading-snug line-clamp-2 sm:min-h-[2.75rem]">{meal.name}</h3>
            <span className="mt-0.5"><FoodTypeMark type={meal.foodType} /></span>
          </div>
          {row && meal.isBestseller ? <span className="sm:hidden mt-1 self-start rounded-full bg-[#FFC21A] text-[#0D1B1E] text-[10px] font-extrabold px-2 py-0.5">Bestseller</span> : null}
          <p className="text-xs text-slate-500 mt-1 truncate flex items-center gap-1">
            <span className="truncate">{meal.kitchen.name}</span>
            {meal.kitchen.isVerified ? <BadgeCheck size={13} className="text-[#12865F] shrink-0" /> : null}
          </p>
          <div className="mt-auto pt-3 flex items-center justify-between gap-2">
            <p className="font-extrabold text-[#0D1B1E] whitespace-nowrap">
              {rupees(meal.price)}
              {meal.mrp && meal.mrp > meal.price ? <span className="ml-1.5 text-xs font-semibold text-slate-400 line-through">{rupees(meal.mrp)}</span> : null}
            </p>
            <div className="flex items-center gap-2 shrink-0">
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
          className={`absolute ${row ? "left-[88px] top-4 w-8 h-8 sm:left-auto sm:right-3 sm:top-3 sm:w-9 sm:h-9" : "top-3 right-3 w-9 h-9"} rounded-full bg-white/95 backdrop-blur flex items-center justify-center shadow hover:scale-110 active:scale-95 transition-transform focus-visible:outline-2 focus-visible:outline-[#12865F]`}
        >
          <Heart size={17} className={meal.isFavorite ? "fill-red-500 text-red-500" : "text-slate-600"} />
        </button>
      ) : null}
    </div>
  );
}

/** Memoised: a favourite toggle or "load more" re-renders only the tiles whose data changed (onFavorite is behaviourally stable). */
export const MealTile = memo(MealTileInner, (a, b) => a.meal === b.meal && a.variant === b.variant);

export function KitchenTile({ kitchen }: { kitchen: KitchenCard }) {
  return (
    <Link
      href={`/k/${kitchen.slug}`}
      className="group block h-full rounded-3xl bg-white border border-slate-200/70 overflow-hidden active:scale-[0.99] hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.45)] hover:-translate-y-0.5 transition-all focus-visible:outline-2 focus-visible:outline-[#12865F]"
    >
      <div className="relative h-36 bg-slate-100 overflow-hidden">
        <Img src={kitchen.coverThumbUrl ?? kitchen.coverImage} alt="" sizes="(min-width:1280px) 290px, (min-width:640px) 45vw, 92vw" fallback={<InitialsMark name={kitchen.name} className="text-3xl" />} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 motion-reduce:transition-none" />
        <span className={`absolute top-3 right-3 rounded-full text-[11px] font-extrabold px-2.5 py-1 ${kitchen.isOpenNow ? "bg-[#12865F] text-white" : "bg-slate-800/80 text-white"}`}>
          {kitchen.isOpenNow ? "Open" : "Closed"}
        </span>
      </div>
      <div className="px-4 pb-4 -mt-7 relative">
        <Img src={kitchen.logoThumbUrl ?? kitchen.logoUrl} alt="" w={56} fallback={<InitialsMark name={kitchen.name} className="text-base" />} className="w-14 h-14 rounded-2xl object-cover border-4 border-white bg-white shadow" />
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
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5" aria-busy aria-label="Loading dishes">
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
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5" aria-busy aria-label="Loading kitchens">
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
