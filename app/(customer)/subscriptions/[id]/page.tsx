"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CalendarDays, Heart, Pause, Play, RefreshCw, XCircle } from "lucide-react";
import { favouritesApi } from "../../../../lib/accountApi";
import { subscriptionsApi } from "../../../../lib/commerceApi";
import type { CustomerSubscriptionDetail, SubscriptionDeliveryEntry } from "../../../../lib/commerceTypes";
import SwapMealModal from "../../_commerce/SwapMealModal";
import { WeekStrip, dayMonth } from "../../_commerce/subsShared";
import { DAY_SHORT, ErrorState, InlineError, Modal, Row, Skeleton, Spinner, SubStatusPill, Thumb, btnGhost, btnPrimary, card, errMsg, formatDate, humanize, inr } from "../../_commerce/ui";

const DOT: Record<SubscriptionDeliveryEntry["status"], string> = { SCHEDULED: "bg-slate-300", DISPATCHED: "bg-[#12865F]", SKIPPED: "bg-red-500" };
const PAUSE_DAYS = [7, 14, 30];
const dayChip = (on: boolean) => `h-10 px-5 rounded-full text-sm font-bold transition-colors ${on ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"}`;

export default function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [sub, setSub] = useState<CustomerSubscriptionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [pauseDays, setPauseDays] = useState<number | null>(7);
  const [busy, setBusy] = useState<null | "pause" | "resume" | "cancel">(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [swap, setSwap] = useState<{ date: string; mealId: string | null } | null>(null);
  const [favs, setFavs] = useState<Array<{ id: string; name: string; image: string | null; kitchenId: string }>>([]);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSub(await subscriptionsApi.detail(id));
    } catch {
      setError("We couldn't load this subscription.");
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  // "Swap with a favourite": the customer's favourite dishes that belong to this kitchen.
  useEffect(() => {
    let alive = true;
    favouritesApi.meals({ limit: 50 }).then((r) => alive && setFavs(r.items.map((m) => ({ id: m.id, name: m.name, image: m.image, kitchenId: m.kitchen.id })))).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  const run = async (kind: "pause" | "resume" | "cancel") => {
    setBusy(kind);
    setActionError(null);
    try {
      const next = kind === "pause" ? await subscriptionsApi.pause(id, pauseDays ?? undefined) : kind === "resume" ? await subscriptionsApi.resume(id) : await subscriptionsApi.cancel(id);
      setSub(next);
      setPauseOpen(false);
      setCancelOpen(false);
    } catch (e) {
      const m = errMsg(e, "Please try again.");
      setActionError(`${kind === "pause" ? "Could not pause" : kind === "resume" ? "Could not resume" : "Could not cancel"}: ${m}`);
    } finally {
      setBusy(null);
    }
  };

  const nextDelivery = useMemo(() => sub?.deliverySchedule.find((d) => d.status === "SCHEDULED") ?? sub?.deliverySchedule[0] ?? null, [sub]);
  const kitchenFavs = sub ? favs.filter((f) => f.kitchenId === sub.kitchen.id) : [];

  const back = (
    <Link href="/subscriptions" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mt-1">
      <ArrowLeft size={16} /> All meal plans
    </Link>
  );

  if (!sub)
    return error ? (
      <div>{back}<div className="mt-6"><ErrorState message={error} onRetry={() => void load()} /></div></div>
    ) : (
      <div aria-busy="true">{back}<Skeleton className="h-10 w-72 mb-6" /><div className="grid gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px]"><Skeleton className="h-96" /><Skeleton className="h-64" /></div></div>
    );

  const cycle = sub.billingCycle === "WEEKLY" ? "week" : "month";
  const swapDate = nextDelivery?.date.slice(0, 10) ?? null;
  const swappable = (d: SubscriptionDeliveryEntry) => d.status === "SCHEDULED";
  const canSwap = Boolean(nextDelivery && swappable(nextDelivery));
  const upcoming = sub.deliverySchedule.slice(0, 14);

  return (
    <div>
      {back}
      <div className={`${card} overflow-hidden mt-3 mb-6`}>
        <div className="flex items-center gap-4 p-4 sm:p-6 bg-gradient-to-r from-[#EAF8F0] via-[#F4FBF7] to-white">
          <Thumb src={sub.kitchen.logoUrl} size={68} round="rounded-2xl" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[22px] sm:text-3xl font-extrabold tracking-tight leading-tight">{sub.kitchen.name}</h1>
              <SubStatusPill status={sub.status} />
            </div>
            <p className="text-[15px] text-slate-600 font-bold mt-0.5">{sub.planName}</p>
            <p className="text-sm text-slate-500 font-medium">{sub.mealsPerDay}× daily · {humanize(sub.deliveryTime)} · {inr(sub.pricePerCycle)}/{cycle}</p>
          </div>
        </div>
        <div className="px-4 sm:px-6 py-3 border-t border-slate-100 flex items-center gap-3 flex-wrap">
          <span className="text-xs font-extrabold uppercase tracking-wide text-slate-400">Delivers</span>
          <WeekStrip days={sub.deliveryDays} />
        </div>
      </div>
      {sub.status === "REJECTED" && sub.rejectionReason ? <p className="text-sm font-semibold text-red-700 bg-red-50 rounded-2xl px-4 py-3 mb-4">{sub.rejectionReason}</p> : null}

      <div className="grid gap-6 lg:gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        <div className="grid gap-5 grid-cols-[minmax(0,1fr)]">
          {sub.deliverySchedule.length > 0 ? (
            <section className={`${card} p-5 sm:p-6`} aria-label="Delivery schedule">
              <h2 className="flex items-center gap-2 font-extrabold text-lg mb-4"><CalendarDays size={17} className="text-slate-500" /> Delivery schedule</h2>
              <ul className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1" aria-label="Delivery calendar">
                {sub.deliverySchedule.map((d) => (
                  <li key={d.date} className={`flex flex-col items-center gap-1 shrink-0 w-12 py-2 rounded-2xl ${d.status === "SCHEDULED" ? "bg-slate-50" : d.status === "DISPATCHED" ? "bg-[#EEFBF4]" : "bg-red-50"}`}>
                    <span className="text-[11px] text-slate-400 font-bold uppercase">{new Date(d.date).toLocaleDateString("en-IN", { weekday: "short" })}</span>
                    <span className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-extrabold text-white ${DOT[d.status]}`} title={humanize(d.status)}>{new Date(d.date).getDate()}</span>
                  </li>
                ))}
              </ul>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 mt-3 text-xs text-slate-500 font-semibold" aria-label="Legend">
                <li className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-slate-300" /> Scheduled</li>
                <li className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#12865F]" /> Dispatched</li>
                <li className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Skipped</li>
              </ul>
            </section>
          ) : null}

          <section className={`${card} p-5 sm:p-6`} aria-label="Next delivery">
            <h2 className="text-xs font-extrabold uppercase tracking-wide text-slate-400 mb-3">{nextDelivery ? "Next delivery" : "Delivery"}</h2>
            <div className="flex items-center gap-4">
              <Thumb src={nextDelivery?.meal?.images?.[0]} size={72} round="rounded-2xl" />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold">{nextDelivery?.meal?.name ?? "Kitchen's choice"}</p>
                <p className="text-xs text-slate-400 font-semibold mt-0.5">{nextDelivery ? dayMonth(nextDelivery.date) : "No upcoming delivery scheduled"}</p>
              </div>
            </div>
            {canSwap ? <button type="button" onClick={() => swapDate && setSwap({ date: swapDate, mealId: null })} className={`${btnGhost} mt-4`}><RefreshCw size={15} /> Swap Dish</button> : null}
          </section>

          {kitchenFavs.length > 0 && canSwap ? (
            <section className={`${card} p-5 sm:p-6`} aria-label="Swap with a favourite">
              <h2 className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wide text-slate-400 mb-2"><Heart size={14} /> Swap with a favourite</h2>
              <ul className="divide-y divide-slate-100">
                {kitchenFavs.map((m) => (
                  <li key={m.id} className="flex items-center gap-3 py-2.5">
                    <Thumb src={m.image} size={36} />
                    <span className="flex-1 min-w-0 truncate text-sm font-semibold">{m.name}</span>
                    <button type="button" disabled={!canSwap} onClick={() => swapDate && setSwap({ date: swapDate, mealId: m.id })} className="text-sm font-bold text-[#12865F] hover:underline disabled:opacity-40 disabled:no-underline">Use this</button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {upcoming.length > 0 ? (
            <section className={`${card} p-5 sm:p-6`} aria-label="Upcoming deliveries">
              <h2 className="font-extrabold text-lg mb-2">Upcoming deliveries</h2>
              <ul className="divide-y divide-slate-100">
                {upcoming.map((d) => (
                  <li key={d.date} className="flex items-center gap-4 py-3">
                    <div className="w-14 text-center rounded-xl bg-slate-50 py-1.5">
                      <p className="text-[10px] font-extrabold uppercase text-slate-400">{new Date(d.date).toLocaleDateString("en-IN", { weekday: "short" })}</p>
                      <p className="font-extrabold leading-none">{new Date(d.date).getDate()}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold truncate">{d.meal?.name ?? "Kitchen's choice"}</p>
                      <p className="text-xs text-slate-400 font-semibold">{d.status === "SKIPPED" ? `Skipped${d.skipReason ? `: ${d.skipReason}` : ""}` : d.status === "DISPATCHED" ? "Dispatched" : "Scheduled"}</p>
                    </div>
                    {swappable(d) ? <button type="button" onClick={() => setSwap({ date: d.date.slice(0, 10), mealId: null })} className="text-sm font-bold text-[#12865F] hover:underline shrink-0">Swap dish</button> : null}
                    {d.meal?.images?.[0] ? <Thumb src={d.meal.images[0]} size={44} /> : null}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {sub.billingHistory.length ? (
            <section className={`${card} p-5 sm:p-6`} aria-label="Billing history">
              <h2 className="font-extrabold text-lg mb-3">Billing</h2>
              <ul className="divide-y divide-slate-100">
                {sub.billingHistory.map((b) => (
                  <li key={b.cycleStart} className="flex items-center justify-between py-3 text-sm">
                    <span className="font-semibold text-slate-600">Cycle from {formatDate(b.cycleStart)}</span>
                    <span className="flex items-center gap-3"><span className="font-extrabold tabular-nums">{inr(b.amount)}</span><span className="text-xs font-bold text-slate-500 bg-slate-100 rounded-full px-2.5 py-1">{humanize(b.paymentStatus)}</span></span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>

        <aside className="grid gap-5 grid-cols-[minmax(0,1fr)] lg:sticky lg:top-24">
          {["ACTIVE", "PAUSED", "PENDING"].includes(sub.status) ? (
            <section className={`${card} p-5 sm:p-6 grid gap-3`} aria-label="Manage">
              {sub.status === "PENDING" ? <p className="text-sm font-semibold text-amber-700 bg-amber-50 rounded-2xl px-4 py-3">Waiting for the kitchen to confirm. You can cancel until then.</p> : null}
              {sub.status === "ACTIVE" ? <button type="button" onClick={() => { setActionError(null); setPauseOpen(true); }} className={btnGhost}><Pause size={16} /> Pause</button> : null}
              {sub.status === "PAUSED" ? (
                <button type="button" disabled={busy === "resume"} onClick={() => void run("resume")} className={btnPrimary}>{busy === "resume" ? <Spinner /> : <Play size={16} />} {busy === "resume" ? "Resuming…" : "Resume"}</button>
              ) : null}
              <button type="button" disabled={busy === "cancel"} onClick={() => { setActionError(null); setCancelOpen(true); }} className="inline-flex items-center justify-center gap-2 h-11 rounded-full border border-red-200 text-red-600 font-bold text-sm hover:bg-red-50 disabled:opacity-60"><XCircle size={16} /> {busy === "cancel" ? "Cancelling…" : "Cancel plan"}</button>
              {!pauseOpen && !cancelOpen ? <InlineError>{actionError}</InlineError> : null}
            </section>
          ) : null}

          <section className={`${card} p-5 sm:p-6`} aria-label="Plan details">
            <h2 className="font-extrabold text-lg mb-4">Plan details</h2>
            <div className="grid gap-2.5">
              <Row label="Diet" value={humanize(sub.foodType)} />
              <Row label="Meals per day" value={sub.mealsPerDay} />
              <Row label="Delivery days" value={sub.deliveryDays.length === 7 ? "Every day" : sub.deliveryDays.map((d) => DAY_SHORT[d]).join(", ")} />
              <Row label="Slot" value={humanize(sub.deliveryTime)} />
              <Row label="Starts" value={formatDate(sub.startDate)} />
              <Row label="Payment" value={sub.paymentMethod === "COD" ? "Cash on delivery" : humanize(sub.paymentMethod)} />
              <div className="border-t border-dashed border-slate-200 my-1.5" />
              <Row strong label={`Per ${cycle}`} value={inr(sub.pricePerCycle)} />
            </div>
            {sub.status === "PAUSED" ? <p className="mt-4 text-xs font-bold text-slate-500 bg-slate-50 rounded-xl px-3 py-2">{sub.pausedUntil ? `Paused until ${dayMonth(sub.pausedUntil)}` : "Paused indefinitely"}</p> : null}
            {sub.specialInstructions ? <p className="mt-3 text-sm text-slate-500"><span className="font-bold">Note:</span> {sub.specialInstructions}</p> : null}
          </section>
        </aside>
      </div>

      <Modal open={pauseOpen} onClose={() => setPauseOpen(false)} title="Pause this subscription">
        <p className="text-sm text-slate-600">Pick how long to pause, or leave it open-ended.</p>
        <div className="flex flex-wrap gap-2 mt-4" role="radiogroup" aria-label="Pause length">
          {PAUSE_DAYS.map((d) => (
            <button key={d} type="button" role="radio" aria-checked={pauseDays === d} onClick={() => setPauseDays(d)} className={dayChip(pauseDays === d)}>{d} days</button>
          ))}
          <button type="button" role="radio" aria-checked={pauseDays === null} onClick={() => setPauseDays(null)} className={dayChip(pauseDays === null)}>Indefinite</button>
        </div>
        <InlineError>{actionError}</InlineError>
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" className={btnGhost} onClick={() => setPauseOpen(false)}>Not now</button>
          <button type="button" disabled={busy === "pause"} onClick={() => void run("pause")} className={btnPrimary}>{busy === "pause" ? <Spinner /> : null} {busy === "pause" ? "Pausing…" : "Pause Subscription"}</button>
        </div>
      </Modal>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this subscription?">
        <p className="text-sm text-slate-600">Upcoming deliveries will stop. This cannot be undone.</p>
        <InlineError>{actionError}</InlineError>
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" className={btnGhost} onClick={() => setCancelOpen(false)}>Keep it</button>
          <button type="button" disabled={busy === "cancel"} onClick={() => void run("cancel")} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-60">{busy === "cancel" ? <Spinner /> : null} Cancel subscription</button>
        </div>
      </Modal>

      <SwapMealModal
        open={swap !== null}
        onClose={() => setSwap(null)}
        subscriptionId={sub.id}
        kitchenId={sub.kitchen.id}
        date={swap?.date ?? ""}
        initialMealId={swap?.mealId}
        onSwapped={() => void load()}
      />
    </div>
  );
}
