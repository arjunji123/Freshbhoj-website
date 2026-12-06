"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Clock, Coins, Plus, Receipt, Wallet as WalletIcon } from "lucide-react";
import { walletApi } from "../../../lib/accountApi";
import type { WalletTransactionReason } from "../../../lib/accountTypes";
import { Card, EmptyState, ErrorState, Field, GRADIENT, GhostBtn, LoadMore, Modal, PageHeader, PrimaryBtn, SectionTitle, Skeleton, SkeletonList, errMsg, formatINR, inputCls, usePaged, useLoad, useToast } from "../_account/ui";

const REASON: Record<WalletTransactionReason, string> = {
  TOPUP: "Wallet top-up",
  ORDER_PAYMENT: "Order payment",
  SUBSCRIPTION_PAYMENT: "Meal plan payment",
  WITHDRAWAL: "Withdrawal",
  REFUND: "Refund",
  ADMIN_ADJUSTMENT: "Adjustment by FreshBhoj",
};
const PRESETS = [200, 500, 1000, 2000];

function dayLabel(iso: string): string {
  const d = new Date(iso);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  if (d.toDateString() === new Date().toDateString()) return "Today";
  if (d.toDateString() === y.toDateString()) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
}

function groupByDay<T extends { createdAt: string }>(items: T[]): Array<{ label: string; items: T[] }> {
  const out: Array<{ label: string; items: T[] }> = [];
  for (const it of items) {
    const label = dayLabel(it.createdAt);
    const last = out[out.length - 1];
    if (last && last.label === label) last.items.push(it);
    else out.push({ label, items: [it] });
  }
  return out;
}

export default function WalletPage() {
  const summary = useLoad(() => walletApi.summary(), []);
  const withdrawals = useLoad(() => walletApi.withdrawals(1, 20), []);
  const txns = usePaged((page) => walletApi.transactions(page, 20));
  const [dialog, setDialog] = useState<"topup" | "withdraw" | null>(null);
  const [preset, setPreset] = useState<number | null>(null);
  const toast = useToast();

  const refreshAll = () => { summary.reload(); withdrawals.reload(); txns.reload(); };
  const pending = (withdrawals.data?.items ?? []).filter((w) => w.status === "REQUESTED" || w.status === "PROCESSING");
  const balance = summary.data?.balanceRs ?? 0;

  const groups = groupByDay(txns.items);

  return (
    <div className="fb-rise">
      <PageHeader title="Wallet" subtitle="Your FreshBhoj balance for orders and meal plans." />

      <div className="grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] xl:grid-cols-[minmax(0,440px)_minmax(0,1fr)] gap-6 lg:gap-10 items-start">
        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          <section aria-label="Wallet balance" className="relative overflow-hidden rounded-3xl text-white p-6 sm:p-8" style={{ background: GRADIENT }}>
            <span aria-hidden className="pointer-events-none absolute -right-14 -top-16 w-56 h-56 rounded-full bg-white/10" />
            <span aria-hidden className="pointer-events-none absolute -left-10 -bottom-24 w-56 h-56 rounded-full bg-white/[0.06]" />
            <div className="relative">
              <p className="text-sm font-semibold text-white/85 flex items-center gap-2"><WalletIcon size={16} /> Available balance</p>
              {summary.loading ? <Skeleton className="h-12 w-40 mt-3 !bg-white/25" /> : summary.error ? (
                <p className="mt-3 text-white/90">We couldn&apos;t load your balance. <button type="button" onClick={summary.reload} className="underline font-bold">Retry</button></p>
              ) : <p className="text-5xl sm:text-6xl font-extrabold mt-2 tracking-tight">{formatINR(balance)}</p>}
              {summary.data ? (
                <p className="mt-3 text-sm text-white/80">{formatINR(summary.data.totalCreditsRs)} added in total · {formatINR(summary.data.thisMonthSpentRs)} spent this month</p>
              ) : null}
              <div className="mt-6">
                <p className="text-xs font-semibold text-white/75 mb-2">Quick add</p>
                <div className="grid grid-cols-4 gap-2">
                  {PRESETS.map((p) => (
                    <button key={p} type="button" onClick={() => { setPreset(p); setDialog("topup"); }} className="h-10 rounded-full bg-white/15 hover:bg-white/25 ring-1 ring-white/25 font-bold text-[13px] sm:text-sm whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">+{formatINR(p)}</button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 mt-6">
                <button type="button" onClick={() => { setPreset(null); setDialog("topup"); }} className="flex-1 inline-flex items-center justify-center gap-2 h-12 rounded-full bg-white text-[#0C4A38] font-extrabold hover:bg-[#EEFBF4] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Plus size={18} /> Add money</button>
                <button type="button" onClick={() => setDialog("withdraw")} disabled={balance <= 0} className="flex-1 inline-flex items-center justify-center gap-2 h-12 rounded-full bg-white/15 ring-1 ring-white/25 text-white font-bold hover:bg-white/25 disabled:opacity-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Withdraw</button>
              </div>
            </div>
          </section>

          <Link href="/referral" className="group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] hover:ring-[#12865F]/40 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            <span className="w-11 h-11 rounded-xl bg-[#FFF6D6] text-[#B88400] flex items-center justify-center shrink-0"><Coins size={20} /></span>
            <span className="flex-1 min-w-0"><span className="block font-bold text-[#0D1B1E]">FreshBhoj Coins</span><span className="block text-sm text-slate-500">Earn coins by inviting friends</span></span>
            <span className="text-[#12865F] font-bold text-sm group-hover:underline">View</span>
          </Link>

          {pending.length > 0 ? (
            <Card className="p-5 !bg-amber-50/70">
              <p className="font-bold text-amber-800 flex items-center gap-2"><Clock size={16} /> Withdrawal in progress</p>
              {pending.map((w) => <p key={w.id} className="text-sm text-amber-900/80 mt-1.5">{formatINR(w.amountRs)} to {w.destination.upiId ?? "your account"} · {w.status === "PROCESSING" ? "Processing" : "Requested"}</p>)}
            </Card>
          ) : null}
        </div>

        <section aria-label="Transactions" className="min-w-0">
          <SectionTitle>Transactions</SectionTitle>
          {txns.loading ? <SkeletonList rows={6} /> : txns.error && !txns.items.length ? <ErrorState message={txns.error} onRetry={txns.reload} /> : !txns.items.length ? (
            <EmptyState icon={Receipt} title="No transactions yet" text="Top-ups and payments will show up here." />
          ) : (
            <>
              <div className="flex flex-col gap-5">
                {groups.map((g) => (
                  <div key={g.label}>
                    <p className="px-1 mb-2 text-sm font-bold text-slate-500">{g.label}</p>
                    <Card className="divide-y divide-slate-100/80 overflow-hidden">
                      {g.items.map((t) => {
                        const credit = t.type === "CREDIT";
                        return (
                          <div key={t.id} className="flex items-center gap-3 sm:gap-4 px-4 sm:px-5 py-3.5">
                            <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${credit ? "bg-[#EEFBF4] text-[#12865F]" : "bg-slate-100 text-slate-500"}`}>{credit ? <ArrowDownLeft size={18} /> : <ArrowUpRight size={18} />}</span>
                            <div className="min-w-0 flex-1">
                              <p className="font-semibold text-[#0D1B1E] truncate">{REASON[t.reason] ?? (t.type === "CREDIT" ? "Credit" : "Debit")}</p>
                              <p className="text-sm text-slate-500 truncate">{t.description ? `${t.description} · ` : ""}{new Date(t.createdAt).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}</p>
                            </div>
                            <span className={`font-extrabold shrink-0 ${credit ? "text-[#12865F]" : "text-[#0D1B1E]"}`}>{credit ? "+" : "-"}{formatINR(t.amountRs)}</span>
                          </div>
                        );
                      })}
                    </Card>
                  </div>
                ))}
              </div>
              <LoadMore hasMore={txns.hasMore} loading={txns.more} onClick={() => void txns.loadMore()} />
            </>
          )}
        </section>
      </div>

      {dialog === "topup" ? <TopUp initial={preset} onClose={() => setDialog(null)} onDone={() => { setDialog(null); toast.show("Money added to your wallet"); refreshAll(); }} /> : null}
      {dialog === "withdraw" ? <Withdraw balance={balance} onClose={() => setDialog(null)} onDone={() => { setDialog(null); toast.show("Withdrawal requested"); refreshAll(); }} /> : null}
      {toast.node}
    </div>
  );
}

function TopUp({ initial, onClose, onDone }: { initial: number | null; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState(initial ? String(initial) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async () => {
    const n = Number(amount);
    if (!Number.isFinite(n) || n <= 0) return setError("Enter an amount greater than ₹0.");
    setBusy(true); setError(null);
    try { await walletApi.topUp(n); onDone(); } catch (e) { setError(errMsg(e)); setBusy(false); }
  };
  return (
    <Modal title="Add money" onClose={onClose}>
      <div className="flex flex-wrap gap-2 mb-5">
        {PRESETS.map((p) => (
          <button key={p} type="button" onClick={() => setAmount(String(p))} className={`h-11 px-5 rounded-full font-bold border-2 transition-colors ${Number(amount) === p ? "bg-[#12865F] border-[#12865F] text-white" : "border-slate-200 text-slate-700 hover:border-[#12865F]"}`}>{formatINR(p)}</button>
        ))}
      </div>
      <Field id="tu-amt" label="Amount (₹)" error={error ?? undefined}>
        <input id="tu-amt" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="500" className={inputCls} />
      </Field>
      <div className="flex gap-3 justify-end mt-6"><GhostBtn onClick={onClose}>Cancel</GhostBtn><PrimaryBtn onClick={() => void submit()} disabled={busy}>{busy ? "Adding…" : "Add money"}</PrimaryBtn></div>
    </Modal>
  );
}

function Withdraw({ balance, onClose, onDone }: { balance: number; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [upi, setUpi] = useState("");
  const [busy, setBusy] = useState(false);
  const [errs, setErrs] = useState<{ amount?: string; upi?: string; form?: string }>({});
  const submit = async () => {
    const n = Number(amount);
    const next: typeof errs = {};
    if (!Number.isFinite(n) || n <= 0) next.amount = "Enter an amount greater than ₹0.";
    else if (n > balance) next.amount = `You can withdraw up to ${formatINR(balance)}.`;
    if (!/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upi.trim())) next.upi = "Enter a valid UPI ID, like name@bank.";
    setErrs(next);
    if (next.amount || next.upi) return;
    setBusy(true);
    try { await walletApi.withdraw(n, { upiId: upi.trim() }); onDone(); } catch (e) { setErrs({ form: errMsg(e) }); setBusy(false); }
  };
  return (
    <Modal title="Withdraw money" onClose={onClose}>
      <p className="text-sm text-slate-500 mb-5">Withdrawals are sent to your UPI ID after our team reviews them. Available: <b className="text-[#0D1B1E]">{formatINR(balance)}</b></p>
      <div className="flex flex-col gap-5">
        <Field id="wd-amt" label="Amount (₹)" error={errs.amount}><input id="wd-amt" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder="500" className={inputCls} /></Field>
        <Field id="wd-upi" label="UPI ID" error={errs.upi}><input id="wd-upi" value={upi} onChange={(e) => setUpi(e.target.value)} placeholder="name@bank" autoCapitalize="none" className={inputCls} /></Field>
        {errs.form ? <p role="alert" className="text-sm font-semibold text-red-600">{errs.form}</p> : null}
      </div>
      <div className="flex gap-3 justify-end mt-6"><GhostBtn onClick={onClose}>Cancel</GhostBtn><PrimaryBtn onClick={() => void submit()} disabled={busy}>{busy ? "Requesting…" : "Request withdrawal"}</PrimaryBtn></div>
    </Modal>
  );
}
