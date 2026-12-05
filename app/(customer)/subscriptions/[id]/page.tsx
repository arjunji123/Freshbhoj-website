"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Pause, Play, XCircle } from "lucide-react";
import { subscriptionsApi } from "../../../../lib/commerceApi";
import type { CustomerSubscriptionDetail } from "../../../../lib/commerceTypes";
import { DAY_SHORT, ErrorState, InlineError, Modal, Row, Skeleton, Spinner, SubStatusPill, Thumb, btnGhost, btnPrimary, card, errMsg, formatDate, humanize, inr } from "../../_commerce/ui";

export default function SubscriptionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [sub, setSub] = useState<CustomerSubscriptionDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [pauseDays, setPauseDays] = useState<number | null>(7);
  const [busy, setBusy] = useState<null | "pause" | "resume" | "cancel">(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSub(await subscriptionsApi.detail(id));
    } catch (e) {
      setError(errMsg(e, "Could not load this subscription."));
    }
  }, [id]);
  useEffect(() => {
    void load();
  }, [load]);

  const run = async (kind: "pause" | "resume" | "cancel") => {
    setBusy(kind);
    setActionError(null);
    try {
      const next = kind === "pause" ? await subscriptionsApi.pause(id, pauseDays ?? undefined) : kind === "resume" ? await subscriptionsApi.resume(id) : await subscriptionsApi.cancel(id);
      setSub(next);
      setPauseOpen(false);
      setCancelOpen(false);
    } catch (e) {
      setActionError(errMsg(e));
    } finally {
      setBusy(null);
    }
  };

  const back = (
    <Link href="/subscriptions" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mb-3">
      <ArrowLeft size={16} /> All subscriptions
    </Link>
  );

  if (!sub)
    return error ? (
      <div>{back}<ErrorState message={error} onRetry={() => void load()} /></div>
    ) : (
      <div aria-busy="true">{back}<Skeleton className="h-10 w-72 mb-6" /><div className="grid gap-6 lg:grid-cols-[1fr_380px]"><Skeleton className="h-96" /><Skeleton className="h-64" /></div></div>
    );

  const upcoming = sub.deliverySchedule.slice(0, 14);
  const cycle = sub.billingCycle === "WEEKLY" ? "week" : "month";

  return (
    <div>
      {back}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Thumb src={sub.kitchen.logoUrl} size={52} />
        <div>
          <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">{sub.kitchen.name}</h1>
          <p className="text-sm text-slate-500 font-semibold">{sub.planName}</p>
        </div>
        <SubStatusPill status={sub.status} />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] items-start">
        <div className="grid gap-5">
          <section className={`${card} p-5 lg:p-6`} aria-label="Upcoming deliveries">
            <h2 className="font-extrabold text-lg mb-4">Delivery schedule</h2>
            {sub.status === "PENDING" ? <p className="text-sm font-semibold text-amber-700 bg-amber-50 rounded-2xl px-4 py-3 mb-4">The kitchen has not confirmed this request yet. We will notify you as soon as they do.</p> : null}
            {sub.status === "REJECTED" && sub.rejectionReason ? <p className="text-sm font-semibold text-red-700 bg-red-50 rounded-2xl px-4 py-3 mb-4">Declined: {sub.rejectionReason}</p> : null}
            {upcoming.length === 0 ? (
              <p className="text-sm text-slate-500">No deliveries scheduled yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {upcoming.map((d) => (
                  <li key={d.date} className="flex items-center gap-4 py-3">
                    <div className="w-14 text-center rounded-xl bg-slate-50 py-1.5">
                      <p className="text-[10px] font-extrabold uppercase text-slate-400">{new Date(d.date).toLocaleDateString("en-IN", { weekday: "short" })}</p>
                      <p className="font-extrabold leading-none">{new Date(d.date).getDate()}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-bold truncate">{d.meal?.name ?? "Kitchen's choice"}</p>
                      <p className="text-xs text-slate-400 font-semibold">{d.status === "SKIPPED" ? `Skipped${d.skipReason ? `: ${d.skipReason}` : ""}` : d.status === "DISPATCHED" ? "On its way / delivered" : "Scheduled"}</p>
                    </div>
                    {d.meal?.images?.[0] ? <Thumb src={d.meal.images[0]} size={44} /> : null}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {sub.billingHistory.length ? (
            <section className={`${card} p-5 lg:p-6`} aria-label="Billing history">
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

        <aside className="grid gap-5 lg:sticky lg:top-[92px]">
          <section className={`${card} p-5`} aria-label="Plan details">
            <h2 className="font-extrabold text-lg mb-4">Plan details</h2>
            <div className="grid gap-2.5">
              <Row label="Diet" value={humanize(sub.foodType)} />
              <Row label="Meals per day" value={sub.mealsPerDay} />
              <Row label="Delivery days" value={sub.deliveryDays.length === 7 ? "Every day" : sub.deliveryDays.map((d) => DAY_SHORT[d]).join(", ")} />
              <Row label="Slot" value={humanize(sub.deliveryTime)} />
              <Row label="Starts" value={formatDate(sub.startDate)} />
              <Row label="Payment" value={humanize(sub.paymentMethod)} />
              <div className="h-px bg-slate-100 my-1" />
              <Row strong label={`Per ${cycle}`} value={inr(sub.pricePerCycle)} />
            </div>
            {sub.status === "PAUSED" ? <p className="mt-4 text-xs font-bold text-slate-500 bg-slate-50 rounded-xl px-3 py-2">{sub.pausedUntil ? `Paused until ${formatDate(sub.pausedUntil)}` : "Paused until you resume"}</p> : null}
            {sub.specialInstructions ? <p className="mt-3 text-sm text-slate-500"><span className="font-bold">Note:</span> {sub.specialInstructions}</p> : null}
          </section>

          {["ACTIVE", "PAUSED", "PENDING"].includes(sub.status) ? (
            <section className={`${card} p-5 grid gap-3`} aria-label="Manage">
              {sub.status === "ACTIVE" ? <button type="button" onClick={() => setPauseOpen(true)} className={btnGhost}><Pause size={16} /> Pause</button> : null}
              {sub.status === "PAUSED" ? (
                <button type="button" disabled={busy === "resume"} onClick={() => void run("resume")} className={btnPrimary}>{busy === "resume" ? <Spinner /> : <Play size={16} />} Resume now</button>
              ) : null}
              <button type="button" onClick={() => setCancelOpen(true)} className="inline-flex items-center justify-center gap-2 h-11 rounded-full border-2 border-red-200 text-red-600 font-bold text-sm hover:bg-red-50"><XCircle size={16} /> Cancel plan</button>
              {!pauseOpen && !cancelOpen ? <InlineError>{actionError}</InlineError> : null}
            </section>
          ) : null}
        </aside>
      </div>

      <Modal open={pauseOpen} onClose={() => setPauseOpen(false)} title="Pause this subscription">
        <p className="text-sm text-slate-600">Pick how long to pause, or leave it open-ended.</p>
        <div className="flex flex-wrap gap-2 mt-4" role="radiogroup" aria-label="Pause length">
          {[7, 14, 30].map((d) => (
            <button key={d} type="button" role="radio" aria-checked={pauseDays === d} onClick={() => setPauseDays(d)} className={`h-10 px-5 rounded-full border-2 text-sm font-bold ${pauseDays === d ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 text-slate-600"}`}>{d} days</button>
          ))}
          <button type="button" role="radio" aria-checked={pauseDays === null} onClick={() => setPauseDays(null)} className={`h-10 px-5 rounded-full border-2 text-sm font-bold ${pauseDays === null ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 text-slate-600"}`}>Indefinite</button>
        </div>
        <InlineError>{actionError}</InlineError>
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" className={btnGhost} onClick={() => setPauseOpen(false)}>Not now</button>
          <button type="button" disabled={busy === "pause"} onClick={() => void run("pause")} className={btnPrimary}>{busy === "pause" ? <Spinner /> : null} Pause subscription</button>
        </div>
      </Modal>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this subscription?">
        <p className="text-sm text-slate-600">Upcoming deliveries will stop. You can always set up a new plan later.</p>
        <InlineError>{actionError}</InlineError>
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" className={btnGhost} onClick={() => setCancelOpen(false)}>Keep it</button>
          <button type="button" disabled={busy === "cancel"} onClick={() => void run("cancel")} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-60">{busy === "cancel" ? <Spinner /> : null} Cancel subscription</button>
        </div>
      </Modal>
    </div>
  );
}
