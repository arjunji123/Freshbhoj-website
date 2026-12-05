"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownLeft, ArrowUpRight, Clock, Coins, Plus, Receipt, Wallet as WalletIcon } from "lucide-react";
import { walletApi } from "../../../lib/accountApi";
import type { WalletTransactionReason } from "../../../lib/accountTypes";
import { Card, EmptyState, ErrorState, Field, GRADIENT, GhostBtn, LoadMore, Modal, PageHeader, PrimaryBtn, Skeleton, SkeletonList, errMsg, formatDateTime, formatINR, inputCls, usePaged, useLoad, useToast } from "../_account/ui";

const REASON: Record<WalletTransactionReason, string> = {
  TOPUP: "Wallet top-up",
  ORDER_PAYMENT: "Order payment",
  SUBSCRIPTION_PAYMENT: "Meal plan payment",
  WITHDRAWAL: "Withdrawal",
  REFUND: "Refund",
};
const PRESETS = [200, 500, 1000, 2000];

export default function WalletPage() {
  const summary = useLoad(() => walletApi.summary(), []);
  const withdrawals = useLoad(() => walletApi.withdrawals(1, 20), []);
  const txns = usePaged((page) => walletApi.transactions(page, 20));
  const [dialog, setDialog] = useState<"topup" | "withdraw" | null>(null);
  const toast = useToast();

  const refreshAll = () => { summary.reload(); withdrawals.reload(); txns.reload(); };
  const pending = (withdrawals.data?.items ?? []).filter((w) => w.status === "REQUESTED" || w.status === "PROCESSING");
  const balance = summary.data?.balanceRs ?? 0;

  return (
    <div className="fb-rise">
      <PageHeader title="Wallet" subtitle="Your FreshBhoj balance for orders and meal plans." />

      <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-6 items-start">
        <div className="flex flex-col gap-4 lg:sticky lg:top-24">
          <section aria-label="Wallet balance" className="rounded-[2rem] text-white p-7 lg:p-8" style={{ background: GRADIENT }}>
            <p className="text-sm font-bold text-white/80 flex items-center gap-2"><WalletIcon size={16} /> Available balance</p>
            {summary.loading ? <Skeleton className="h-12 w-40 mt-3 !bg-white/25" /> : summary.error ? (
              <p className="mt-3 text-white/90">We couldn&apos;t load your balance. <button type="button" onClick={summary.reload} className="underline font-bold">Retry</button></p>
            ) : <p className="text-5xl font-extrabold mt-2 tracking-tight">{formatINR(balance)}</p>}
            {summary.data ? (
              <div className="grid grid-cols-2 gap-3 mt-6">
                <div className="rounded-2xl bg-white/12 p-3.5"><p className="text-xs font-bold text-white/70">Total added</p><p className="font-extrabold text-lg">{formatINR(summary.data.totalCreditsRs)}</p></div>
                <div className="rounded-2xl bg-white/12 p-3.5"><p className="text-xs font-bold text-white/70">Spent this month</p><p className="font-extrabold text-lg">{formatINR(summary.data.thisMonthSpentRs)}</p></div>
              </div>
            ) : null}
            <div className="flex gap-3 mt-6">
              <button type="button" onClick={() => setDialog("topup")} className="flex-1 inline-flex items-center justify-center gap-2 h-12 rounded-full bg-white text-[#0C4A38] font-extrabold hover:bg-[#EEFBF4] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"><Plus size={18} /> Add money</button>
              <button type="button" onClick={() => setDialog("withdraw")} disabled={balance <= 0} className="flex-1 inline-flex items-center justify-center gap-2 h-12 rounded-full bg-white/15 text-white font-bold hover:bg-white/25 disabled:opacity-50 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Withdraw</button>
            </div>
          </section>

          <Link href="/referral" className="group flex items-center gap-4 rounded-3xl bg-white border border-slate-200/70 p-5 hover:border-[#12865F]/40 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            <span className="w-12 h-12 rounded-2xl bg-[#FFF6D6] text-[#B88400] flex items-center justify-center"><Coins size={22} /></span>
            <span className="flex-1"><span className="block font-extrabold text-[#0D1B1E]">FreshBhoj Coins</span><span className="block text-sm text-slate-500">Earn coins by inviting friends</span></span>
            <span className="text-[#12865F] font-bold text-sm group-hover:underline">View</span>
          </Link>

          {pending.length > 0 ? (
            <Card className="p-5 !border-amber-200 !bg-amber-50/60">
              <p className="font-extrabold text-amber-800 flex items-center gap-2"><Clock size={16} /> Withdrawal in progress</p>
              {pending.map((w) => <p key={w.id} className="text-sm text-amber-900/80 mt-1.5">{formatINR(w.amountRs)} to {w.destination.upiId ?? "your account"} · {w.status === "PROCESSING" ? "Processing" : "Requested"}</p>)}
            </Card>
          ) : null}
        </div>

        <section aria-label="Transactions">
          <h2 className="text-xl font-extrabold text-[#0D1B1E] mb-4">Transactions</h2>
          {txns.loading ? <SkeletonList rows={6} /> : txns.error && !txns.items.length ? <ErrorState message={txns.error} onRetry={txns.reload} /> : !txns.items.length ? (
            <EmptyState icon={Receipt} title="No transactions yet" text="Top-ups and payments will show up here." />
          ) : (
            <>
              <Card className="divide-y divide-slate-100 overflow-hidden">
                {txns.items.map((t) => {
                  const credit = t.type === "CREDIT";
                  return (
                    <div key={t.id} className="flex items-center gap-4 px-5 py-4">
                      <span className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 ${credit ? "bg-[#EEFBF4] text-[#12865F]" : "bg-slate-100 text-slate-500"}`}>{credit ? <ArrowDownLeft size={19} /> : <ArrowUpRight size={19} />}</span>
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-[#0D1B1E] truncate">{REASON[t.reason] ?? t.reason}</p>
                        <p className="text-sm text-slate-500 truncate">{t.description ? `${t.description} · ` : ""}{formatDateTime(t.createdAt)}</p>
                      </div>
                      <span className={`font-extrabold ${credit ? "text-[#12865F]" : "text-[#0D1B1E]"}`}>{credit ? "+" : "-"}{formatINR(t.amountRs)}</span>
                    </div>
                  );
                })}
              </Card>
              <LoadMore hasMore={txns.hasMore} loading={txns.more} onClick={() => void txns.loadMore()} />
            </>
          )}
        </section>
      </div>

      {dialog === "topup" ? <TopUp onClose={() => setDialog(null)} onDone={() => { setDialog(null); toast.show("Money added to your wallet"); refreshAll(); }} /> : null}
      {dialog === "withdraw" ? <Withdraw balance={balance} onClose={() => setDialog(null)} onDone={() => { setDialog(null); toast.show("Withdrawal requested"); refreshAll(); }} /> : null}
      {toast.node}
    </div>
  );
}

function TopUp({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState("");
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
