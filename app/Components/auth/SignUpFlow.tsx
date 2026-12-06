"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ChefHat, ChevronRight, UserRound } from "lucide-react";
import AuthShell from "./AuthShell";
import OtpStep from "./OtpStep";
import PhoneField from "./PhoneField";
import { LegalNote, PrimaryButton } from "./ui";
import { authErrorMessage, completeKitchenSignIn, isValidPhone, safeNext, sendOtpFor, type AuthRole, type VerifyOutcome } from "./authFlow";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";

type Step = "role" | "phone" | "otp";

export const PENDING_REFERRAL_KEY = "fb_pending_referral";

const ROLES: { role: AuthRole; icon: typeof UserRound; title: string; text: string }[] = [
  { role: "user", icon: UserRound, title: "As a user", text: "Discover verified kitchens, watch Reels and order meals." },
  { role: "kitchen", icon: ChefHat, title: "As a kitchen", text: "List your kitchen, reach customers and grow your orders." },
];

/**
 * Sign up: choose user or kitchen, then phone + OTP.
 * - kitchen -> kitchen OTP auth -> partner onboarding wizard (or dashboard if already active)
 * - user    -> customer OTP auth -> /signup/details (name, referral, location) -> /explore
 * Query helpers: `?as=user|kitchen` preselects, `?phone=` prefills, `?ref=CODE` is kept for the referral step.
 */
export default function SignUpFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const { login, status } = useCustomerAuth();

  const preselected = params.get("as") === "kitchen" ? "kitchen" : params.get("as") === "user" ? "user" : null;
  const prefill = (params.get("phone") ?? "").replace(/\D/g, "").slice(0, 10);

  const [step, setStep] = useState<Step>(preselected ? "phone" : "role");
  const [role, setRole] = useState<AuthRole>(preselected ?? "user");
  const [digits, setDigits] = useState(prefill);
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const ref = params.get("ref");
    if (ref) {
      try {
        window.sessionStorage.setItem(PENDING_REFERRAL_KEY, ref.trim().toUpperCase().slice(0, 12));
      } catch {
        /* storage blocked: the code can still be typed on the referral step */
      }
    }
  }, [params]);

  useEffect(() => {
    const next = params.get("next");
    if (status === "authenticated") router.replace(safeNext(next));
    else if (status === "pending") router.replace(next ? `/signup/details?next=${encodeURIComponent(safeNext(next))}` : "/signup/details");
  }, [status, router, params]);

  const sendCode = async () => {
    setError(null);
    setBusy(true);
    try {
      const res = await sendOtpFor(role, digits);
      setDevOtp(res.devOtp);
      setStep("otp");
    } catch (err) {
      setError(authErrorMessage(err, "Could not send the code, please try again"));
    } finally {
      setBusy(false);
    }
  };

  const onVerified = async (outcome: VerifyOutcome) => {
    if (outcome.role === "kitchen") {
      router.replace(completeKitchenSignIn(outcome.result));
      return;
    }
    const after = login(outcome.result);
    const next = params.get("next");
    router.replace(after === "pending" ? (next ? `/signup/details?next=${encodeURIComponent(safeNext(next))}` : "/signup/details") : safeNext(next));
  };

  const heading = step === "role" ? "Create your account" : step === "phone" ? (role === "kitchen" ? "Register your kitchen" : "Let's get you started") : "Enter your code";
  const sub = step === "role" ? "How do you want to use FreshBhoj?" : step === "phone" ? "Enter your phone number and we will text you a code." : undefined;

  return (
    <AuthShell
      heading={heading}
      subheading={sub}
      brandTitle={<>Your feed is now <span className="text-[#FFC21A] italic" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>your menu.</span></>}
      brandText="Join FreshBhoj to discover food through Reels, order from verified kitchens, or bring your own kitchen online."
    >
      {step === "role" ? (
        <div className="flex flex-col gap-3">
          {ROLES.map(({ role: r, icon: Icon, title, text }, i) => (
            <button
              key={r}
              type="button"
              onClick={() => { setRole(r); setStep("phone"); }}
              className="fb-rise group w-full flex items-center gap-4 text-left rounded-2xl border-2 border-slate-200 bg-white p-4 transition-all hover:border-[#12865F] hover:bg-[#EEFBF4] hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
              style={{ animationDelay: `${i * 80}ms` }}
            >
              <span className="w-12 h-12 rounded-2xl bg-[#12865F]/10 text-[#12865F] flex items-center justify-center shrink-0"><Icon size={22} /></span>
              <span className="flex-1">
                <span className="block font-extrabold text-[#0D1B1E]">{title}</span>
                <span className="block text-sm text-slate-500">{text}</span>
              </span>
              <ChevronRight size={20} className="text-slate-300 group-hover:text-[#12865F] transition-colors" />
            </button>
          ))}
          <p className="text-center text-sm text-slate-500 mt-3">
            Already have an account? <Link href={params.get("next") ? `/signin?next=${encodeURIComponent(safeNext(params.get("next")))}` : "/signin"} className="font-bold text-[#12865F] hover:underline">Sign in</Link>
          </p>
          <LegalNote />
        </div>
      ) : null}

      {step === "phone" ? (
        <form onSubmit={(e) => { e.preventDefault(); if (isValidPhone(digits) && !busy) void sendCode(); }} className="flex flex-col gap-5">
          <button type="button" onClick={() => { setStep("role"); setError(null); }} className="self-start inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] -mt-3">
            <ArrowLeft size={15} /> Signing up {role === "kitchen" ? "as a kitchen" : "as a user"}
          </button>
          <PhoneField value={digits} onChange={(d) => { setDigits(d); setError(null); }} error={error} disabled={busy} />
          <PrimaryButton type="submit" disabled={!isValidPhone(digits)} loading={busy}>Send OTP</PrimaryButton>
          <p className="text-center text-sm text-slate-500">
            Already have an account? <Link href={params.get("next") ? `/signin?next=${encodeURIComponent(safeNext(params.get("next")))}` : "/signin"} className="font-bold text-[#12865F] hover:underline">Sign in</Link>
          </p>
          <LegalNote />
        </form>
      ) : null}

      {step === "otp" ? <OtpStep role={role} digits={digits} initialDevOtp={devOtp} onVerified={onVerified} onChangeNumber={() => { setStep("phone"); setError(null); }} /> : null}
    </AuthShell>
  );
}
