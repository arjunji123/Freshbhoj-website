"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ChefHat, ChevronRight, UserRound, UserPlus } from "lucide-react";
import AuthShell from "./AuthShell";
import OtpStep from "./OtpStep";
import PhoneField from "./PhoneField";
import { LegalNote, PrimaryButton, SecondaryButton } from "./ui";
import { authErrorMessage, completeKitchenSignIn, isValidPhone, safeNext, sendOtpFor, type AuthRole, type VerifyOutcome } from "./authFlow";
import { customerAuthApi, CustomerApiError } from "../../../lib/customerApi";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";

type Step = "phone" | "choose" | "none" | "otp";

/**
 * One phone field. `POST /auth/identify` says whether the number belongs to a user,
 * a kitchen or both; we then run the matching OTP login (asking which one if both).
 */
export default function SignInFlow() {
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get("next");
  const { login, status } = useCustomerAuth();

  const [step, setStep] = useState<Step>("phone");
  const [digits, setDigits] = useState("");
  const [role, setRole] = useState<AuthRole>("user");
  const [devOtp, setDevOtp] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Already signed in as a customer: nothing to do here.
  useEffect(() => {
    if (status === "authenticated") router.replace(safeNext(next));
    else if (status === "pending") router.replace(next ? `/signup/details?next=${encodeURIComponent(safeNext(next))}` : "/signup/details");
  }, [status, next, router]);

  const startOtp = async (r: AuthRole) => {
    setError(null);
    setBusy(true);
    try {
      const res = await sendOtpFor(r, digits);
      setRole(r);
      setDevOtp(res.devOtp);
      setStep("otp");
    } catch (err) {
      setError(authErrorMessage(err, "Could not send the code, please try again"));
      // Keep the user on the screen they were on.
    } finally {
      setBusy(false);
    }
  };

  const identify = async () => {
    setError(null);
    setBusy(true);
    try {
      const { isUser, isKitchen } = await customerAuthApi.identify(digits);
      if (isUser && isKitchen) setStep("choose");
      else if (!isUser && !isKitchen) setStep("none");
      else {
        setBusy(false);
        await startOtp(isKitchen ? "kitchen" : "user");
      }
    } catch (err) {
      // identify may not be deployed yet / network down: stay on the phone field with a clear message.
      if (err instanceof CustomerApiError && (err.status === 0 || err.status >= 500 || err.status === 404)) {
        setError("We couldn't check that number right now. Please try again in a moment.");
      } else {
        setError(authErrorMessage(err, "We couldn't check that number. Please try again."));
      }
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
    router.replace(after === "pending" ? (next ? `/signup/details?next=${encodeURIComponent(safeNext(next))}` : "/signup/details") : safeNext(next));
  };

  const reset = () => {
    setStep("phone");
    setError(null);
  };

  const heading =
    step === "otp" ? "Enter your code" : step === "choose" ? "Which account?" : step === "none" ? "No account yet" : (
      <>Welcome <span className="italic text-[#12865F]" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>back</span></>
    );
  const sub =
    step === "phone" ? "Sign in with just your phone number." : step === "choose" ? `+91 ${digits} is both a user and a kitchen account.` : undefined;

  return (
    <AuthShell
      heading={heading}
      subheading={sub}
      brandTitle={<>Good food, <span className="text-[#FFC21A] italic" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>one tap away.</span></>}
      brandText="Sign in to pick up where you left off: your orders, favourites, wallet and kitchens you follow."
    >
      {step === "phone" ? (
        <form onSubmit={(e) => { e.preventDefault(); if (isValidPhone(digits) && !busy) void identify(); }} className="flex flex-col gap-5">
          <PhoneField value={digits} onChange={(d) => { setDigits(d); setError(null); }} error={error} disabled={busy} />
          <PrimaryButton type="submit" disabled={!isValidPhone(digits)} loading={busy}>Continue</PrimaryButton>
          <p className="text-center text-sm text-slate-500">
            New to FreshBhoj? <Link href={next ? `/signup?next=${encodeURIComponent(safeNext(next))}` : "/signup"} className="font-bold text-[#12865F] hover:underline">Sign up</Link>
          </p>
        </form>
      ) : null}

      {step === "choose" ? (
        <div className="flex flex-col gap-3">
          <ChoiceCard icon={UserRound} title="Sign in as a user" text="Order food, track meals, manage your wallet." disabled={busy} onClick={() => void startOtp("user")} />
          <ChoiceCard icon={ChefHat} title="Sign in as a kitchen" text="Open your partner dashboard." disabled={busy} onClick={() => void startOtp("kitchen")} />
          {error ? <p role="alert" className="text-sm font-semibold text-red-600">{error}</p> : null}
          <button type="button" onClick={reset} className="text-sm font-bold text-[#12865F] hover:underline mt-1">Use a different number</button>
        </div>
      ) : null}

      {step === "none" ? (
        <div className="flex flex-col gap-4" role="status">
          <p className="text-slate-600 leading-relaxed">
            We couldn&apos;t find an account for <span className="font-bold text-[#0D1B1E]">+91 {digits}</span>. It only takes a minute to create one.
          </p>
          <Link href={`/signup?phone=${digits}${next ? `&next=${encodeURIComponent(safeNext(next))}` : ""}`} className="w-full">
            <span className="w-full py-4 rounded-2xl text-white font-bold text-lg flex items-center justify-center gap-2 shadow-[0_20px_40px_-12px_rgba(18,134,95,0.55)] hover:scale-[1.01] transition-transform" style={{ background: "linear-gradient(135deg,#2BBE82,#12865F 55%,#0C4A38)" }}>
              <UserPlus size={20} /> Sign up
            </span>
          </Link>
          <SecondaryButton type="button" onClick={reset}>Try another number</SecondaryButton>
        </div>
      ) : null}

      {step === "otp" ? <OtpStep role={role} digits={digits} initialDevOtp={devOtp} onVerified={onVerified} onChangeNumber={reset} /> : null}

      {step !== "otp" ? <LegalNote /> : null}
    </AuthShell>
  );
}

function ChoiceCard({ icon: Icon, title, text, onClick, disabled }: { icon: typeof UserRound; title: string; text: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group w-full flex items-center gap-4 text-left rounded-2xl border-2 border-slate-200 bg-white p-4 transition-all hover:border-[#12865F] hover:bg-[#EEFBF4] hover:-translate-y-0.5 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
    >
      <span className="w-12 h-12 rounded-2xl bg-[#12865F]/10 text-[#12865F] flex items-center justify-center shrink-0"><Icon size={22} /></span>
      <span className="flex-1">
        <span className="block font-extrabold text-[#0D1B1E]">{title}</span>
        <span className="block text-sm text-slate-500">{text}</span>
      </span>
      <ChevronRight size={20} className="text-slate-300 group-hover:text-[#12865F] transition-colors" />
    </button>
  );
}
