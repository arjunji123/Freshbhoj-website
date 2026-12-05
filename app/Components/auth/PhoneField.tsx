"use client";

import { BadgeCheck, Smartphone } from "lucide-react";
import { isValidPhone } from "./authFlow";

export default function PhoneField({
  value,
  onChange,
  error,
  disabled,
  autoFocus = true,
}: {
  value: string;
  onChange: (digits: string) => void;
  error?: string | null;
  disabled?: boolean;
  autoFocus?: boolean;
}) {
  return (
    <div>
      <label htmlFor="auth-phone" className="block text-xs font-bold uppercase tracking-widest text-[#0D1B1E] mb-3 ml-1">
        Phone number
      </label>
      <div
        className={`flex items-center rounded-2xl bg-white border-2 transition-all focus-within:border-[#12865F] focus-within:ring-4 focus-within:ring-[#12865F]/10 ${
          error ? "border-red-300" : "border-slate-200"
        }`}
      >
        <span className="flex items-center gap-1.5 sm:gap-2 pl-3 sm:pl-4 pr-2.5 sm:pr-3 py-4 border-r border-slate-200 font-bold text-[#0D1B1E]">
          <Smartphone size={18} className="hidden min-[360px]:block text-[#12865F]" aria-hidden /> +91
        </span>
        <input
          id="auth-phone"
          type="tel"
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 10))}
          placeholder="98765 43210"
          inputMode="numeric"
          autoComplete="tel-national"
          autoFocus={autoFocus}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "auth-phone-error" : undefined}
          className="flex-1 min-w-0 px-3 sm:px-4 py-4 text-base sm:text-lg font-semibold sm:tracking-wide bg-transparent outline-none placeholder:text-slate-300 placeholder:font-medium disabled:opacity-60"
        />
        {isValidPhone(value) ? <BadgeCheck size={20} className="text-[#12865F] mr-3 sm:mr-4 shrink-0" aria-hidden /> : null}
      </div>
      <p id="auth-phone-error" role="alert" aria-live="polite" className={error ? "text-sm font-semibold text-red-600 mt-2 ml-1" : "sr-only"}>
        {error ?? ""}
      </p>
    </div>
  );
}
