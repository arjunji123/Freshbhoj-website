"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";

export const PRIMARY_GRADIENT = "linear-gradient(135deg,#2BBE82,#12865F 55%,#0C4A38)";

export function PrimaryButton({
  children,
  loading = false,
  className = "",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={props.disabled || loading}
      aria-busy={loading || undefined}
      className={`w-full py-4 rounded-2xl text-white font-bold text-lg flex items-center justify-center gap-2 shadow-[0_20px_40px_-12px_rgba(18,134,95,0.55)] transition-all enabled:hover:scale-[1.01] enabled:active:scale-[0.99] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${className}`}
      style={{ background: PRIMARY_GRADIENT }}
    >
      {loading ? <Loader2 size={20} className="animate-spin" aria-hidden /> : null}
      {children}
    </button>
  );
}

export function SecondaryButton({ children, className = "", ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`w-full py-4 rounded-2xl border-2 border-slate-200 bg-white text-[#0D1B1E] font-bold text-base flex items-center justify-center gap-2 transition-all hover:border-[#12865F]/50 hover:bg-[#EEFBF4] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${className}`}
    >
      {children}
    </button>
  );
}

export function LegalNote() {
  return (
    <p className="text-xs text-slate-500 leading-relaxed text-center mt-6">
      By continuing, you agree to our{" "}
      <Link href="/terms-of-service" className="font-bold text-[#12865F] hover:underline">Terms</Link> and{" "}
      <Link href="/privacy-policy" className="font-bold text-[#12865F] hover:underline">Privacy Policy</Link>.
    </p>
  );
}
