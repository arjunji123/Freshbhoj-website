"use client";

import { useEffect, useRef, useState, type ComponentType } from "react";
import { BHOJU_OPEN_EVENT } from "../../lib/bhoju";

/**
 * The Bhoju chat widget (voice, markdown-ish chat, 3D stage) is not needed to paint any page, so it is code-split out of the
 * root layout and fetched once the browser is idle (or immediately when something asks it to open).
 */
export default function LazyBhoju() {
  const [Widget, setWidget] = useState<ComponentType | null>(null);
  const loaded = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const load = () => import("./bhoju_widget").then((m) => { loaded.current = true; if (!cancelled) setWidget(() => m.default); });
    const hasIdle = "requestIdleCallback" in window;
    const handle = hasIdle ? window.requestIdleCallback(() => void load(), { timeout: 4000 }) : window.setTimeout(() => void load(), 2500);
    // An "open Bhoju" request before the widget exists: load it, then replay the request once it is mounted.
    const early = () => {
      if (loaded.current) return;
      void load().then(() => setTimeout(() => window.dispatchEvent(new Event(BHOJU_OPEN_EVENT)), 50));
    };
    window.addEventListener(BHOJU_OPEN_EVENT, early, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener(BHOJU_OPEN_EVENT, early);
      if (hasIdle) window.cancelIdleCallback(handle);
      else clearTimeout(handle);
    };
  }, []);

  return Widget ? <Widget /> : null;
}
