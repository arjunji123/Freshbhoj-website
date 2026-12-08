"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageCircle, ShieldAlert } from "lucide-react";
import { getSuspensionInfo, markSuspended, type SuspensionInfo } from "../../../lib/kitchenApi";
import { Button } from "../components/ui";
import BrandLogo from "../../Components/BrandLogo";

/** Shown when the backend refuses a kitchen session because an admin suspended the account. */
export default function SuspendedPage() {
  const [info, setInfo] = useState<SuspensionInfo | null>(null);
  // Read once on mount (kept in state across the dev-only effect re-run) - the admin's reason and support contacts.
  useEffect(() => {
    // sessionStorage is client-only; reading it in an effect keeps server and client markup identical (no hydration mismatch).
    // Never overwrite with null: React strict mode re-runs this after the unmount cleanup below has cleared storage.
    const saved = getSuspensionInfo();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved) setInfo(saved);
  }, []);
  // Leaving this screen (e.g. to sign in again) must not keep redirecting back here.
  useEffect(() => () => markSuspended(false), []);

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F3F8F8] font-sans px-6 py-12">
      <div className="max-w-md w-full text-center">
        <BrandLogo variant="color" className="w-[150px] mx-auto mb-8" />
        <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-6">
          <ShieldAlert size={28} className="text-red-500" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 mb-2">
          {info?.kitchenName ? `${info.kitchenName} is suspended` : "Your kitchen account is suspended"}
        </h1>
        {info?.reason ? (
          <div data-testid="suspension-reason" className="rounded-2xl border border-red-100 bg-red-50 px-4 py-3 text-left mb-4">
            <p className="text-[11px] font-extrabold uppercase tracking-wide text-red-600 mb-1">Reason from FreshBhoj</p>
            <p className="text-sm text-slate-800 whitespace-pre-wrap break-words">{info.reason}</p>
          </div>
        ) : null}
        <p className="text-sm text-slate-500 mb-8">
          Your kitchen is hidden from customers and you can&apos;t take orders for now. If you think this is a mistake, or you want to
          know what to fix, contact our support team and we will help you get back online.
        </p>
        <Link href="/contact-us" className="flex items-center justify-center gap-3 rounded-2xl bg-white p-4 shadow-sm text-sm font-bold text-slate-800 mb-8">
          <MessageCircle size={18} className="text-[#12865F]" /> Contact us
        </Link>
        <Link href="/signin">
          <Button variant="outline">Back to sign in</Button>
        </Link>
      </div>
    </div>
  );
}
