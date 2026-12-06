"use client";

import { useCallback, useMemo } from "react";
import type { QueryParams } from "./adminApi";
import { useUrlState } from "./useUrlState";
import type { SortState } from "../../app/admin/_ui/DataTable";

/**
 * URL-backed state for a standard admin list page: whitelisted filter keys -> API query, sort, paging and the `?open=<id>` drawer.
 * Only whitelisted keys reach the API (the backend rejects unknown params).
 */
export function useListState(filterKeys: string[], opts: { limit?: number; defaultSort?: SortState } = {}) {
  const url = useUrlState({ limit: opts.limit ?? 20 });
  const keysId = filterKeys.join(",");
  const { params, get, getNumber, set } = url;

  const query = useMemo(() => {
    const q: QueryParams = {};
    for (const k of [...keysId.split(","), "q", "from", "to"]) {
      const v = params[k];
      if (v) q[k] = v;
    }
    q.page = Math.min(Math.floor(getNumber("page", 1)), 1_000_000);
    // Hand-edited URLs (?limit=500) must not turn into a 400: the API caps pages at 100 rows.
    q.limit = Math.min(Math.floor(getNumber("limit", opts.limit ?? 20)), 100);
    const s = params.sort || opts.defaultSort?.key;
    if (s) {
      q.sort = s;
      q.order = params.sort ? params.order || "asc" : opts.defaultSort?.order;
    }
    return q;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, keysId, getNumber]);

  const sort: SortState | null = query.sort ? { key: String(query.sort), order: (query.order as "asc" | "desc") || "asc" } : null;
  const onSortChange = useCallback((s: SortState | null) => set({ sort: s?.key, order: s?.order }), [set]);
  const onPageChange = useCallback((p: number) => set({ page: p }, { push: true }), [set]);
  const onPageSizeChange = useCallback((l: number) => set({ limit: l }), [set]);
  const openId = get("open") || null;
  const setOpen = useCallback((id: string | null) => set({ open: id }, { push: !!id, keepPage: true }), [set]);

  return { url, params, query, sort, onSortChange, onPageChange, onPageSizeChange, openId, setOpen, key: JSON.stringify(query) };
}
