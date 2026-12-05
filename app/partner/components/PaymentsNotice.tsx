"use client";

import { useEffect, useState } from "react";
import { Info } from "lucide-react";
import { getPublicConfig } from "../../../lib/publicApi";

let cached: Promise<boolean | null> | null = null;

/**
 * Whether the server currently accepts payments (GET /config/pricing).
 * `null` while loading or if the config could not be read: callers should then
 * leave actions enabled, because the server still refuses with PAYMENTS_DISABLED
 * and every call site handles that error.
 */
export function usePaymentsEnabled(): boolean | null {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (!cached) {
      cached = getPublicConfig().then((c) => (c ? c.paymentsEnabled : null));
      cached.then((v) => {
        if (v === null) cached = null; // do not cache a failure
      });
    }
    cached.then((v) => {
      if (!cancelled) setEnabled(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return enabled;
}

export function PaymentsDisabledNotice({ what = "Online payments", className = "" }: { what?: string; className?: string }) {
  return (
    <div className={`rounded-2xl bg-amber-50 border border-amber-100 p-4 flex items-start gap-3 ${className}`}>
      <Info className="text-amber-500 mt-0.5 shrink-0" size={16} />
      <p className="text-xs font-semibold text-amber-700">
        {what} will be available soon. We will tell you here as soon as it is switched on.
      </p>
    </div>
  );
}

export const PAYMENTS_DISABLED_MESSAGE = "Online payments are not available yet. Please try again once they are switched on.";
