"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarHeart, ChevronRight, Palmtree, Plus } from "lucide-react";
import { subscriptionsApi } from "../../../lib/commerceApi";
import type { CustomerSubscriptionSummary } from "../../../lib/commerceTypes";
import OrdersTabs from "../_commerce/OrdersTabs";
import { WeekStrip, dayMonth } from "../_commerce/subsShared";
import { EmptyState, ErrorState, InlineError, Modal, PageTitle, Skeleton, Spinner, SubStatusPill, Thumb, btnGhost, btnPrimary, card, errMsg, humanize, inr } from "../_commerce/ui";

/** Same line as the app's hub row. */
function subHint(s: CustomerSubscriptionSummary): string {
  if (s.status === "PAUSED") return s.pausedUntil ? `Paused until ${dayMonth(s.pausedUntil)}` : "Paused indefinitely";
  if (s.status === "PENDING") return "Waiting for the kitchen to confirm";
  if (s.status === "ACTIVE") {
    const days = s.deliveryDays.length === 7 ? "Every day" : `${s.deliveryDays.length}x/week`;
    return `${days} · ${humanize(s.deliveryTime)} · ${inr(s.pricePerCycle)}/${s.billingCycle === "WEEKLY" ? "week" : "month"}`;
  }
  return humanize(s.status);
}

export default function SubscriptionsPage() {
  const [subs, setSubs] = useState<CustomerSubscriptionSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [vacation, setVacation] = useState(false);
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [vErr, setVErr] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSubs(await subscriptionsApi.list());
    } catch (e) {
      setError(errMsg(e, "Could not load your subscriptions."));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const pauseAll = async () => {
    setBusy(true);
    setVErr(null);
    try {
      const r = await subscriptionsApi.pauseAll(days);
      setVacation(false);
      setNotice(`Paused for vacation. ${r.pausedCount} subscription${r.pausedCount === 1 ? "" : "s"} paused until ${dayMonth(r.pausedUntil)}.`);
      await load();
    } catch (e) {
      setVErr(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const current = (subs ?? []).filter((s) => ["ACTIVE", "PAUSED", "PENDING"].includes(s.status));
  const past = (subs ?? []).filter((s) => ["CANCELLED", "REJECTED"].includes(s.status));
  const hasActive = current.some((s) => s.status === "ACTIVE");

  const Item = ({ s }: { s: CustomerSubscriptionSummary }) => (
    <li>
      <Link href={`/subscriptions/${s.id}`} className={`${card} p-4 sm:p-5 flex items-center gap-4 hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.18)] transition-shadow group focus-visible:outline-2 focus-visible:outline-[#12865F]`}>
        <Thumb src={s.kitchen.logoUrl} size={64} round="rounded-2xl" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-extrabold text-[17px] truncate group-hover:text-[#12865F] transition-colors">{s.kitchen.name}</p>
            <SubStatusPill status={s.status} />
          </div>
          <p className="text-sm text-slate-500 font-semibold truncate mt-0.5">{s.planName}</p>
          <p className="text-xs text-slate-400 font-semibold mt-0.5">{subHint(s)}</p>
          {s.status === "ACTIVE" || s.status === "PAUSED" ? <div className="mt-2.5"><WeekStrip days={s.deliveryDays} /></div> : null}
        </div>
        <ChevronRight size={20} className="text-slate-300 shrink-0 group-hover:text-[#12865F] transition-colors" />
      </Link>
    </li>
  );

  return (
    <div>
      <PageTitle
        title="Meal Plans"
        subtitle="Recurring meals from kitchens you trust."
        right={<Link href="/subscriptions/new" className={`${btnPrimary} !h-11 !px-4 sm:!px-6`}><Plus size={17} /> <span className="max-sm:hidden">Set Up a Meal Plan</span><span className="sm:hidden">New plan</span></Link>}
      />
      <OrdersTabs active="subscriptions" />

      {notice ? <p role="status" className="mb-5 rounded-2xl bg-[#EEFBF4] text-[#0C4A38] text-sm font-semibold px-4 py-3">{notice}</p> : null}

      {error && !subs ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : subs === null ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
      ) : subs.length === 0 ? (
        <EmptyState icon={<CalendarHeart size={44} strokeWidth={1.6} />} title="No meal plans yet" text="Set up a recurring plan with a kitchen you love and never think about today's meal again." href="/subscriptions/new" cta="Set Up a Meal Plan" />
      ) : (
        <div className="grid gap-8">
          {hasActive ? (
            <button type="button" onClick={() => setVacation(true)} className={`${card} p-4 sm:p-5 flex items-center gap-3 text-left bg-gradient-to-r from-[#F2FBF6] to-white hover:shadow-[0_10px_28px_-10px_rgba(15,23,42,0.18)] transition-shadow focus-visible:outline-2 focus-visible:outline-[#12865F]`}>
              <span className="w-10 h-10 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Palmtree size={19} /></span>
              <span className="flex-1"><span className="block font-extrabold">Going away?</span><span className="block text-sm text-slate-500 font-medium">Pause all your active meal plans for a vacation</span></span>
              <span className="hidden sm:inline-flex items-center h-10 px-5 rounded-full ring-1 ring-slate-200 bg-white text-sm font-bold text-slate-700">Pause All for Vacation</span>
              <ChevronRight size={18} className="text-slate-300 sm:hidden" />
            </button>
          ) : null}
          {current.length ? <section aria-label="Current subscriptions"><ul className="grid gap-4 lg:grid-cols-2">{current.map((s) => <Item key={s.id} s={s} />)}</ul></section> : null}
          {past.length ? (
            <section aria-label="Past subscriptions">
              <h2 className="font-extrabold text-slate-500 text-sm uppercase tracking-wide mb-3">Past</h2>
              <ul className="grid gap-4 lg:grid-cols-2 opacity-80">{past.map((s) => <Item key={s.id} s={s} />)}</ul>
            </section>
          ) : null}
        </div>
      )}

      <Modal open={vacation} onClose={() => setVacation(false)} title="Pause for vacation">
        <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400 -mt-2 mb-2">Vacation mode</p>
        <p className="text-sm text-slate-600">Every active subscription pauses together and resumes automatically on the date below.</p>
        <div className="flex gap-2 mt-4" role="radiogroup" aria-label="Pause length">
          {[7, 14, 30].map((d) => (
            <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} className={`h-10 px-5 rounded-full text-sm font-bold ${days === d ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-600"}`}>{d} days</button>
          ))}
        </div>
        {vErr ? <InlineError>{`Could not pause: ${vErr}`}</InlineError> : null}
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" className={btnGhost} onClick={() => setVacation(false)}>Not now</button>
          <button type="button" disabled={busy} onClick={() => void pauseAll()} className={btnPrimary}>{busy ? <Spinner /> : null} {busy ? "Pausing…" : `Pause for ${days} days`}</button>
        </div>
      </Modal>
    </div>
  );
}
