"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { kitchenOrdersApi } from "./kitchenApi";
import type { KitchenOrderCard } from "./types";

export const ORDER_ALERT_POLL_MS = 15_000;
export const ORDER_SOUND_KEY = "fb_partner_order_sound_muted";

/** Reads the remembered mute choice (default: sound on). */
export function readMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(ORDER_SOUND_KEY) === "1";
  } catch {
    return false;
  }
}

/** Two short rising tones. Browsers only allow audio after a user gesture, so the context is created lazily and quietly skipped when locked. */
function playChime(ctx: AudioContext) {
  const now = ctx.currentTime;
  [[880, 0], [1175, 0.18]].forEach(([freq, offset]) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.25, now + offset + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.28);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.3);
  });
}

/**
 * Polls the kitchen's live orders and alerts when a NEW order is placed: chime (unless muted), a visible
 * count + banner, and a flashing tab title until the partner comes back to the tab or dismisses it.
 * The very first poll only records what is already there (no alert for orders that existed before).
 */
export function useNewOrderAlert(enabled: boolean) {
  const [placedCount, setPlacedCount] = useState(0);
  const [latest, setLatest] = useState<KitchenOrderCard | null>(null);
  const [muted, setMutedState] = useState(false);
  const [soundReady, setSoundReady] = useState(false);
  const seen = useRef<Set<string> | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const mutedRef = useRef(false);
  const baseTitle = useRef<string>("");
  const flashTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    const m = readMuted();
    mutedRef.current = m;
    setMutedState(m);
  }, []);

  // Browsers require a gesture before audio can start: unlock on the first interaction anywhere.
  useEffect(() => {
    if (!enabled) return;
    const unlock = () => {
      try {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        ctxRef.current ??= new Ctor();
        void ctxRef.current.resume().then(() => setSoundReady(ctxRef.current?.state === "running"));
      } catch {
        /* audio is optional */
      }
    };
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [enabled]);

  const stopFlash = useCallback(() => {
    if (flashTimer.current) clearInterval(flashTimer.current);
    flashTimer.current = null;
    if (baseTitle.current) document.title = baseTitle.current;
  }, []);

  const startFlash = useCallback((count: number) => {
    if (flashTimer.current) return;
    baseTitle.current = document.title.replace(/^\(\d+\) New order! \| /, "");
    let on = false;
    flashTimer.current = setInterval(() => {
      on = !on;
      document.title = on ? `(${count}) New order! | ${baseTitle.current}` : baseTitle.current;
    }, 1000);
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") stopFlash();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", stopFlash);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", stopFlash);
      stopFlash();
    };
  }, [stopFlash]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const orders = await kitchenOrdersApi.incoming();
        if (cancelled) return;
        const placed = orders.filter((o) => o.status === "PLACED");
        setPlacedCount(placed.length);
        const known = seen.current;
        seen.current = new Set(orders.map((o) => o.id));
        if (!known) return; // first poll: just remember
        const fresh = placed.filter((o) => !known.has(o.id));
        if (fresh.length === 0) return;
        setLatest(fresh[0]);
        if (!mutedRef.current && ctxRef.current?.state === "running") playChime(ctxRef.current);
        if (document.visibilityState === "hidden" || !document.hasFocus()) startFlash(placed.length);
      } catch {
        /* transient network errors must never break the shell; the next tick retries */
      }
    };
    void tick();
    const id = setInterval(tick, ORDER_ALERT_POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [enabled, startFlash]);

  const setMuted = useCallback((value: boolean) => {
    mutedRef.current = value;
    setMutedState(value);
    try {
      window.localStorage.setItem(ORDER_SOUND_KEY, value ? "1" : "0");
    } catch {
      /* storage may be unavailable */
    }
    // The click that toggles this is a user gesture: use it to unlock audio and confirm with a chime.
    if (!value) {
      try {
        const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (Ctor) {
          ctxRef.current ??= new Ctor();
          void ctxRef.current.resume().then(() => {
            setSoundReady(true);
            if (ctxRef.current) playChime(ctxRef.current);
          });
        }
      } catch {
        /* ignore */
      }
    }
  }, []);

  const dismiss = useCallback(() => {
    setLatest(null);
    stopFlash();
  }, [stopFlash]);

  return { placedCount, latest, muted, setMuted, soundReady, dismiss };
}
