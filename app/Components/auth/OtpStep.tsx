"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ApiError } from "../../../lib/kitchenApi";
import { authErrorMessage, sendOtpFor, verifyOtpFor, type AuthRole, type VerifyOutcome } from "./authFlow";
import OtpInput from "./OtpInput";
import { PrimaryButton } from "./ui";
import { useCountdown } from "./useCountdown";

const RESEND_SECONDS = 30;

/**
 * Enter-the-code step shared by sign in and sign up. The first code is sent by the
 * caller (so it can show its own errors on the phone step); `initialDevOtp` is
 * whatever that call returned. Resend always goes to the same phone and role.
 */
export default function OtpStep({
  role,
  digits,
  initialDevOtp,
  onVerified,
  onChangeNumber,
}: {
  role: AuthRole;
  digits: string;
  initialDevOtp?: string;
  onVerified: (outcome: VerifyOutcome) => void | Promise<void>;
  onChangeNumber: () => void;
}) {
  const router = useRouter();
  const [otp, setOtp] = useState("");
  const [resetKey, setResetKey] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState(initialDevOtp ?? null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const { seconds, start } = useCountdown(RESEND_SECONDS);
  const busy = useRef(false);

  useEffect(() => {
    setDevOtp(initialDevOtp ?? null);
  }, [initialDevOtp]);

  const verify = async (code: string) => {
    if (busy.current || code.length < 6) return;
    busy.current = true;
    setError(null);
    setInfo(null);
    setIsVerifying(true);
    try {
      const outcome = await verifyOtpFor(role, digits, code);
      await onVerified(outcome);
    } catch (err) {
      // A suspended kitchen partner: show the dedicated screen with the admin's reason, not a bare error.
      if (err instanceof ApiError && err.code === "ACCOUNT_SUSPENDED") {
        router.replace("/partner/suspended");
        return;
      }
      setError(authErrorMessage(err, "That code didn't work, please try again"));
      setOtp("");
      setResetKey((k) => k + 1);
    } finally {
      busy.current = false;
      setIsVerifying(false);
    }
  };

  const resend = async () => {
    setError(null);
    setInfo(null);
    setIsResending(true);
    try {
      const res = await sendOtpFor(role, digits);
      setDevOtp(res.devOtp ?? null);
      setOtp("");
      setResetKey((k) => k + 1);
      start(RESEND_SECONDS);
      setInfo("A new code is on its way.");
    } catch (err) {
      setError(authErrorMessage(err, "Could not resend the code, please try again"));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void verify(otp);
      }}
      className="flex flex-col gap-5"
    >
      <p className="text-slate-500 -mt-3">
        We sent a code to <span className="font-bold text-[#0D1B1E]">+91 {digits}</span>.{" "}
        <button type="button" onClick={onChangeNumber} className="text-[#12865F] font-bold hover:underline">
          Change
        </button>
      </p>
      {devOtp ? <p className="text-xs text-amber-600 font-semibold -mt-3">Dev mode OTP: {devOtp}</p> : null}

      <div>
        <OtpInput key={resetKey} value={otp} onChange={setOtp} onComplete={verify} hasError={Boolean(error)} disabled={isVerifying} describedBy="otp-feedback" />
        <p id="otp-feedback" role="alert" aria-live="polite" className={error ? "text-sm font-semibold text-red-600 mt-3 ml-1" : info ? "text-sm font-semibold text-[#12865F] mt-3 ml-1" : "sr-only"}>
          {error ?? info ?? ""}
        </p>
      </div>

      <PrimaryButton type="submit" disabled={otp.length < 6} loading={isVerifying}>
        Verify and continue
      </PrimaryButton>

      <button
        type="button"
        onClick={resend}
        disabled={seconds > 0 || isResending || isVerifying}
        className="text-sm font-bold text-[#12865F] hover:underline disabled:text-slate-400 disabled:no-underline"
      >
        {isResending ? "Sending…" : seconds > 0 ? `Resend OTP in ${seconds}s` : "Resend OTP"}
      </button>
    </form>
  );
}
