"use client";

import { useCallback, useEffect, useState } from "react";

/** Seconds-remaining counter for "Resend OTP in 28s". `start()` restarts it. */
export function useCountdown(initial = 0) {
  const [seconds, setSeconds] = useState(initial);
  useEffect(() => {
    if (seconds <= 0) return;
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds]);
  const start = useCallback((s: number) => setSeconds(s), []);
  return { seconds, start };
}
