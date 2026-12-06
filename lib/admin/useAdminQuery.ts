"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AdminApiError } from "./adminApi";
import { useToast } from "@/app/admin/_ui/Toast";

// ── Tiny SWR-like cache ─────────────────────────────────────────────────────

interface Entry {
  data?: unknown;
  error?: AdminApiError | Error;
  ts: number;
  fetching: boolean;
}
const cache = new Map<string, Entry>();
const listeners = new Map<string, Set<() => void>>();
const refetchers = new Set<{ key: string; run: () => void }>();

function emit(key: string) {
  listeners.get(key)?.forEach((l) => l());
}
function setEntry(key: string, patch: Partial<Entry>) {
  cache.set(key, { ts: 0, fetching: false, ...cache.get(key), ...patch });
  emit(key);
}
function subscribeKey(key: string, cb: () => void) {
  let set = listeners.get(key);
  if (!set) listeners.set(key, (set = new Set()));
  set.add(cb);
  return () => {
    set!.delete(cb);
  };
}

/** Programmatic cache control (e.g. after a mutation elsewhere). */
export const adminCache = {
  /** Mark every key starting with `prefix` stale and refetch the ones currently mounted. */
  invalidate(prefix: string) {
    for (const [k, v] of cache) if (k.startsWith(prefix)) cache.set(k, { ...v, ts: 0 });
    refetchers.forEach((r) => r.key.startsWith(prefix) && r.run());
  },
  clear() {
    cache.clear();
  },
};

export interface UseAdminQueryOptions {
  /** Pass false (or a null key) to skip. */
  enabled?: boolean;
  /** Data younger than this (ms) is not refetched on mount / focus. Default 30s. */
  staleTime?: number;
  /** Keep showing the previous result while a new key loads (default true: no flicker on filter / page change). */
  keepPreviousData?: boolean;
  /** Poll every N ms while the tab is visible. */
  refreshInterval?: number;
}

export interface UseAdminQueryResult<T> {
  data: T | undefined;
  error: AdminApiError | Error | undefined;
  /** No data at all yet (first load). Use for skeletons. */
  isLoading: boolean;
  /** A request is in flight (initial, refetch, or key change). Use for subtle progress bars. */
  isFetching: boolean;
  /** `data` belongs to the previous key (placeholder while the new one loads). */
  isPlaceholder: boolean;
  refetch: () => Promise<void>;
  /** Replace the cached value (optimistic update) or update it from the current one. */
  mutate: (next: T | ((cur: T | undefined) => T | undefined), opts?: { revalidate?: boolean }) => void;
}

/**
 *   const q = useAdminQuery<Paged<Kitchen>>(`kitchens?${qs}`, (signal) => adminGet("/admin/kitchens", params, { signal }));
 * `key` identifies the data; include every input that changes the result. The fetcher gets an AbortSignal that fires when
 * the key changes or the component unmounts.
 */
export function useAdminQuery<T>(key: string | null, fetcher: (signal: AbortSignal) => Promise<T>, options: UseAdminQueryOptions = {}): UseAdminQueryResult<T> {
  const { enabled = true, staleTime = 30_000, keepPreviousData = true, refreshInterval } = options;
  const active = enabled && key !== null;
  const k = key ?? "";
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });
  const ctrlRef = useRef<AbortController | null>(null);

  const entry = useSyncExternalStore(
    useCallback((cb) => subscribeKey(k, cb), [k]),
    () => cache.get(k),
    () => undefined,
  );

  // "Previous data" placeholder (derived-state pattern, no effect needed).
  const [prev, setPrev] = useState<T | undefined>(undefined);
  if (keepPreviousData && entry?.data !== undefined && entry.data !== prev) setPrev(entry.data as T);

  const run = useCallback(async () => {
    if (!active) return;
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setEntry(k, { fetching: true });
    try {
      const data = await fetcherRef.current(ctrl.signal);
      if (ctrl.signal.aborted) return;
      setEntry(k, { data, error: undefined, ts: Date.now(), fetching: false });
    } catch (e) {
      if (ctrl.signal.aborted || (e instanceof AdminApiError && e.isAbort)) return;
      setEntry(k, { error: e as Error, fetching: false, ts: Date.now() });
    }
  }, [k, active]);

  // Fetch on key change if missing / stale; abort when the key changes or unmounts.
  useEffect(() => {
    if (!active) return;
    const cur = cache.get(k);
    const stale = !cur || cur.ts === 0 || Date.now() - cur.ts > staleTime || cur.error !== undefined;
    if (stale) void run();
    const handle = { key: k, run: () => void run() };
    refetchers.add(handle);
    return () => {
      refetchers.delete(handle);
      ctrlRef.current?.abort();
      const e = cache.get(k);
      if (e?.fetching) setEntry(k, { fetching: false });
    };
  }, [k, active, run, staleTime]);

  // Revalidate on focus + optional polling.
  useEffect(() => {
    if (!active) return;
    const onFocus = () => {
      const cur = cache.get(k);
      if (document.visibilityState === "visible" && (!cur || Date.now() - cur.ts > staleTime)) void run();
    };
    document.addEventListener("visibilitychange", onFocus);
    window.addEventListener("focus", onFocus);
    const timer = refreshInterval ? setInterval(() => document.visibilityState === "visible" && void run(), refreshInterval) : null;
    return () => {
      document.removeEventListener("visibilitychange", onFocus);
      window.removeEventListener("focus", onFocus);
      if (timer) clearInterval(timer);
    };
  }, [k, active, run, staleTime, refreshInterval]);

  const mutate = useCallback<UseAdminQueryResult<T>["mutate"]>(
    (next, opts) => {
      const cur = cache.get(k)?.data as T | undefined;
      const value = typeof next === "function" ? (next as (c: T | undefined) => T | undefined)(cur) : next;
      setEntry(k, { data: value, ts: opts?.revalidate ? 0 : Date.now() });
      if (opts?.revalidate) void run();
    },
    [k, run],
  );

  const own = entry?.data as T | undefined;
  const data = own !== undefined ? own : keepPreviousData ? prev : undefined;
  return {
    data,
    error: entry?.error,
    isLoading: active && data === undefined && entry?.error === undefined,
    isFetching: active && (entry?.fetching ?? true),
    isPlaceholder: own === undefined && data !== undefined,
    refetch: run,
    mutate,
  };
}

// ── Mutations ───────────────────────────────────────────────────────────────

export interface UseAdminMutationOptions<TRes, TVars> {
  /** Toast on success. String or function of the result. */
  successMessage?: string | ((res: TRes, vars: TVars) => string);
  /** Toast on failure. `false` silences it (handle `error` yourself). Default: the API message. */
  errorMessage?: string | false;
  /** Cache key prefixes to invalidate after success (refetches mounted queries), e.g. ["kitchens"]. */
  invalidate?: string[];
  onSuccess?: (res: TRes, vars: TVars) => void;
  onError?: (err: AdminApiError | Error, vars: TVars) => void;
}

export function useAdminMutation<TVars = void, TRes = unknown>(fn: (vars: TVars) => Promise<TRes>, options: UseAdminMutationOptions<TRes, TVars> = {}) {
  const toast = useToast();
  const [state, setState] = useState<{ loading: boolean; error: AdminApiError | Error | null }>({ loading: false, error: null });
  const opt = useRef(options);
  const fnRef = useRef(fn);
  useEffect(() => {
    opt.current = options;
    fnRef.current = fn;
  });
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  /** Resolves with the result, rejects with the error (after toasting). */
  const mutateAsync = useCallback(
    async (vars: TVars): Promise<TRes> => {
      setState({ loading: true, error: null });
      try {
        const res = await fnRef.current(vars);
        const o = opt.current;
        if (mounted.current) setState({ loading: false, error: null });
        if (o.successMessage) toast.success(typeof o.successMessage === "function" ? o.successMessage(res, vars) : o.successMessage);
        o.invalidate?.forEach((p) => adminCache.invalidate(p));
        o.onSuccess?.(res, vars);
        return res;
      } catch (e) {
        const err = e as AdminApiError | Error;
        if (mounted.current) setState({ loading: false, error: err });
        const o = opt.current;
        if (o.errorMessage !== false && !(err instanceof AdminApiError && (err.isUnauthorized || err.isAbort))) toast.error(o.errorMessage ?? err.message);
        o.onError?.(err, vars);
        throw err;
      }
    },
    [toast],
  );
  /** Fire and forget (errors already toasted). */
  const mutate = useCallback((vars: TVars) => void mutateAsync(vars).catch(() => {}), [mutateAsync]);
  const reset = useCallback(() => setState({ loading: false, error: null }), []);
  return { mutate, mutateAsync, loading: state.loading, error: state.error, reset };
}

// ── Debounce ────────────────────────────────────────────────────────────────

export function useDebouncedValue<T>(value: T, delay = 350): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
}
