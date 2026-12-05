"use client";

import { useEffect, useMemo, useState } from "react";
import { Banknote, CheckCircle2, CreditCard, Smartphone, Wallet } from "lucide-react";
import { configApi, walletApi } from "../../../lib/commerceApi";
import type { ConfigPaymentMethod, FoodType, MealSlot, PaymentMethod, WalletSummary } from "../../../lib/commerceTypes";
import { inr } from "./ui";

/** Labels, in the same wording as the mobile app's subscription screens. */
export const DIET_LABEL: Record<FoodType, string> = { VEG: "Veg", EGG: "Egg", NON_VEG: "Non-Veg", VEGAN: "Vegan" };
export const SLOT_LABEL: Record<MealSlot, string> = { BREAKFAST: "Breakfast", LUNCH: "Lunch", DINNER: "Dinner", SNACKS: "Snacks" };

export function dayCountLabel(days: readonly string[]): string {
  return days.length === 7 ? "Every day" : `${days.length} day${days.length === 1 ? "" : "s"}/week`;
}

/** "9 Dec", no year (the app's `toLocaleDateString('en-IN', { day, month })`). */
export function dayMonth(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export function isoDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "Today" for offset 0, otherwise "Wed, 9 Dec" (the app's `ddd, D MMM`). */
export function startDateLabel(offset: number): string {
  if (offset === 0) return "Today";
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export const chip = (on: boolean) =>
  `h-10 px-5 rounded-full border-2 text-sm font-bold transition-colors ${on ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`;

const METHODS: Array<{ key: PaymentMethod; label: string; hint: string; Icon: typeof Wallet; appOnly?: boolean }> = [
  { key: "UPI", label: "UPI", hint: "GPay / PhonePe / Paytm", Icon: Smartphone, appOnly: true },
  { key: "CARD", label: "Cards", hint: "Credit or debit card", Icon: CreditCard, appOnly: true },
  { key: "WALLET", label: "Wallet", hint: "FreshBhoj balance", Icon: Wallet },
  { key: "COD", label: "Cash on Delivery", hint: "Pay when it arrives", Icon: Banknote },
];

/**
 * Same list as the app's `PaymentMethodPicker`: the server marks each method available or not, COD is always
 * offered, and Wallet shows the live balance. UPI and card need a payment SDK the website does not have, so they
 * are shown but disabled with a pointer to the app.
 */
export function PaymentPicker({ value, onChange, onWallet }: { value: PaymentMethod; onChange: (m: PaymentMethod) => void; onWallet?: (w: WalletSummary | null) => void }) {
  const [server, setServer] = useState<ConfigPaymentMethod[] | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);

  useEffect(() => {
    let alive = true;
    configApi.pricing().then((c) => alive && setServer(c.paymentMethods ?? [])).catch(() => alive && setServer([]));
    walletApi.summary().then((w) => { if (alive) { setWallet(w); onWallet?.(w); } }).catch(() => undefined);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const methods = useMemo(() => {
    const keys = new Set((server ?? []).filter((m) => m.available).map((m) => String(m.value)));
    keys.add("COD");
    return METHODS.filter((m) => keys.has(m.key));
  }, [server]);

  useEffect(() => {
    const ok = methods.find((m) => m.key === value);
    if (!ok || ok.appOnly) onChange("COD");
  }, [methods, value, onChange]);

  if (server === null) return <div className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" aria-hidden />;

  return (
    <div>
      <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Payment method">
        {methods.map(({ key, label, hint, Icon, appOnly }) => {
          const selected = value === key;
          const shownHint = key === "WALLET" ? (wallet ? `${inr(wallet.balanceRs)} available` : hint) : appOnly ? "Available in the FreshBhoj app" : hint;
          return (
            <button key={key} type="button" role="radio" aria-checked={selected} disabled={appOnly} onClick={() => onChange(key)} className={`flex items-center gap-3 text-left rounded-2xl border-2 p-3.5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${selected ? "border-[#12865F] bg-[#EEFBF4]" : "border-slate-200 bg-white hover:border-slate-300"}`}>
              <span className={`w-9 h-9 rounded-full flex items-center justify-center ${selected ? "bg-white text-[#12865F]" : "bg-slate-100 text-slate-500"}`}><Icon size={17} /></span>
              <span className="min-w-0 flex-1"><span className="block font-extrabold text-sm">{label}</span><span className="block text-xs text-slate-500 font-medium">{shownHint}</span></span>
              {selected ? <CheckCircle2 size={19} className="text-[#12865F]" /> : null}
            </button>
          );
        })}
      </div>
      {methods.some((m) => m.appOnly) ? <p className="mt-2 text-xs text-slate-500 font-medium">UPI and card payments need our payment SDK, which is not on the website yet. Use the FreshBhoj app for those.</p> : null}
    </div>
  );
}
