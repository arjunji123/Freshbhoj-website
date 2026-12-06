"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;
const POLL_MS = 60_000;

interface Status {
  active: boolean;
  message: string | null;
  endsAt: string | null;
}

/** Reads GET /config/app-status. Returns null (= fail OPEN, never block) on any network/parse problem. */
export async function fetchMaintenance(signal?: AbortSignal): Promise<Status | null> {
  if (!BASE_URL) return null;
  try {
    const res = await fetch(`${BASE_URL}/api/v1/config/app-status`, { signal, cache: "no-store" });
    if (!res.ok) return null;
    const body = await res.json();
    const m = body?.data?.maintenance;
    if (!m || typeof m.active !== "boolean") return null;
    return { active: m.active, message: typeof m.message === "string" ? m.message : null, endsAt: typeof m.endsAt === "string" ? m.endsAt : null };
  } catch {
    return null;
  }
}

/**
 * Wraps the customer and partner areas ONLY (never the marketing site, never /admin). While the owner has maintenance on,
 * shows a friendly full-page notice instead of the app. If the status endpoint is unreachable the site stays usable.
 */
export default function MaintenanceGate({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [checking, setChecking] = useState(false);

  const check = useCallback(async (signal?: AbortSignal) => {
    const s = await fetchMaintenance(signal);
    if (!signal?.aborted) {
      setStatus(s);
    }
  }, []);
  const retry = async () => {
    setChecking(true);
    await check();
    setChecking(false);
  };

  useEffect(() => {
    const ctl = new AbortController();
    // Deferred a tick: the first status read is async anyway, and this keeps setState out of the effect body.
    const first = setTimeout(() => void check(ctl.signal), 0);
    const t = setInterval(() => void check(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      ctl.abort();
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [check]);

  if (!status?.active) return <>{children}</>;
  const back = status.endsAt ? new Date(status.endsAt) : null;
  return (
    <main role="alert" data-testid="maintenance-screen" className="flex min-h-screen flex-col items-center justify-center bg-[#F6FBF8] px-6 text-center">
      <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-[#E6F6EF] text-4xl" aria-hidden="true">🛠️</div>
      <h1 className="text-2xl font-extrabold text-[#0D1B1E] sm:text-3xl">We will be right back</h1>
      <p className="mt-3 max-w-md text-[15px] leading-relaxed text-slate-600">{status.message || "FreshBhoj is getting a quick upgrade."}</p>
      {back && !Number.isNaN(back.getTime()) && (
        <p className="mt-2 text-sm font-semibold text-[#12865F]">Expected back around {back.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
      )}
      <button
        type="button"
        onClick={() => void retry()}
        disabled={checking}
        className="mt-8 rounded-xl bg-[#12865F] px-6 py-3 text-sm font-bold text-white shadow transition hover:bg-[#0F7352] disabled:opacity-60"
      >
        {checking ? "Checking..." : "Try again"}
      </button>
      <Link href="/" className="mt-4 text-sm font-semibold text-[#12865F] underline underline-offset-2">Go to the FreshBhoj home page</Link>
    </main>
  );
}
