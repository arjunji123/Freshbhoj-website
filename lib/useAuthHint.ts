"use client";

import { useMemo, useSyncExternalStore } from "react";
import { customerSession } from "./customerApi";

const KITCHEN_TOKENS_KEY = "fb_kitchen_tokens";

export interface AuthHint {
  kind: "customer" | "kitchen" | null;
  /** First name / initial source for the avatar (customer only). */
  name: string | null;
  image: string | null;
}

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(customerSession.KEYS.event, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(customerSession.KEYS.event, cb);
  };
}

function snapshot(): string {
  const c = window.localStorage.getItem(customerSession.KEYS.tokens) ? "c" : "";
  const k = window.localStorage.getItem(KITCHEN_TOKENS_KEY) ? "k" : "";
  return `${c}${k}|${window.localStorage.getItem(customerSession.KEYS.user) ?? ""}`;
}

/**
 * Cheap, network-free "is somebody signed in" read for pages that have no auth
 * provider need (marketing header). Server render and first paint return `null` kind.
 * A customer session wins over a kitchen one when both exist.
 */
export function useAuthHint(): AuthHint {
  const raw = useSyncExternalStore(subscribe, snapshot, () => "|");
  return useMemo(() => {
    const [flags, userJson] = [raw.slice(0, raw.indexOf("|")), raw.slice(raw.indexOf("|") + 1)];
    let name: string | null = null;
    let image: string | null = null;
    if (userJson) {
      try {
        const u = JSON.parse(userJson) as { fullName?: string | null; profileImage?: string | null };
        name = u.fullName ?? null;
        image = u.profileImage ?? null;
      } catch {
        /* ignore corrupt snapshot */
      }
    }
    const kind = flags.includes("c") ? "customer" : flags.includes("k") ? "kitchen" : null;
    return { kind, name, image };
  }, [raw]);
}
