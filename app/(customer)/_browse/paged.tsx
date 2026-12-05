"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { mealsApi } from "../../../lib/browseApi";
import type { MealCard, Paginated } from "../../../lib/browseTypes";
import { errMsg } from "./ui";

interface PagedResult<T> {
  pkey: string;
  fkey: string;
  items: T[];
  hasNext: boolean;
  error: string | null;
}

/**
 * Generic accumulating pager. `key` identifies the filter set: changing it starts again at page 1.
 * Loading / error / items are derived from which request the stored result belongs to, so no
 * state is set synchronously inside effects.
 */
export function usePaged<T extends { id: string }>(
  fetchPage: (page: number, signal: AbortSignal) => Promise<Paginated<T>>,
  key: string,
  enabled = true,
) {
  const [pg, setPg] = useState({ key, page: 1 });
  const [nonce, setNonce] = useState(0);
  const [res, setRes] = useState<PagedResult<T> | null>(null);
  const fetchRef = useRef(fetchPage);
  useEffect(() => {
    fetchRef.current = fetchPage;
  });

  const page = pg.key === key ? pg.page : 1;
  const fkey = `${key}|${page}|${nonce}`;

  useEffect(() => {
    if (!enabled) return;
    const ctl = new AbortController();
    fetchRef
      .current(page, ctl.signal)
      .then((r) => {
        if (ctl.signal.aborted) return;
        setRes((prev) => {
          const base = page === 1 || !prev || prev.pkey !== key ? [] : prev.items;
          return { pkey: key, fkey, items: [...base, ...r.items.filter((n) => !base.some((b) => b.id === n.id))], hasNext: r.meta.hasNextPage, error: null };
        });
      })
      .catch((e) => {
        if (ctl.signal.aborted) return;
        setRes((prev) => ({ pkey: key, fkey, items: prev?.pkey === key && page > 1 ? prev.items : [], hasNext: false, error: errMsg(e) }));
      });
    return () => ctl.abort();
  }, [key, page, fkey, enabled]);

  const items = res?.pkey === key ? res.items : [];
  const loading = enabled && res?.fkey !== fkey;
  const error = res?.fkey === fkey ? res.error : null;
  const update = useCallback((fn: (items: T[]) => T[]) => setRes((p) => (p ? { ...p, items: fn(p.items) } : p)), []);

  return {
    items,
    loading,
    error,
    hasNext: res?.pkey === key && res.hasNext,
    loadMore: () => setPg({ key, page: page + 1 }),
    retry: () => setNonce((n) => n + 1),
    update,
  };
}

export function usePagedMeals(params: Record<string, unknown>, enabled = true) {
  const key = JSON.stringify(params);
  const p = usePaged<MealCard>((page, signal) => mealsApi.list({ ...(JSON.parse(key) as object), page, limit: 12 }, signal), key, enabled);
  const setFav = useCallback((id: string, fav: boolean) => p.update((l) => l.map((m) => (m.id === id ? { ...m, isFavorite: fav } : m))), [p]);
  return { ...p, setFav };
}

export async function toggleFav(m: MealCard, setFav: (id: string, f: boolean) => void) {
  setFav(m.id, !m.isFavorite);
  try {
    const r = await mealsApi.toggleFavorite(m.id);
    setFav(m.id, r.isFavorite);
  } catch {
    setFav(m.id, m.isFavorite);
  }
}

export function LoadMore({ loading, onClick }: { loading: boolean; onClick: () => void }) {
  return (
    <div className="flex justify-center mt-6">
      <button type="button" onClick={onClick} disabled={loading} className="h-12 px-8 rounded-full bg-white border-2 border-[#12865F] text-[#12865F] font-extrabold hover:bg-[#12865F] hover:text-white disabled:opacity-60 transition-colors">
        {loading ? "Loading..." : "Show more dishes"}
      </button>
    </div>
  );
}
