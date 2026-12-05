"use client";

import { useState } from "react";
import { Check, Coins, Copy, Gift, Share2, Users } from "lucide-react";
import { referralApi } from "../../../lib/accountApi";
import { Card, ErrorState, Field, GRADIENT, PageHeader, PrimaryBtn, Skeleton, errMsg, inputCls, useLoad, useToast } from "../_account/ui";

const LINK_BASE = "https://freshbhoj.com/refer";

export default function ReferralPage() {
  const ref = useLoad(() => referralApi.me(), []);
  const [copied, setCopied] = useState(false);
  const [code, setCode] = useState("");
  const [redeeming, setRedeeming] = useState(false);
  const [redeemErr, setRedeemErr] = useState<string | null>(null);
  const toast = useToast();
  const d = ref.data;

  const message = d ? `Join me on FreshBhoj: verified kitchens, real nutrition numbers. Use my code ${d.code} when you sign up and we both get FreshBhoj Coins!\n${LINK_BASE}/${d.code}` : "";

  const copy = async () => {
    if (!d) return;
    try {
      await navigator.clipboard.writeText(d.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.show("Couldn't copy. Select the code and copy it manually.");
    }
  };

  const share = async () => {
    if (!d) return;
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try { await navigator.share({ text: message }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, "_blank", "noopener,noreferrer");
  };

  const redeem = async () => {
    const c = code.trim().toUpperCase();
    if (!c) return setRedeemErr("Enter a referral code.");
    setRedeeming(true); setRedeemErr(null);
    try {
      const res = await referralApi.redeem(c);
      ref.setData(res);
      setCode("");
      toast.show(`You earned ${res.coinsEarned} FreshBhoj Coins`);
    } catch (e) {
      setRedeemErr(errMsg(e, "Could not apply that code."));
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="fb-rise">
      <PageHeader title="Refer & Earn" subtitle={d ? `Share your code. You get ${d.referrerBonusCoins} FreshBhoj Coins, your friend gets ${d.refereeBonusCoins}, the moment they sign up.` : "Share your code and you both earn FreshBhoj Coins."} />
      {ref.error ? <ErrorState message={ref.error} onRetry={ref.reload} /> : (
        <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6 items-start">
          <div className="flex flex-col gap-6">
            <section aria-label="Your referral code" className="rounded-[2rem] text-white p-7 lg:p-9" style={{ background: GRADIENT }}>
              <p className="text-sm font-bold text-white/80 flex items-center gap-2"><Gift size={16} /> Your code</p>
              {ref.loading ? <Skeleton className="h-14 w-56 mt-3 !bg-white/25" /> : <p className="text-4xl lg:text-5xl font-extrabold tracking-[0.18em] mt-2 break-all">{d?.code}</p>}
              <div className="flex flex-wrap gap-3 mt-6">
                <button type="button" onClick={() => void copy()} disabled={!d} className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white text-[#0C4A38] font-extrabold hover:bg-[#EEFBF4] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                  {copied ? <><Check size={18} /> Copied</> : <><Copy size={18} /> Copy code</>}
                </button>
                <button type="button" onClick={() => void share()} disabled={!d} className="inline-flex items-center gap-2 h-12 px-6 rounded-full bg-white/15 font-bold hover:bg-white/25 disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Share2 size={18} /> Invite friends</button>
              </div>
            </section>

            <div className="grid grid-cols-2 gap-4">
              <Card className="p-5"><span className="w-11 h-11 rounded-2xl bg-[#FFF6D6] text-[#B88400] flex items-center justify-center"><Coins size={20} /></span><p className="text-sm font-bold text-slate-500 mt-3">Coins balance</p>{ref.loading ? <Skeleton className="h-8 w-16" /> : <p className="text-3xl font-extrabold text-[#0C4A38]">{d?.coinsBalance ?? 0}</p>}</Card>
              <Card className="p-5"><span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Users size={20} /></span><p className="text-sm font-bold text-slate-500 mt-3">Friends joined</p>{ref.loading ? <Skeleton className="h-8 w-16" /> : <p className="text-3xl font-extrabold text-[#0C4A38]">{d?.invitesCount ?? 0}</p>}</Card>
            </div>
          </div>

          <div className="flex flex-col gap-6">
            <Card className="p-6">
              <h2 className="font-extrabold text-lg text-[#0D1B1E] mb-4">How it works</h2>
              <ol className="flex flex-col gap-4">
                {["Share your code with a friend who hasn't tried FreshBhoj yet", "They enter it right after signing up (or skip it, no pressure)", "You both get FreshBhoj Coins toward your next healthy order"].map((t, i) => (
                  <li key={t} className="flex gap-3.5 items-start"><span className="w-8 h-8 rounded-full bg-[#12865F] text-white font-extrabold flex items-center justify-center shrink-0">{i + 1}</span><span className="text-slate-700 pt-1">{t}</span></li>
                ))}
              </ol>
            </Card>

            <Card className="p-6">
              <h2 className="font-extrabold text-lg text-[#0D1B1E] mb-1">Have a friend&apos;s code?</h2>
              {d?.hasRedeemed ? <p className="text-slate-500 flex items-center gap-2 mt-2"><Check size={18} className="text-[#12865F]" /> You&apos;ve already used a referral code.</p> : (
                <>
                  <p className="text-sm text-slate-500 mb-4">Enter it to earn {d?.refereeBonusCoins ?? ""} FreshBhoj Coins.</p>
                  <Field id="rf-code" label="Referral code" error={redeemErr ?? undefined}>
                    <input id="rf-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16))} placeholder="FRESH123" autoCapitalize="characters" className={`${inputCls} tracking-widest`} />
                  </Field>
                  <PrimaryBtn onClick={() => void redeem()} disabled={redeeming || ref.loading} className="mt-4">{redeeming ? "Applying…" : "Apply code"}</PrimaryBtn>
                </>
              )}
            </Card>
          </div>
        </div>
      )}
      {toast.node}
    </div>
  );
}
