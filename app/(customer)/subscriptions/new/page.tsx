"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, CheckCircle2, Coins, Search } from "lucide-react";
import { configApi, kitchenSearchApi, subscriptionsApi, walletApi } from "../../../../lib/commerceApi";
import type { BillingCycle, ConfigPaymentMethod, DayOfWeek, FoodType, KitchenLite, MealSlot, PaymentMethod, SubscriptionQuoteResult, WalletSummary } from "../../../../lib/commerceTypes";
import AddressPicker from "../../_commerce/AddressPicker";
import { DAY_SHORT, InlineError, Row, Skeleton, Spinner, Thumb, btnGhost, btnPrimary, card, errMsg, humanize, inputCls, inr } from "../../_commerce/ui";

const FOOD_TYPES: Array<{ key: FoodType; label: string }> = [
  { key: "VEG", label: "Veg" },
  { key: "EGG", label: "Egg" },
  { key: "NON_VEG", label: "Non-veg" },
  { key: "VEGAN", label: "Vegan" },
];
const SLOTS: MealSlot[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACKS"];
const DAYS: DayOfWeek[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const STEPS = ["Kitchen", "Plan", "Delivery", "Review & pay"];

function isoDay(offset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const chip = (on: boolean) => `h-10 px-5 rounded-full border-2 text-sm font-bold transition-colors ${on ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`;

export default function NewSubscriptionPage() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [kitchen, setKitchen] = useState<KitchenLite | null>(null);
  const [foodType, setFoodType] = useState<FoodType | null>(null);
  const [mealsPerDay, setMealsPerDay] = useState(1);
  const [days, setDays] = useState<DayOfWeek[]>([]);
  const [slot, setSlot] = useState<MealSlot | null>(null);
  const [cycle, setCycle] = useState<BillingCycle | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(isoDay(0));
  const [instructions, setInstructions] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("COD");
  const [useCoins, setUseCoins] = useState(false);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverMethods, setServerMethods] = useState<ConfigPaymentMethod[] | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [quote, setQuote] = useState<SubscriptionQuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);

  useEffect(() => {
    configApi.pricing().then((c) => setServerMethods(c.paymentMethods ?? [])).catch(() => setServerMethods([]));
    walletApi.summary().then(setWallet).catch(() => undefined);
  }, []);

  // Online methods need a payment SDK the website does not have, so subscriptions here take COD or wallet.
  const methods = useMemo(() => {
    const avail = new Set((serverMethods ?? []).filter((m) => m.available).map((m) => m.value));
    return (["COD", "WALLET"] as PaymentMethod[]).filter((m) => m === "COD" || avail.has(m));
  }, [serverMethods]);

  const requestedCoins = payment === "WALLET" && useCoins ? quote?.maxRedeemableCoins : undefined;
  const ready = Boolean(kitchen && cycle && days.length > 0);

  // Server-computed price, re-quoted whenever a priced input changes (never trust a client total).
  useEffect(() => {
    if (step !== 3 || !kitchen || !cycle || days.length === 0) return;
    let alive = true;
    setQuoting(true);
    setQuoteError(null);
    subscriptionsApi
      .quote({ kitchenId: kitchen.id, mealsPerDay, deliveryDays: days, billingCycle: cycle, paymentMethod: payment, requestedCoins })
      .then((q) => alive && setQuote(q))
      .catch((e) => alive && setQuoteError(errMsg(e, "Could not price this plan.")))
      .finally(() => alive && setQuoting(false));
    return () => {
      alive = false;
    };
  }, [step, kitchen, cycle, days, mealsPerDay, payment, requestedCoins]);

  const walletShort = payment === "WALLET" && quote !== null && (wallet?.balanceRs ?? 0) < quote.firstCycleAmount;
  const canNext =
    step === 0 ? Boolean(kitchen) : step === 1 ? Boolean(foodType && slot && cycle && days.length > 0) : step === 2 ? Boolean(addressId) : Boolean(quote) && !walletShort && !quoting;

  const submit = async () => {
    if (!kitchen || !foodType || !slot || !cycle || !addressId) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      await subscriptionsApi.createBespoke({
        kitchenId: kitchen.id,
        planName: `Custom Plan · ${FOOD_TYPES.find((f) => f.key === foodType)?.label}`,
        foodType,
        mealsPerDay,
        deliveryDays: days,
        deliveryTime: slot,
        billingCycle: cycle,
        specialInstructions: instructions.trim() || undefined,
        startDate,
        addressId,
        paymentMethod: payment,
        requestedCoins: payment === "WALLET" && requestedCoins ? requestedCoins : undefined,
      });
      setDone(true);
    } catch (e) {
      setSubmitError(errMsg(e, "Could not create your subscription."));
    } finally {
      setSubmitting(false);
    }
  };

  if (done)
    return (
      <div className="max-w-xl mx-auto text-center fb-rise">
        <div className={`${card} p-8 lg:p-12`}>
          <div className="mx-auto w-20 h-20 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><CheckCircle2 size={44} /></div>
          <h1 className="mt-5 text-2xl lg:text-3xl font-extrabold">Request sent</h1>
          <p className="mt-2 text-slate-500 font-medium">{kitchen?.name} will confirm your subscription shortly. We will notify you.</p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <button type="button" className={btnPrimary} onClick={() => router.replace("/subscriptions")}>View subscriptions</button>
            <Link href="/explore" className={btnGhost}>Keep browsing</Link>
          </div>
        </div>
      </div>
    );

  return (
    <div>
      <Link href="/subscriptions" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mb-3"><ArrowLeft size={16} /> Subscriptions</Link>
      <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight mb-6">Set up your plan</h1>

      <ol className="flex flex-wrap gap-2 mb-8" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className={`flex items-center gap-2 h-10 pl-1.5 pr-4 rounded-full text-sm font-extrabold ${i === step ? "bg-[#12865F] text-white" : i < step ? "bg-[#EEFBF4] text-[#0C4A38]" : "bg-slate-200/60 text-slate-500"}`}>
            <span className={`w-7 h-7 rounded-full flex items-center justify-center text-xs ${i === step ? "bg-white/20" : "bg-white/70"}`}>{i < step ? "✓" : i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        <section className={`${card} p-5 lg:p-7`} aria-label={STEPS[step]}>
          {step === 0 ? <KitchenStep selected={kitchen} onSelect={setKitchen} /> : null}

          {step === 1 ? (
            <div className="grid gap-6">
              <Group label="Diet preference">
                {FOOD_TYPES.map((f) => <button key={f.key} type="button" aria-pressed={foodType === f.key} onClick={() => setFoodType(f.key)} className={chip(foodType === f.key)}>{f.label}</button>)}
              </Group>
              <Group label="Meals per day">
                <div className="inline-flex items-center h-11 rounded-full border-2 border-[#12865F] bg-[#EEFBF4]">
                  <button type="button" aria-label="Fewer meals" disabled={mealsPerDay <= 1} onClick={() => setMealsPerDay((n) => n - 1)} className="w-11 h-full text-xl font-bold text-[#12865F] disabled:opacity-30">−</button>
                  <span className="w-10 text-center font-extrabold" aria-live="polite">{mealsPerDay}</span>
                  <button type="button" aria-label="More meals" disabled={mealsPerDay >= 3} onClick={() => setMealsPerDay((n) => n + 1)} className="w-11 h-full text-xl font-bold text-[#12865F] disabled:opacity-30">+</button>
                </div>
              </Group>
              <Group label="Delivery days" hint={days.length === 0 ? "Pick at least one day" : undefined}>
                {DAYS.map((d) => <button key={d} type="button" aria-pressed={days.includes(d)} onClick={() => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))} className={chip(days.includes(d))}>{DAY_SHORT[d]}</button>)}
              </Group>
              <Group label="Delivery slot">
                {SLOTS.map((s) => <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)} className={chip(slot === s)}>{humanize(s)}</button>)}
              </Group>
              <Group label="Billing cycle">
                {(["WEEKLY", "MONTHLY"] as BillingCycle[]).map((c) => <button key={c} type="button" aria-pressed={cycle === c} onClick={() => setCycle(c)} className={chip(cycle === c)}>{humanize(c)}</button>)}
              </Group>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-6">
              <div>
                <h2 className="font-extrabold text-lg mb-3">Delivery address</h2>
                <AddressPicker value={addressId} onChange={setAddressId} />
              </div>
              <Group label="Start date">
                {Array.from({ length: 7 }).map((_, i) => {
                  const iso = isoDay(i);
                  const label = i === 0 ? "Today" : i === 1 ? "Tomorrow" : new Date(`${iso}T00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
                  return <button key={iso} type="button" aria-pressed={startDate === iso} onClick={() => setStartDate(iso)} className={chip(startDate === iso)}>{label}</button>;
                })}
              </Group>
              <div>
                <label htmlFor="sub-notes" className="block font-extrabold mb-2">Special instructions <span className="text-xs font-bold text-slate-400">Optional</span></label>
                <textarea id="sub-notes" value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={300} rows={3} placeholder="e.g. no onion, less oil" className={`${inputCls} resize-none`} />
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="grid gap-6">
              <Group label="Payment method">
                {methods.map((m) => (
                  <button key={m} type="button" aria-pressed={payment === m} onClick={() => { setPayment(m); if (m !== "WALLET") setUseCoins(false); }} className={chip(payment === m)}>
                    {m === "COD" ? "Cash on delivery" : `Wallet${wallet ? ` (${inr(wallet.balanceRs)})` : ""}`}
                  </button>
                ))}
              </Group>
              <p className="text-xs text-slate-500 font-medium -mt-3">UPI and card payments need our payment SDK, which is not on the website yet. Use the FreshBhoj app for those.</p>
              {payment === "WALLET" && quote?.coinsEligible && quote.coinsBalance > 0 ? (
                <label className="flex items-center gap-3 rounded-2xl border-2 border-slate-200 p-4 cursor-pointer">
                  <Coins size={20} className="text-[#B7791F]" />
                  <span className="flex-1"><span className="block font-extrabold">Redeem FreshBhoj Coins</span><span className="block text-xs text-slate-500 font-medium">You have {quote.coinsBalance} coins, up to {quote.maxRedeemableCoins} usable now</span></span>
                  <input type="checkbox" checked={useCoins} onChange={(e) => setUseCoins(e.target.checked)} className="w-5 h-5 accent-[#12865F]" />
                </label>
              ) : null}
              {walletShort ? <p role="alert" className="text-sm font-semibold text-red-600">Your wallet balance is short of the first payment. <Link href="/wallet" className="underline">Add money</Link> or choose cash on delivery.</p> : null}
              <InlineError>{quoteError}</InlineError>
              <InlineError>{submitError}</InlineError>
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-3 mt-8 pt-5 border-t border-slate-100">
            <button type="button" onClick={() => setStep((s) => s - 1)} disabled={step === 0} className={`${btnGhost} ${step === 0 ? "invisible" : ""}`}><ArrowLeft size={16} /> Back</button>
            {step < 3 ? (
              <button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext} className={btnPrimary}>Continue <ArrowRight size={17} /></button>
            ) : (
              <button type="button" onClick={() => void submit()} disabled={!canNext || submitting} className={btnPrimary}>{submitting ? <Spinner /> : null} Confirm and request</button>
            )}
          </div>
        </section>

        <aside className={`${card} p-5 lg:sticky lg:top-[92px]`} aria-label="Plan summary">
          <h2 className="font-extrabold text-lg mb-4">Plan summary</h2>
          <div className="grid gap-2.5">
            <Row label="Kitchen" value={kitchen?.name ?? "Not chosen"} />
            <Row label="Diet" value={foodType ? FOOD_TYPES.find((f) => f.key === foodType)?.label : "-"} />
            <Row label="Meals per day" value={mealsPerDay} />
            <Row label="Delivery days" value={days.length === 0 ? "-" : days.length === 7 ? "Every day" : `${days.length} per week`} />
            <Row label="Slot" value={slot ? humanize(slot) : "-"} />
            <Row label="Billing" value={cycle ? humanize(cycle) : "-"} />
            {step === 3 ? (
              <>
                <div className="h-px bg-slate-100 my-1" />
                {quoting && !quote ? <Skeleton className="h-16" /> : quote ? (
                  <>
                    <Row label={`Per ${cycle === "WEEKLY" ? "week" : "month"}`} value={inr(quote.pricePerCycle)} />
                    {quote.coinsDiscount > 0 ? <Row tone="green" label="FreshBhoj Coins" value={`- ${inr(quote.coinsDiscount)}`} /> : null}
                    <Row strong label="First payment" value={inr(quote.firstCycleAmount)} />
                  </>
                ) : null}
              </>
            ) : null}
          </div>
          {!ready && step > 0 ? <p className="mt-4 text-xs text-slate-400 font-semibold">Complete the earlier steps to see the price.</p> : null}
          <p className="mt-4 text-xs text-slate-400 font-medium">The kitchen reviews every request before it starts. You are only charged once it is confirmed.</p>
        </aside>
      </div>
    </div>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label}>
      <p className="font-extrabold mb-3">{label} {hint ? <span className="text-xs font-bold text-amber-600 ml-1">{hint}</span> : null}</p>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function KitchenStep({ selected, onSelect }: { selected: KitchenLite | null; onSelect: (k: KitchenLite) => void }) {
  const [q, setQ] = useState("");
  const [term, setTerm] = useState("");
  const [result, setResult] = useState<{ term: string; items: KitchenLite[] | null; error: string | null } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setTerm(q.trim()), 320);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    let alive = true;
    kitchenSearchApi
      .list(term || undefined)
      .then((r) => alive && setResult({ term, items: r.items, error: null }))
      .catch((e) => alive && setResult({ term, items: null, error: errMsg(e, "Could not load kitchens.") }));
    return () => {
      alive = false;
    };
  }, [term]);

  const fresh = result?.term === term ? result : null;
  const items = fresh?.items ?? null;
  const error = fresh?.error ?? null;

  return (
    <div>
      <h2 className="font-extrabold text-lg mb-1">Choose a kitchen</h2>
      <p className="text-sm text-slate-500 font-medium mb-4">Search by name or locality.</p>
      <div className="relative mb-4">
        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
        <label htmlFor="k-search" className="sr-only">Search kitchens</label>
        <input id="k-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search kitchens" className={`${inputCls} !pl-11`} />
      </div>
      <InlineError>{error}</InlineError>
      {items === null && !error ? (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : items && items.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">No kitchens match that search.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Kitchens">
          {items?.map((k) => (
            <li key={k.id}>
              <button type="button" role="radio" aria-checked={selected?.id === k.id} onClick={() => onSelect(k)} className={`w-full flex items-center gap-3 text-left rounded-2xl border-2 p-3 transition-all ${selected?.id === k.id ? "border-[#12865F] bg-[#EEFBF4]" : "border-slate-200 bg-white hover:border-slate-300"}`}>
                <Thumb src={k.logoUrl} size={52} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-extrabold truncate">{k.name}{k.isVerified ? <BadgeCheck size={15} className="text-[#12865F] shrink-0" /> : null}</span>
                  <span className="block text-xs text-slate-500 font-semibold truncate">{[k.locality, k.city].filter(Boolean).join(", ")}{k.rating > 0 ? ` · ${k.rating.toFixed(1)}★` : ""}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
