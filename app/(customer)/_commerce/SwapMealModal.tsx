"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { mealsApi, type MealSortBy } from "../../../lib/browseApi";
import type { MealCard } from "../../../lib/browseTypes";
import { subscriptionsApi } from "../../../lib/commerceApi";
import { InlineError, Modal, Skeleton, Spinner, Thumb, btnPrimary, errMsg } from "./ui";
import { chip } from "./subsShared";

const SORT_FILTERS: Array<{ key: MealSortBy; label: string }> = [
  { key: "prep_time_low", label: "Fastest" },
  { key: "calories_low", label: "Low Calorie" },
  { key: "protein_high", label: "High Protein" },
];

/**
 * Pick a different dish for one upcoming delivery from the subscription's own kitchen menu
 * (the app's SwapMealSheet). `date` is `YYYY-MM-DD`.
 */
export default function SwapMealModal({ open, onClose, subscriptionId, kitchenId, date, initialMealId, onSwapped }: {
  open: boolean;
  onClose: () => void;
  subscriptionId: string;
  kitchenId: string;
  date: string;
  initialMealId?: string | null;
  onSwapped: () => void;
}) {
  const [sortBy, setSortBy] = useState<MealSortBy | undefined>(undefined);
  const [selected, setSelected] = useState<string | null>(initialMealId ?? null);
  const [meals, setMeals] = useState<MealCard[]>([]);
  const [page, setPage] = useState(1);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [swapError, setSwapError] = useState<string | null>(null);
  const seq = useRef(0);

  const load = useCallback(async (nextPage: number, replace: boolean) => {
    const mine = ++seq.current;
    setLoading(true);
    setError(null);
    try {
      const res = await mealsApi.list({ kitchenId, sortBy, page: nextPage, limit: 20 });
      if (mine !== seq.current) return;
      setMeals((cur) => (replace ? res.items : [...cur, ...res.items]));
      setPage(nextPage);
      setHasNext(res.meta?.hasNextPage ?? false);
    } catch (e) {
      if (mine === seq.current) setError(errMsg(e, "Could not load the menu."));
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [kitchenId, sortBy]);

  useEffect(() => {
    if (!open) return;
    void load(1, true);
  }, [open, load]);

  // Re-open with whichever dish the caller pre-selected (e.g. "Use this" on a favourite).
  useEffect(() => {
    if (open) {
      setSelected(initialMealId ?? null);
      setSwapError(null);
    } else {
      setSortBy(undefined);
    }
  }, [open, initialMealId]);

  const confirm = async () => {
    if (!selected) return;
    setBusy(true);
    setSwapError(null);
    try {
      await subscriptionsApi.swapMeal(subscriptionId, date, selected);
      onSwapped();
      onClose();
    } catch (e) {
      setSwapError(errMsg(e, "Could not swap the dish. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Swap this delivery's dish">
      <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400 -mt-2 mb-3">Change of plan?</p>
      <div className="flex flex-wrap gap-2 mb-4" role="group" aria-label="Sort dishes">
        {SORT_FILTERS.map((f) => (
          <button key={f.key} type="button" aria-pressed={sortBy === f.key} onClick={() => setSortBy((c) => (c === f.key ? undefined : f.key))} className={chip(sortBy === f.key)}>{f.label}</button>
        ))}
      </div>

      {error && meals.length === 0 ? (
        <p role="alert" className="text-sm font-semibold text-red-600 py-4">{error} <button type="button" onClick={() => void load(1, true)} className="underline">Retry</button></p>
      ) : loading && meals.length === 0 ? (
        <div className="grid gap-2" aria-busy="true"><Skeleton className="h-[72px]" /><Skeleton className="h-[72px]" /><Skeleton className="h-[72px]" /></div>
      ) : meals.length === 0 ? (
        <div className="text-center py-8">
          <p className="font-extrabold">No dishes available</p>
          <p className="text-sm text-slate-500 mt-1">This kitchen doesn&apos;t have anything on the menu right now.</p>
        </div>
      ) : (
        <ul className="grid gap-2 max-h-[46vh] overflow-y-auto pr-1" role="radiogroup" aria-label="Dishes">
          {meals.map((m) => {
            const on = m.id === selected;
            const meta = [m.nutrition?.calories ? `${m.nutrition.calories} kcal` : null, m.nutrition?.proteinG ? `${m.nutrition.proteinG}g protein` : null, m.prepTimeMins ? `${m.prepTimeMins} min` : null].filter(Boolean).join(" · ");
            return (
              <li key={m.id}>
                <button type="button" role="radio" aria-checked={on} onClick={() => setSelected(m.id)} className={`w-full flex items-center gap-3 text-left rounded-2xl border-2 p-2.5 transition-colors ${on ? "border-[#12865F] bg-[#EEFBF4]" : "border-slate-200 bg-white hover:border-slate-300"}`}>
                  <Thumb src={m.image} size={52} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold truncate">{m.name}</span>
                    {meta ? <span className="block text-xs text-slate-500 font-semibold truncate">{meta}</span> : null}
                  </span>
                  {on ? <span className="w-6 h-6 rounded-full bg-[#12865F] text-white flex items-center justify-center"><Check size={14} strokeWidth={3} /></span> : null}
                </button>
              </li>
            );
          })}
          {hasNext ? (
            <li className="text-center pt-1"><button type="button" disabled={loading} onClick={() => void load(page + 1, false)} className="text-sm font-bold text-[#12865F] underline disabled:opacity-60">{loading ? "Loading..." : "Show more dishes"}</button></li>
          ) : null}
        </ul>
      )}

      <InlineError>{swapError}</InlineError>
      <div className="mt-5">
        <button type="button" disabled={!selected || busy} onClick={() => void confirm()} className={`${btnPrimary} w-full`}>{busy ? <Spinner /> : null} {busy ? "Swapping…" : "Confirm Swap"}</button>
      </div>
    </Modal>
  );
}
