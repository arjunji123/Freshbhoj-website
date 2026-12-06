"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Mail, MessageCircle, ShieldAlert } from "lucide-react";
import { markSuspended } from "../../../lib/kitchenApi";
import { Button } from "../components/ui";
import BrandLogo from "../../Components/BrandLogo";

/** Shown when the backend refuses a kitchen session because an admin suspended the account. */
export default function SuspendedPage() {
  // Leaving this screen (e.g. to sign in again) must not keep redirecting back here.
  useEffect(() => () => markSuspended(false), []);

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F3F8F8] font-sans px-6 py-12">
      <div className="max-w-md w-full text-center">
        <BrandLogo variant="color" className="w-[150px] mx-auto mb-8" />
        <div className="w-16 h-16 rounded-2xl bg-red-50 flex items-center justify-center mx-auto mb-6">
          <ShieldAlert size={28} className="text-red-500" />
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 mb-2">Your kitchen account is suspended</h1>
        <p className="text-sm text-slate-500 mb-8">
          Your kitchen is hidden from customers and you can&apos;t take orders for now. If you think this is a mistake, or you want to
          know what to fix, contact our support team and we will help you get back online.
        </p>
        <div className="flex flex-col gap-3 mb-8 text-left">
          <a
            href="https://wa.me/918058318556"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm text-sm font-bold text-slate-800"
          >
            <MessageCircle size={18} className="text-[#12865F]" /> WhatsApp us on +91 80583 18556
          </a>
          <a href="mailto:support@freshbhoj.com" className="flex items-center gap-3 rounded-2xl bg-white p-4 shadow-sm text-sm font-bold text-slate-800">
            <Mail size={18} className="text-[#12865F]" /> support@freshbhoj.com
          </a>
        </div>
        <Link href="/signin">
          <Button variant="outline">Back to sign in</Button>
        </Link>
      </div>
    </div>
  );
}
