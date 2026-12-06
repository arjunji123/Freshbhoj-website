"use client";

import { useEffect, useRef } from "react";

/**
 * Calls `fn` every `ms` while the tab is visible. Ticks are skipped while hidden (no wasted requests, battery or
 * server load), and one catch-up call runs the moment the tab becomes visible again.
 * Do NOT use this for the new-order chime (useNewOrderAlert): that one must keep polling in a background tab.
 */
export function useVisiblePolling(fn: () => void | Promise<unknown>, ms: number, enabled = true) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    if (!enabled) return;
    const run = () => {
      if (document.visibilityState === "visible") void ref.current();
    };
    const id = setInterval(run, ms);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", run);
    };
  }, [ms, enabled]);
}
