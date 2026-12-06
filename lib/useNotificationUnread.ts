"use client";

import { useEffect, useSyncExternalStore } from "react";
import { notificationsApi } from "./accountApi";
import { useCustomerAuth } from "./CustomerAuthProvider";

/** Tiny shared store for the unread-notification total so the top-bar bell and /notifications agree. */
let total = 0;
const listeners = new Set<() => void>();

export function setUnreadTotal(n: number) {
  const next = Math.max(0, n);
  if (next === total) return;
  total = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Bell badge count. Fetches once when a signed-in customer's shell mounts. */
export function useNotificationUnread(): number {
  const { isSignedIn } = useCustomerAuth();
  useEffect(() => {
    if (!isSignedIn) return;
    let alive = true;
    const refresh = () => notificationsApi.unreadCount().then((r) => alive && setUnreadTotal(r.unreadCount)).catch(() => undefined);
    void refresh();
    // New broadcasts / order updates should reach the bell without a reload: poll gently while the tab is visible.
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 60_000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [isSignedIn]);
  return useSyncExternalStore(subscribe, () => total, () => 0);
}
