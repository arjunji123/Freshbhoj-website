"use client";

import { useState } from "react";
import type { ReferralFriend } from "../../../lib/accountTypes";
import { Check, Coins, Copy, Gift, Share2, Users } from "lucide-react";
import { referralApi } from "../../../lib/accountApi";
import { Card, EmptyState, ErrorState, Field, GRADIENT, LoadMore, PageHeader, PrimaryBtn, Skeleton, SkeletonList, errMsg, inputCls, useLoad, usePaged, useToast } from "../_account/ui";

const LINK_BASE = "https://freshbhoj.com/refer";

function FriendsHistory() {
  const [totals, setTotals] = useState<{ friendsJoined: number; totalCoinsEarned: number } | null>(null);
  const list = usePaged(async (page) => {
    const r = await referralApi.history(page, 20);
    setTotals(r.totals);
    return r;
  }, []);
  const date = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  return (
    <section aria-label="Your friends" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <h2 className="font-extrabold text-lg sm:text-xl tracking-tight text-[#0D1B1E]">Your friends</h2>
        {totals ? (
          <p className="text-sm font-bold text-slate-500">
            {totals.friendsJoined} {totals.friendsJoined === 1 ? "friend" : "friends"} joined · <span className="text-[#B88400]">{totals.totalCoinsEarned} coins earned</span>
          </p>
        ) : null}
      </div>
      {list.loading ? <SkeletonList rows={3} /> : list.error && !list.items.length ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.items.length ? (
        <EmptyState icon={Users} title="No friends yet" text="When a friend joins with your code, they will show up here along with the coins you earned." />
      ) : (
        <>
          <Card className="overflow-hidden">
            {list.items.map((f: ReferralFriend) => (
              <div key={f.id} className="flex items-center gap-4 px-5 py-4 border-b border-slate-100 last:border-0">
                <span className="w-11 h-11 rounded-full bg-[#EEFBF4] text-[#12865F] font-extrabold flex items-center justify-center shrink-0">{(f.name || "?").trim().charAt(0).toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#0D1B1E] truncate">{f.name}</p>
                  <p className="text-xs text-slate-400 mt-0.5">Joined {date(f.joinedAt)}{f.status === "REWARDED" && f.rewardedAt ? ` · Rewarded ${date(f.rewardedAt)}` : ""}</p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-extrabold ${f.status === "REWARDED" ? "bg-[#EEFBF4] text-[#0C4A38]" : "bg-slate-100 text-slate-600"}`}>{f.status === "REWARDED" ? "Rewarded" : "Joined"}</span>
                  {f.coinsEarned > 0 ? <p className="text-sm font-extrabold text-[#B88400] mt-1">+{f.coinsEarned} coins</p> : null}
                </div>
              </div>
            ))}
          </Card>
          <LoadMore hasMore={list.hasMore} loading={list.more} onClick={() => void list.loadMore()} />
        </>
      )}
    </section>
  );
}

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
        <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-6 lg:gap-8 items-start">
          <div className="flex flex-col gap-6">
            <section aria-label="Your referral code" className="relative overflow-hidden rounded-3xl text-white p-6 sm:p-9 text-center sm:text-left" style={{ background: GRADIENT }}>
              <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 w-60 h-60 rounded-full bg-white/10" />
              <span aria-hidden className="pointer-events-none absolute -left-12 -bottom-24 w-56 h-56 rounded-full bg-white/[0.06]" />
              <div className="relative">
                <span className="inline-flex w-14 h-14 rounded-2xl bg-white/15 items-center justify-center"><Gift size={28} /></span>
                <p className="text-sm font-semibold text-white/85 mt-4">Your referral code</p>
                {ref.loading ? <Skeleton className="h-14 w-56 mt-3 !bg-white/25 mx-auto sm:mx-0" /> : (
                  <p className="mt-2 inline-block rounded-2xl border-2 border-dashed border-white/50 bg-white/10 px-5 py-3 text-3xl sm:text-5xl font-extrabold tracking-[0.14em] break-all select-all">{d?.code}</p>
                )}
                <div className="grid sm:flex gap-3 mt-6">
                  <button type="button" onClick={() => void copy()} disabled={!d} className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-white text-[#0C4A38] font-extrabold hover:bg-[#EEFBF4] disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                    {copied ? <><Check size={18} /> Copied</> : <><Copy size={18} /> Copy code</>}
                  </button>
                  <button type="button" onClick={() => void share()} disabled={!d} className="inline-flex items-center justify-center gap-2 h-12 px-7 rounded-full bg-white/15 ring-1 ring-white/30 font-bold hover:bg-white/25 disabled:opacity-60 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Share2 size={18} /> Invite friends</button>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-2 gap-3 sm:gap-4">
              <Card className="p-4 sm:p-5 flex items-center gap-3 sm:gap-4"><span className="hidden min-[400px]:flex w-11 h-11 rounded-xl bg-[#FFF6D6] text-[#B88400] items-center justify-center shrink-0"><Coins size={20} /></span><span><span className="block text-xs sm:text-sm font-semibold text-slate-500">Coins balance</span>{ref.loading ? <Skeleton className="h-7 w-14" /> : <span className="block text-2xl font-extrabold text-[#0C4A38] leading-tight">{d?.coinsBalance ?? 0}</span>}</span></Card>
              <Card className="p-4 sm:p-5 flex items-center gap-3 sm:gap-4"><span className="hidden min-[400px]:flex w-11 h-11 rounded-xl bg-[#EEFBF4] text-[#12865F] items-center justify-center shrink-0"><Users size={20} /></span><span><span className="block text-xs sm:text-sm font-semibold text-slate-500">Friends joined</span>{ref.loading ? <Skeleton className="h-7 w-14" /> : <span className="block text-2xl font-extrabold text-[#0C4A38] leading-tight">{d?.invitesCount ?? 0}</span>}</span></Card>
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
      {!ref.error ? <FriendsHistory /> : null}
      {toast.node}
    </div>
  );
}
