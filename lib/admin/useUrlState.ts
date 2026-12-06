"use client";

import { useCallback, useMemo } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

export type UrlStateValue = string | number | null | undefined;

/**
 * Filter / pagination state stored in the URL query string (shareable, back-button friendly).
 *   const { params, get, getNumber, set, reset } = useUrlState();
 *   set({ q: "abc", page: 1 })   // merges; null/""/undefined removes the key
 * Filter changes should reset `page` (the helper does it for you unless you pass `page` yourself).
 * `replace` is used by default so typing in search does not spam history; pass `{ push: true }` for page changes.
 */
export function useUrlState(defaults: Record<string, string | number> = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const defKey = JSON.stringify(defaults);
  const defs = useMemo<Record<string, string | number>>(() => JSON.parse(defKey), [defKey]);

  const get = useCallback(
    (key: string): string => sp.get(key) ?? (defs[key] !== undefined ? String(defs[key]) : ""),
    [sp, defs],
  );
  const getNumber = useCallback(
    (key: string, fallback: number): number => {
      const n = Number(sp.get(key) ?? defs[key]);
      return Number.isFinite(n) && n > 0 ? n : fallback;
    },
    [sp, defs],
  );
  const getList = useCallback((key: string): string[] => (sp.get(key) ?? "").split(",").filter(Boolean), [sp]);

  const set = useCallback(
    (patch: Record<string, UrlStateValue | string[]>, opts: { push?: boolean; keepPage?: boolean } = {}) => {
      const next = new URLSearchParams(window.location.search);
      for (const [k, v] of Object.entries(patch)) {
        const val = Array.isArray(v) ? v.join(",") : v;
        if (val === null || val === undefined || val === "" || String(val) === String(defs[k] ?? "\u0000")) next.delete(k);
        else next.set(k, String(val));
      }
      if (!("page" in patch) && !opts.keepPage) next.delete("page");
      const qs = next.toString();
      const href = qs ? `${pathname}?${qs}` : pathname;
      if (opts.push) router.push(href, { scroll: false });
      else router.replace(href, { scroll: false });
    },
    [pathname, router, defs],
  );

  const reset = useCallback((keep: string[] = []) => {
    const next = new URLSearchParams();
    for (const k of keep) {
      const v = new URLSearchParams(window.location.search).get(k);
      if (v) next.set(k, v);
    }
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [pathname, router]);

  /** Plain object of all current params (stable while the query string is unchanged). */
  const params = useMemo(() => {
    const o: Record<string, string> = {};
    sp.forEach((v, k) => {
      o[k] = v;
    });
    return o;
  }, [sp]);

  return { params, get, getNumber, getList, set, reset };
}
