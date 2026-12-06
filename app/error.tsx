"use client";

import { useEffect } from "react";
import Link from "next/link";
import { reportClientError } from "../lib/sentryClient";

export default function GlobalError({ error, reset }: { error: Error; reset: () => void }) {
  useEffect(() => {
    reportClientError(error);
  }, [error]);
  return (
    <main className="min-h-screen flex flex-col items-center justify-center text-center px-6 bg-[#0D1B1E] text-white">
      <h1 className="text-3xl sm:text-4xl font-extrabold">Something went wrong</h1>
      <p className="mt-4 max-w-md text-white/70">We hit an unexpected problem. Please try again.</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={reset} className="px-6 py-3 rounded-full bg-[#FFC21A] text-[#0D1B1E] font-bold hover:brightness-95">Try again</button>
        <Link href="/" className="px-6 py-3 rounded-full border border-white/30 font-bold hover:bg-white/10">Back to home</Link>
      </div>
    </main>
  );
}
