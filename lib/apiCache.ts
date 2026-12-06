/**
 * Tiny in-memory GET cache for data that is the same for everybody and changes rarely (dish categories, cuisines, promo
 * banners): per-tab TTL + in-flight de-duplication, so navigating between pages never re-downloads them and ten components
 * asking at once make one request. Failures are never cached. Not for anything user-specific (favourites, cart, orders).
 */
interface Entry<T> { at: number; value?: T; inflight?: Promise<T> }
const store = new Map<string, Entry<unknown>>();

export function cachedGet<T>(key: string, fetcher: () => Promise<T>, ttlMs = 5 * 60_000): Promise<T> {
  const hit = store.get(key) as Entry<T> | undefined;
  const now = Date.now();
  if (hit?.value !== undefined && now - hit.at < ttlMs) return Promise.resolve(hit.value);
  if (hit?.inflight) return hit.inflight;
  const inflight = fetcher().then(
    (value) => {
      store.set(key, { at: Date.now(), value });
      return value;
    },
    (err) => {
      store.delete(key);
      throw err;
    },
  );
  store.set(key, { at: hit?.at ?? 0, value: hit?.value, inflight });
  return inflight;
}

export function invalidateCache(prefix = ""): void {
  for (const k of store.keys()) if (k.startsWith(prefix)) store.delete(k);
}
