"use client";

import { useSyncExternalStore } from "react";

/** SSR-safe matchMedia (server and first hydration render report `false`). */
export function useMedia(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
/** < 768px: DataTable switches to stacked cards, FilterBar to a bottom sheet. */
export const useIsMobile = () => useMedia("(max-width: 767.98px)");
