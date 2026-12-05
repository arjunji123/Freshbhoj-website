"use client";

import Link from "next/link";
import { useState } from "react";
import { CreditCard, Plus, Smartphone, Star, Trash2, Wallet as WalletIcon } from "lucide-react";
import { paymentMethodsApi, walletApi } from "../../../../lib/accountApi";
import type { CardBrand, SavedCard, UpiPaymentMethod } from "../../../../lib/accountTypes";
import { Card, ErrorState, Field, GhostBtn, Modal, PageHeader, PrimaryBtn, Skeleton, errMsg, formatINR, inputCls, useLoad, useToast } from "../../_account/ui";

const BRAND: Record<CardBrand, string> = { VISA: "Visa", MASTERCARD: "Mastercard", RUPAY: "RuPay", AMEX: "Amex", DINERS: "Diners Club", UNKNOWN: "Card" };

/** Mirrors the app's Payment Methods screen: saved cards (select / remove only), UPI IDs (full CRUD) and the wallet. */
export default function PaymentMethodsPage() {
  const cards = useLoad(() => paymentMethodsApi.listCards(), []);
  const upi = useLoad(() => paymentMethodsApi.listUpi(), []);
  const wallet = useLoad(() => walletApi.summary(), []);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<{ kind: "card"; item: SavedCard } | { kind: "upi"; item: UpiPaymentMethod } | null>(null);
  const [busy, setBusy] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const toast = useToast();

  const makeDefault = async (fn: () => Promise<unknown>, reload: () => void) => {
    try {
      await fn();
      reload();
    } catch (e) {
      toast.show(errMsg(e));
    }
  };

  const confirmRemove = async () => {
    if (!removing) return;
    setBusy(true);
    setRemoveError(null);
    try {
      if (removing.kind === "card") {
        await paymentMethodsApi.removeCard(removing.item.id);
        cards.reload();
      } else {
        await paymentMethodsApi.removeUpi(removing.item.id);
        upi.reload();
      }
      setRemoving(null);
    } catch (e) {
      setRemoveError(errMsg(e, removing.kind === "card" ? "Could not remove card" : "Could not remove UPI ID"));
    } finally {
      setBusy(false);
    }
  };

  const cardList = cards.data ?? [];
  return (
    <div className="fb-rise max-w-2xl mx-auto">
      <PageHeader title="Payment methods" subtitle="Cards, UPI IDs and your wallet in one place." back="/profile" />

      {cards.loading || cardList.length > 0 ? (
        <section aria-label="Saved cards" className="mb-6">
          <h2 className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-3 ml-1">Saved cards</h2>
          {cards.loading ? <Skeleton className="h-20" /> : (
            <Card className="divide-y divide-slate-100 overflow-hidden">
              {cardList.map((c) => (
                <div key={c.id} className="flex items-center gap-3 p-4">
                  <span className="w-10 h-10 rounded-xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><CreditCard size={18} /></span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#0D1B1E]">{BRAND[c.brand]} {c.maskedNumber}</p>
                    <p className="text-sm text-slate-500">{c.isExpired ? `Expired ${c.expiry}` : `Expires ${c.expiry}${c.isDefault ? " · Default" : ""}`}</p>
                  </div>
                  {c.isDefault ? <Star size={16} className="fill-[#FFC21A] text-[#FFC21A]" aria-label="Default" /> : (
                    <button type="button" onClick={() => void makeDefault(() => paymentMethodsApi.setDefaultCard(c.id), cards.reload)} className="text-sm font-bold text-[#12865F] hover:underline">Make default</button>
                  )}
                  <button type="button" aria-label={`Remove ${BRAND[c.brand]} card ending ${c.last4}`} onClick={() => { setRemoveError(null); setRemoving({ kind: "card", item: c }); }} className="p-2 rounded-full text-red-600 hover:bg-red-50"><Trash2 size={17} /></button>
                </div>
              ))}
            </Card>
          )}
        </section>
      ) : null}
      {cards.error ? <ErrorState message={cards.error} onRetry={cards.reload} /> : null}

      <section aria-label="UPI IDs" className="mb-6">
        <h2 className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-3 ml-1">UPI IDs</h2>
        {upi.loading ? <Skeleton className="h-20" /> : upi.error ? <ErrorState message={upi.error} onRetry={upi.reload} /> : (
          <Card className="divide-y divide-slate-100 overflow-hidden">
            {(upi.data ?? []).map((m) => (
              <div key={m.id} className="flex items-center gap-3 p-4">
                <span className="w-10 h-10 rounded-xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Smartphone size={18} /></span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-[#0D1B1E] truncate">{m.vpa}</p>
                  {m.label || m.isDefault ? <p className="text-sm text-slate-500">{[m.label, m.isDefault ? "Default" : null].filter(Boolean).join(" · ")}</p> : null}
                </div>
                {m.isDefault ? <Star size={16} className="fill-[#FFC21A] text-[#FFC21A]" aria-label="Default" /> : (
                  <button type="button" onClick={() => void makeDefault(() => paymentMethodsApi.setDefaultUpi(m.id), upi.reload)} className="text-sm font-bold text-[#12865F] hover:underline">Make default</button>
                )}
                <button type="button" aria-label={`Remove UPI ID ${m.vpa}`} onClick={() => { setRemoveError(null); setRemoving({ kind: "upi", item: m }); }} className="p-2 rounded-full text-red-600 hover:bg-red-50"><Trash2 size={17} /></button>
              </div>
            ))}
            <button type="button" onClick={() => setAdding(true)} className="w-full flex items-center gap-3 p-4 text-left font-bold text-[#12865F] hover:bg-[#EEFBF4]/60">
              <span className="w-10 h-10 rounded-xl bg-[#EEFBF4] flex items-center justify-center"><Plus size={18} /></span> Add UPI ID
            </button>
          </Card>
        )}
      </section>

      <section aria-label="Wallet" className="mb-6">
        <h2 className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-3 ml-1">Wallet</h2>
        <Card className="overflow-hidden">
          <Link href="/wallet" className="flex items-center gap-3 p-4 hover:bg-[#EEFBF4]/60">
            <span className="w-10 h-10 rounded-xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><WalletIcon size={18} /></span>
            <span className="flex-1"><span className="block font-bold text-[#0D1B1E]">FreshBhoj Wallet</span><span className="block text-sm text-slate-500">Balance: {wallet.data ? formatINR(wallet.data.balanceRs) : "..."}</span></span>
          </Link>
        </Card>
      </section>

      {adding ? <AddUpiDialog onClose={() => setAdding(false)} onSaved={() => { setAdding(false); upi.reload(); toast.show("UPI ID saved"); }} /> : null}
      {removing ? (
        <Modal title={removing.kind === "card" ? "Remove this card?" : "Remove this UPI ID?"} onClose={() => setRemoving(null)}>
          <p className="text-slate-600">{removing.kind === "card" ? `${BRAND[removing.item.brand]} ${removing.item.maskedNumber}` : removing.item.vpa}</p>
          {removeError ? <p role="alert" className="text-sm font-semibold text-red-600 mt-3">{removeError}</p> : null}
          <div className="flex justify-end gap-3 mt-6">
            <GhostBtn onClick={() => setRemoving(null)}>Cancel</GhostBtn>
            <button type="button" disabled={busy} onClick={() => void confirmRemove()} className="h-12 px-6 rounded-full bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-60">{busy ? "Removing…" : "Remove"}</button>
          </div>
        </Modal>
      ) : null}
      {toast.node}
    </div>
  );
}

function AddUpiDialog({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [vpa, setVpa] = useState("");
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [saving, setSaving] = useState(false);
  const submit = async () => {
    const t = vpa.trim();
    if (!t) return setError("Enter a UPI ID, e.g. name@bank");
    setError(undefined);
    setSaving(true);
    try {
      await paymentMethodsApi.addUpi({ vpa: t, label: label.trim() || undefined });
      onSaved();
    } catch (e) {
      setError(errMsg(e, "Could not add this UPI ID. Please try again."));
      setSaving(false);
    }
  };
  return (
    <Modal title="Add UPI ID" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); void submit(); }} className="grid gap-4">
        <Field id="upi-vpa" label="UPI ID" error={error}><input id="upi-vpa" value={vpa} onChange={(e) => { setVpa(e.target.value); setError(undefined); }} placeholder="yourname@bank" autoCapitalize="none" autoCorrect="off" autoFocus className={inputCls} /></Field>
        <Field id="upi-label" label="Label (optional)"><input id="upi-label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Google Pay" className={inputCls} /></Field>
        <PrimaryBtn type="submit" disabled={saving || !vpa.trim()}>{saving ? "Saving…" : "Save UPI ID"}</PrimaryBtn>
      </form>
    </Modal>
  );
}
