"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, Check, CheckCircle2, Coins, Search } from "lucide-react";
import { kitchenSearchApi, subscriptionsApi } from "../../../../lib/commerceApi";
import { kitchensApi } from "../../../../lib/browseApi";
import type { Address, BillingCycle, DayOfWeek, FoodType, KitchenLite, MealSlot, PaymentMethod, SubscriptionQuoteResult, WalletSummary } from "../../../../lib/commerceTypes";
import AddressPicker, { addressLine, addressTitle } from "../../_commerce/AddressPicker";
import { DIET_LABEL, PaymentPicker, SLOT_LABEL, chip, dayCountLabel, isoDay, startDateLabel } from "../../_commerce/subsShared";
import { DAY_SHORT, InlineError, Row, Skeleton, Spinner, Thumb, btnGhost, btnPrimary, card, errMsg, inputCls, inr } from "../../_commerce/ui";

const FOOD_TYPES: FoodType[] = ["VEG", "EGG", "NON_VEG", "VEGAN"];
const SLOTS: MealSlot[] = ["BREAKFAST", "LUNCH", "DINNER", "SNACKS"];
const DAYS: DayOfWeek[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
const STEPS = ["Choose a kitchen", "Plan details", "Delivery & Schedule", "Review & Pay"];
const START_DATE_COUNT = 14;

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
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [useCoins, setUseCoins] = useState(false);
  const [done, setDone] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const selectedAddress = addresses.find((x) => x.id === addressId) ?? null;
  const [quote, setQuote] = useState<SubscriptionQuoteResult | null>(null);
  const [quoteError, setQuoteError] = useState<string | null>(null);
  const [quoting, setQuoting] = useState(false);

  // Arriving from a kitchen's page (`?kitchen=<id>`): start with that kitchen already chosen.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("kitchen");
    if (!id) return;
    let alive = true;
    kitchensApi.detail(id).then((k) => {
      if (!alive) return;
      setKitchen({ id: k.id, slug: k.slug, name: k.name, tagline: k.tagline, logoUrl: k.logoUrl, isVerified: k.isVerified, rating: k.rating, locality: k.address?.locality ?? null, city: k.address?.city ?? "", isOpenNow: k.isOpenNow });
      setStep(1);
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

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
        planName: `Custom Plan · ${DIET_LABEL[foodType]}`,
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
      setSubmitError(`Could not create your subscription: ${errMsg(e, "Please try again.")}`);
    } finally {
      setSubmitting(false);
    }
  };

  if (done)
    return (
      <div className="max-w-xl mx-auto text-center fb-rise pt-4 sm:pt-10">
        <div className={`${card} p-8 lg:p-12`}>
          <div className="mx-auto w-24 h-24 rounded-full bg-[#12865F] text-white flex items-center justify-center shadow-[0_18px_36px_-12px_rgba(18,134,95,0.7)] motion-safe:animate-[fb-rise_0.6s_ease-out_both]"><CheckCircle2 size={52} strokeWidth={1.8} /></div>
          <h1 className="mt-5 text-2xl lg:text-3xl font-extrabold">Request sent</h1>
          <p className="mt-2 text-slate-500 font-medium">The kitchen will confirm your subscription shortly.</p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
            <button type="button" className={btnPrimary} onClick={() => router.replace("/subscriptions")}>View subscriptions</button>
            <Link href="/explore" className={btnGhost}>Keep browsing</Link>
          </div>
        </div>
      </div>
    );

  return (
    <div className="pb-36 lg:pb-8">
      <Link href="/subscriptions" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mt-1"><ArrowLeft size={16} /> Meal Plans</Link>
      <h1 className="text-[26px] sm:text-3xl font-extrabold tracking-tight mt-2 mb-5 sm:mb-7">Set Up a Meal Plan</h1>

      {/* Mobile: compact progress. */}
      <div className="sm:hidden mb-6" role="group" aria-label={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}>
        <div className="flex items-baseline justify-between mb-2">
          <p className="font-extrabold text-[#0D1B1E]">{STEPS[step]}</p>
          <p className="text-xs font-bold text-slate-400">Step {step + 1} of {STEPS.length}</p>
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {STEPS.map((s, i) => <span key={s} className={`h-1.5 flex-1 rounded-full transition-colors ${i <= step ? "bg-[#12865F]" : "bg-slate-200"}`} />)}
        </div>
      </div>
      {/* Tablet and up: numbered stepper. */}
      <ol className="hidden sm:flex items-center mb-8" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined} className={`flex items-center ${i < STEPS.length - 1 ? "flex-1" : ""}`}>
            <span className="flex items-center gap-2.5 shrink-0">
              <span className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-extrabold transition-colors ${i === step ? "bg-[#12865F] text-white ring-4 ring-[#12865F]/15" : i < step ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-400"}`}>{i < step ? <Check size={17} strokeWidth={3} aria-label="Completed" /> : i + 1}</span>
              <span className={`text-sm font-extrabold ${i === step ? "text-[#0D1B1E]" : i < step ? "text-[#0C4A38]" : "text-slate-400"}`}>{s}</span>
            </span>
            {i < STEPS.length - 1 ? <span aria-hidden className={`flex-1 h-0.5 mx-3 rounded-full ${i < step ? "bg-[#12865F]" : "bg-slate-200"}`} /> : null}
          </li>
        ))}
      </ol>

      <div className="grid gap-6 lg:gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        <section className={`${card} p-4 sm:p-6 lg:p-7`} aria-label={STEPS[step]}>
          {step === 0 ? <KitchenStep selected={kitchen} onSelect={setKitchen} /> : null}

          {step === 1 ? (
            <div className="grid gap-6">
              <Group label="Diet preference">
                {FOOD_TYPES.map((f) => <button key={f} type="button" aria-pressed={foodType === f} onClick={() => setFoodType(f)} className={chip(foodType === f)}>{DIET_LABEL[f]}</button>)}
              </Group>
              <Group label="Meals per day">
                <div className="inline-flex items-center h-11 rounded-full bg-[#EEFBF4] ring-1 ring-[#12865F]/25">
                  <button type="button" aria-label="Fewer meals" disabled={mealsPerDay <= 1} onClick={() => setMealsPerDay((n) => n - 1)} className="w-11 h-full text-xl font-bold text-[#12865F] disabled:opacity-30">−</button>
                  <span className="w-10 text-center font-extrabold" aria-live="polite">{mealsPerDay}</span>
                  <button type="button" aria-label="More meals" disabled={mealsPerDay >= 3} onClick={() => setMealsPerDay((n) => n + 1)} className="w-11 h-full text-xl font-bold text-[#12865F] disabled:opacity-30">+</button>
                </div>
              </Group>
              <Group label="Delivery days" hint={days.length === 0 ? "Pick at least one day" : undefined}>
                {DAYS.map((d) => <button key={d} type="button" aria-pressed={days.includes(d)} onClick={() => setDays((cur) => (cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d]))} className={chip(days.includes(d))}>{DAY_SHORT[d]}</button>)}
              </Group>
              <Group label="Delivery slot">
                {SLOTS.map((s) => <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)} className={chip(slot === s)}>{SLOT_LABEL[s]}</button>)}
              </Group>
              <Group label="Billing cycle">
                {(["WEEKLY", "MONTHLY"] as BillingCycle[]).map((c) => <button key={c} type="button" aria-pressed={cycle === c} onClick={() => setCycle(c)} className={chip(cycle === c)}>{c === "WEEKLY" ? "Weekly" : "Monthly"}</button>)}
              </Group>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="grid gap-6">
              <div>
                <h2 className="font-extrabold text-lg mb-3">Delivery address</h2>
                <AddressPicker value={addressId} onChange={setAddressId} onLoaded={setAddresses} />
              </div>
              <Group label="Start date">
                {Array.from({ length: START_DATE_COUNT }).map((_, i) => {
                  const iso = isoDay(i);
                  return <button key={iso} type="button" aria-pressed={startDate === iso} onClick={() => setStartDate(iso)} className={chip(startDate === iso)}>{startDateLabel(i)}</button>;
                })}
              </Group>
              <div>
                <label htmlFor="sub-notes" className="block font-extrabold mb-2">Special instructions</label>
                <textarea id="sub-notes" value={instructions} onChange={(e) => setInstructions(e.target.value)} maxLength={300} rows={3} placeholder="Anything the kitchen should know? (e.g. less spicy, no onions)" className={`${inputCls} resize-none`} />
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="grid gap-6">
              <div>
                <h2 className="font-extrabold text-lg mb-2">Delivering to</h2>
                <div className="rounded-xl ring-1 ring-slate-200 p-4">
                  {selectedAddress ? (
                    <>
                      <p className="font-extrabold">{addressTitle(selectedAddress)}</p>
                      <p className="text-sm text-slate-600 font-medium mt-0.5">{addressLine(selectedAddress)}</p>
                    </>
                  ) : <p className="font-extrabold text-[#12865F]">Add a delivery address</p>}
                  {instructions.trim() ? <p className="text-xs text-slate-500 font-medium mt-2">Note: {instructions.trim()}</p> : null}
                  <button type="button" onClick={() => setStep(2)} className="mt-2 text-sm font-bold text-[#12865F] hover:underline">Change</button>
                </div>
              </div>

              <div>
                <h2 className="font-extrabold text-lg mb-2">Payment method</h2>
                <PaymentPicker value={payment} onChange={(m) => { setPayment(m); if (m !== "WALLET") setUseCoins(false); }} onWallet={setWallet} />
                {payment === "WALLET" ? <p className="mt-3 text-sm text-slate-600 font-semibold">FreshBhoj balance: {wallet ? inr(wallet.balanceRs) : "…"}</p> : null}
                {walletShort ? <p role="alert" className="mt-2 text-xs font-semibold text-red-600">Not enough wallet balance for the first cycle — add money to your wallet or choose another payment method. <Link href="/wallet" className="underline">Add money</Link></p> : null}
              </div>

              <div>
                <h2 className="font-extrabold text-lg mb-2">Price details</h2>
                {quoting && !quote ? <Skeleton className="h-36" /> : quoteError || !quote ? (
                  <p role="alert" className="rounded-xl ring-1 ring-slate-200 p-4 text-sm text-slate-500 font-medium">Could not load pricing. Go back and try again.</p>
                ) : (
                  <div className="rounded-xl ring-1 ring-slate-200 p-4 grid gap-2.5">
                    <Row label="Price per cycle" value={inr(quote.pricePerCycle)} />
                    {payment === "WALLET" && quote.coinsEligible && quote.coinsBalance > 0 ? (
                      <label className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 cursor-pointer">
                        <Coins size={18} className="text-[#B7791F]" />
                        <span className="flex-1"><span className="block font-bold text-sm">Redeem FreshBhoj Coins</span><span className="block text-xs text-slate-500 font-medium">You have {quote.coinsBalance} coins · up to {quote.maxRedeemableCoins} today</span></span>
                        <input type="checkbox" checked={useCoins} onChange={(e) => setUseCoins(e.target.checked)} className="w-5 h-5 accent-[#12865F]" />
                      </label>
                    ) : null}
                    {quote.coinsDiscount > 0 ? <Row tone="green" label="FreshBhoj Coins" value={`- ${inr(quote.coinsDiscount)}`} /> : null}
                    <div className="border-t border-dashed border-slate-200 my-1.5" />
                    <Row strong label="Total for first cycle" value={inr(quote.firstCycleAmount)} />
                    {quote.coinsDiscount > 0 ? <p className="text-xs text-slate-500 font-medium">Renews at {inr(quote.pricePerCycle)} every {cycle === "WEEKLY" ? "week" : "month"} after the first cycle.</p> : null}
                  </div>
                )}
              </div>
              <p className="text-sm text-slate-500 font-medium">The kitchen still needs to confirm this — you&apos;ll see it as pending until they approve it.</p>
              <InlineError>{submitError}</InlineError>
            </div>
          ) : null}

          <div data-sticky-cta className="fixed inset-x-3 sm:inset-x-6 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30 lg:static lg:z-auto flex items-center justify-between gap-3 rounded-2xl bg-white/95 backdrop-blur p-2.5 shadow-[0_10px_30px_-8px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.06] lg:rounded-none lg:bg-transparent lg:p-0 lg:pt-5 lg:mt-8 lg:shadow-none lg:ring-0 lg:border-t lg:border-slate-100">
            <button type="button" onClick={() => setStep((s) => s - 1)} disabled={step === 0} className={`${btnGhost} ${step === 0 ? "max-lg:hidden lg:invisible" : ""}`}><ArrowLeft size={16} /> Back</button>
            {step < 3 ? (
              <button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext} className={`${btnPrimary} max-lg:flex-1`}>Continue <ArrowRight size={17} /></button>
            ) : (
              <button type="button" onClick={() => void submit()} disabled={!canNext || submitting} className={`${btnPrimary} max-lg:flex-1`}>{submitting ? <Spinner /> : null} {submitting ? "Sending…" : "Confirm & Pay"}</button>
            )}
          </div>
        </section>

        <aside className={`${card} p-5 sm:p-6 lg:sticky lg:top-24`} aria-label="Plan summary">
          <h2 className="font-extrabold text-lg mb-4">Plan summary</h2>
          <div className="grid gap-2.5">
            <Row label="Kitchen" value={kitchen?.name ?? "Not chosen"} />
            <Row label="Diet" value={foodType ? DIET_LABEL[foodType] : "-"} />
            <Row label="Meals per day" value={mealsPerDay} />
            <Row label="Delivery days" value={days.length === 0 ? "-" : dayCountLabel(days)} />
            <Row label="Delivery slot" value={slot ? SLOT_LABEL[slot] : "-"} />
            <Row label="Billing" value={cycle ? (cycle === "WEEKLY" ? "Weekly" : "Monthly") : "-"} />
            {step === 3 && quote ? (
              <>
                <div className="border-t border-dashed border-slate-200 my-1.5" />
                <Row strong label="Due now" value={inr(quote.firstCycleAmount)} />
              </>
            ) : null}
          </div>
          {!ready && step > 0 ? <p className="mt-4 text-xs text-slate-400 font-semibold">Complete the earlier steps to see the price.</p> : null}
          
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
      {selected ? (
        <p className="mb-4 rounded-2xl bg-[#EEFBF4] px-4 py-3 text-sm font-semibold text-[#0C4A38]">
          {selected.name} also has ready-made plans. <Link href={`/k/${selected.slug}?tab=subscriptions`} className="underline font-extrabold">View their plans</Link> or continue to build your own.
        </p>
      ) : null}
      {items === null && !error ? (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-20" />)}</div>
      ) : items && items.length === 0 ? (
        <p className="text-sm text-slate-500 py-6 text-center">No kitchens match that search.</p>
      ) : (
        <ul className="grid gap-3 grid-cols-[minmax(0,1fr)] sm:grid-cols-2" role="radiogroup" aria-label="Kitchens">
          {items?.map((k) => (
            <li key={k.id} className="min-w-0">
              <button type="button" role="radio" aria-checked={selected?.id === k.id} onClick={() => onSelect(k)} className={`w-full flex items-center gap-3 text-left rounded-xl p-3 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${selected?.id === k.id ? "bg-[#EEFBF4] ring-2 ring-[#12865F]" : "bg-white ring-1 ring-slate-200 hover:ring-slate-300"}`}>
                <Thumb src={k.logoUrl} size={56} round="rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 font-extrabold min-w-0"><span className="truncate">{k.name}</span>{k.isVerified ? <BadgeCheck size={15} className="text-[#12865F] shrink-0" /> : null}</span>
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
