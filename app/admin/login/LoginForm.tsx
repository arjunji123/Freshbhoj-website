"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, KeyRound, Lock, ShieldCheck, TimerReset } from "lucide-react";
import BrandLogo from "../../Components/BrandLogo";
import { AdminApiError } from "../../../lib/admin/adminApi";
import { useAdminAuth } from "../../../lib/admin/AdminAuthProvider";
import { Button } from "../_ui/Button";
import { FormField, Input } from "../_ui/Form";

type Problem = { kind: "invalid" | "rate" | "config" | "network" | "other"; message: string };

function safeNext(raw: string | null): string {
  return raw && raw.startsWith("/admin") && !raw.startsWith("//") && !raw.startsWith("/admin/login") ? raw : "/admin";
}
function fmtWait(s: number) {
  const m = Math.floor(s / 60);
  return m > 0 ? `${m}:${String(s % 60).padStart(2, "0")}` : `${s}s`;
}

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { status, login } = useAdminAuth();
  const next = safeNext(params.get("next"));
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [until, setUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (status === "authenticated") router.replace(next);
  }, [status, next, router]);

  // Live countdown while rate limited.
  useEffect(() => {
    if (!until) return;
    const t = setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= until) {
        setUntil(null);
        setProblem(null);
      }
    }, 500);
    return () => clearInterval(t);
  }, [until]);

  const wait = until ? Math.max(0, Math.ceil((until - now) / 1000)) : 0;
  const locked = wait > 0;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = code.trim();
    if (!value || busy || locked) return;
    setBusy(true);
    setProblem(null);
    try {
      await login(value);
      router.replace(next);
    } catch (err) {
      setBusy(false);
      if (err instanceof AdminApiError) {
        if (err.status === 429) {
          const secs = err.retryAfterSeconds ?? 60;
          setNow(Date.now());
          setUntil(Date.now() + secs * 1000);
          setProblem({ kind: "rate", message: "Too many attempts." });
        } else if (err.status === 503 || err.code === "ADMIN_NOT_CONFIGURED") setProblem({ kind: "config", message: "Admin access is not configured on the server yet. Set the access code in the backend environment, then try again." });
        else if (err.status === 401) setProblem({ kind: "invalid", message: "That access code is not correct. Check it and try again." });
        else if (err.isNetworkError) setProblem({ kind: "network", message: err.message });
        else setProblem({ kind: "other", message: err.message });
      } else setProblem({ kind: "other", message: "Something went wrong. Please try again." });
    }
  };

  const rate = problem?.kind === "rate";
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-[linear-gradient(160deg,#12865F_0%,#0C4A38_100%)] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[#2BBE82]/25 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-[#2BBE82]/15 blur-3xl" aria-hidden />
        <BrandLogo variant="white" className="relative w-[150px]" />
        <div className="relative max-w-[420px]">
          <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-white/12 ring-1 ring-white/20">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <h1 className="text-[34px] font-bold leading-[1.15] tracking-tight">Run FreshBhoj with a clear head.</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-white/75">Kitchens, orders, money and support in one calm place. Owner and staff access only.</p>
        </div>
        <p className="relative text-[12.5px] text-white/55">Private area. Activity here is recorded.</p>
      </aside>

      {/* Form */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="adm-rise w-full max-w-[420px]">
          <div className="mb-8 lg:hidden">
            <BrandLogo variant="color" className="w-[128px]" />
          </div>
          <div className="adm-card p-6 shadow-[0_12px_40px_rgba(15,31,26,.06)] sm:p-8">
            <div className="mb-6">
              <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-[#E6F6EF] text-[#12865F]">
                <KeyRound className="h-5 w-5" />
              </div>
              <h2 className="text-[22px] font-bold tracking-tight text-[#0F1F1A]">Admin sign in</h2>
              <p className="mt-1 text-[13.5px] text-[#5B6B65]">Enter your owner or staff access code to open the admin panel.</p>
            </div>

            <form onSubmit={submit} noValidate className="flex flex-col gap-4">
              <FormField label="Access code" error={problem?.kind === "invalid" ? problem.message : null}>
                {({ id, describedBy, invalid }) => (
                  <Input
                    id={id}
                    name="admin-access-code"
                    type={show ? "text" : "password"}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    autoFocus
                    autoComplete="off"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                    enterKeyHint="go"
                    placeholder="Paste or type your code"
                    invalid={invalid}
                    aria-describedby={describedBy}
                    disabled={busy}
                    leftIcon={<Lock />}
                    className="!h-11 font-mono tracking-wide"
                    rightSlot={
                      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide access code" : "Show access code"} aria-pressed={show} className="grid h-8 w-8 place-items-center rounded-md text-[#8A9791] transition hover:bg-[#EEF3F1] hover:text-[#0F1F1A]">
                        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    }
                  />
                )}
              </FormField>

              {problem && problem.kind !== "invalid" && (
                <div role="alert" className={`adm-fade flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[13px] ${rate ? "border-[#F5DDA0] bg-[#FFF8E6] text-[#7A5200]" : "border-[#F5C9C9] bg-[#FDF1F1] text-[#A52A2A]"}`}>
                  {rate ? <TimerReset className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}
                  <div>
                    {rate ? (
                      <>
                        <p className="font-semibold">{problem.message}</p>
                        <p className="mt-0.5">{locked ? <>You can try again in <span className="font-bold tabular-nums">{fmtWait(wait)}</span>.</> : "You can try again now."}</p>
                      </>
                    ) : (
                      <p>{problem.message}</p>
                    )}
                  </div>
                </div>
              )}

              <Button type="submit" variant="primary" size="lg" fullWidth loading={busy} disabled={!code.trim() || locked} rightIcon={<ArrowRight className="h-4 w-4" />}>
                {locked ? `Try again in ${fmtWait(wait)}` : "Continue"}
              </Button>
            </form>
          </div>
          <p className="mt-5 text-center text-[12.5px] text-[#8A9791]">FreshBhoj admin. Not the customer or kitchen sign in.</p>
        </div>
      </main>
    </div>
  );
}
