"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { addressesApi, subscriptionsApi } from "../../../lib/commerceApi";
import type { Address, CreateSubscriptionFromPlanInput, FoodType, MealSlot, PaymentMethod, SubscriptionPlan } from "../../../lib/commerceTypes";
import { InlineError, Modal, Row, Spinner, btnPrimary, card, errMsg, inr } from "./ui";
import { DIET_LABEL, PaymentPicker, SLOT_LABEL, chip, dayCountLabel, isoDay, startDateLabel } from "./subsShared";

const JAIN_KEY = "JAIN";

/**
 * A browsable plan template on the kitchen page's Subscriptions tab (the app's SubscriptionPlanCard).
 * The diet row doubles as the Jain decision: when the plan offers Jain it joins the diet options as one more
 * mutually exclusive choice, so picking a diet is also an explicit yes/no on Jain.
 */
export default function SubscriptionPlanCard({ plan, kitchenId }: { plan: SubscriptionPlan; kitchenId: string }) {
  const [dietKey, setDietKey] = useState<FoodType | typeof JAIN_KEY | null>(null);
  const [slot, setSlot] = useState<MealSlot | null>(null);
  const [open, setOpen] = useState(false);
  const [startDate, setStartDate] = useState(isoDay(0));
  const [payment, setPayment] = useState<PaymentMethod>("COD");
  const [address, setAddress] = useState<Address | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const canSubscribe = Boolean(dietKey) && Boolean(slot);
  const isJainPick = dietKey === JAIN_KEY;
  const cycle = plan.billingCycle === "WEEKLY" ? "week" : "month";

  const resolveFoodType = (): FoodType => {
    if (!isJainPick) return dietKey as FoodType;
    // Jain-style is a veg-family preference: use whichever veg-ish type the plan actually offers.
    if (plan.dietOptions.includes("VEG")) return "VEG";
    if (plan.dietOptions.includes("VEGAN")) return "VEGAN";
    return plan.dietOptions[0];
  };

  const openSummary = async () => {
    if (!canSubscribe) return;
    setError(null);
    setOpen(true);
    if (address === undefined) {
      try {
        const list = await addressesApi.list();
        setAddress(list.find((a) => a.isDefault) ?? list[0] ?? null);
      } catch (e) {
        setAddress(null);
        setError(errMsg(e, "Could not load your addresses."));
      }
    }
  };

  const confirm = async () => {
    if (!slot || !dietKey) return;
    if (!address) {
      setError("Add a delivery address first. We need an address to deliver your meals.");
      return;
    }
    const input: CreateSubscriptionFromPlanInput = {
      kitchenId,
      planId: plan.id,
      foodType: resolveFoodType(),
      deliveryTime: slot,
      addressId: address.id,
      paymentMethod: payment,
      startDate,
      ...(plan.jainAvailable ? { jainRequested: isJainPick } : {}),
    };
    setBusy(true);
    setError(null);
    try {
      await subscriptionsApi.createFromPlan(input);
      setSent(true);
    } catch (e) {
      setError(errMsg(e, "Could not subscribe. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const close = () => {
    setOpen(false);
    setSent(false);
  };

  return (
    <article className={`${card} p-5 sm:p-6 flex flex-col ${plan.isPopular ? "ring-2 ring-[#12865F]/70" : ""}`}>
      {plan.isPopular ? <span className="self-start mb-2 inline-flex items-center h-6 px-2.5 rounded-full bg-[#12865F] text-white text-[11px] font-extrabold">Popular</span> : null}
      <h3 className="text-lg font-extrabold leading-snug">{plan.name}</h3>
      <p className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl font-extrabold tabular-nums">{inr(plan.priceRs)}</span>
        {plan.originalPriceRs && plan.originalPriceRs > plan.priceRs ? <span className="text-sm text-slate-400 font-semibold line-through tabular-nums">{inr(plan.originalPriceRs)}</span> : null}
        <span className="text-sm text-slate-500 font-semibold">/{cycle}</span>
      </p>
      <p className="mt-1 text-sm text-slate-500 font-medium">{dayCountLabel(plan.deliveryDays)} · {plan.mealsPerDay}× daily</p>

      <p className="mt-4 mb-2 text-sm font-extrabold">Diet preference</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Diet preference">
        {plan.dietOptions.map((d) => <button key={d} type="button" aria-pressed={dietKey === d} onClick={() => setDietKey(d)} className={chip(dietKey === d)}>{DIET_LABEL[d]}</button>)}
        {plan.jainAvailable ? <button type="button" aria-pressed={isJainPick} onClick={() => setDietKey(JAIN_KEY)} className={chip(isJainPick)}>Jain</button> : null}
      </div>

      <p className="mt-4 mb-2 text-sm font-extrabold">Delivery slot</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Delivery slot">
        {plan.slotOptions.map((o) => <button key={o} type="button" aria-pressed={slot === o} onClick={() => setSlot(o)} className={chip(slot === o)}>{SLOT_LABEL[o]}</button>)}
      </div>

      {plan.includesDescription ? <p className="mt-4 text-sm text-slate-500 font-medium">{plan.includesDescription}</p> : null}

      <button type="button" disabled={!canSubscribe} onClick={() => void openSummary()} className={`${btnPrimary} mt-5 w-full`}>Subscribe Now</button>

      <Modal open={open} onClose={close} title={sent ? "Request sent" : "Confirm your subscription"}>
        {sent ? (
          <div className="text-center py-4">
            <div className="mx-auto w-16 h-16 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><CheckCircle2 size={36} /></div>
            <p className="mt-4 text-slate-600 font-medium">The kitchen will confirm your subscription shortly.</p>
            <Link href="/subscriptions" className={`${btnPrimary} mt-6`}>View my subscriptions</Link>
          </div>
        ) : (
          <div className="grid gap-4">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400 -mt-2">{plan.name}</p>
            <div className="grid gap-2.5">
              <Row label="Diet" value={isJainPick ? "Jain" : dietKey ? DIET_LABEL[dietKey as FoodType] : "-"} />
              <Row label="Delivery slot" value={slot ? SLOT_LABEL[slot] : "-"} />
              <Row label="Meals per day" value={String(plan.mealsPerDay)} />
              <Row label="Deliver to" value={address === undefined ? "Loading…" : address ? [address.line1, address.locality].filter(Boolean).join(", ") : "No address saved"} />
            </div>
            {address === null ? <p className="text-sm font-semibold text-amber-700 bg-amber-50 rounded-2xl px-4 py-3">We need an address to deliver your meals. <Link href="/profile/addresses" className="underline">Add address</Link></p> : null}

            <div role="group" aria-label="Start date">
              <p className="font-extrabold text-sm mb-2">Start date</p>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: 5 }).map((_, i) => {
                  const iso = isoDay(i);
                  return <button key={iso} type="button" aria-pressed={startDate === iso} onClick={() => setStartDate(iso)} className={chip(startDate === iso)}>{startDateLabel(i)}</button>;
                })}
              </div>
            </div>

            <div>
              <p className="font-extrabold text-sm mb-2">Payment method</p>
              <PaymentPicker value={payment} onChange={setPayment} />
            </div>

            <div className="border-t border-dashed border-slate-200" />
            <Row strong label="Billing" value={`${inr(plan.priceRs)} / ${cycle}`} />
            <p className="text-sm text-slate-500 font-medium">The kitchen still needs to confirm this — you&apos;ll see it as pending until they approve it.</p>
            <InlineError>{error}</InlineError>
            <button type="button" disabled={busy || address === undefined} onClick={() => void confirm()} className={`${btnPrimary} w-full`}>{busy ? <Spinner /> : null} {busy ? "Sending…" : "Request Subscription"}</button>
          </div>
        )}
      </Modal>
    </article>
  );
}
