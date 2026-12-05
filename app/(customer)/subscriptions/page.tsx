"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CalendarHeart, ChevronRight, Palmtree, Plus } from "lucide-react";
import { subscriptionsApi } from "../../../lib/commerceApi";
import type { CustomerSubscriptionSummary } from "../../../lib/commerceTypes";
import OrdersTabs from "../_commerce/OrdersTabs";
import { dayMonth } from "../_commerce/subsShared";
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
      <Link href={`/subscriptions/${s.id}`} className={`${card} p-5 flex items-center gap-4 hover:border-[#12865F] transition-colors group`}>
        <Thumb src={s.kitchen.logoUrl} size={56} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="font-extrabold truncate group-hover:text-[#12865F]">{s.kitchen.name}</p>
            <SubStatusPill status={s.status} />
          </div>
          <p className="text-sm text-slate-500 font-medium truncate">{s.planName}</p>
          <p className="text-xs text-slate-400 font-semibold mt-0.5">{subHint(s)}</p>
        </div>
        <ChevronRight size={18} className="text-slate-300" />
      </Link>
    </li>
  );

  return (
    <div>
      <PageTitle
        title="Meal Plans"
        subtitle="Recurring meals from kitchens you trust."
        right={<Link href="/subscriptions/new" className={btnPrimary}><Plus size={17} /> Set Up a Meal Plan</Link>}
      />
      <OrdersTabs active="subscriptions" />

      {notice ? <p role="status" className="mb-5 rounded-2xl bg-[#EEFBF4] text-[#0C4A38] text-sm font-semibold px-4 py-3">{notice}</p> : null}

      {error && !subs ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : subs === null ? (
        <div className="grid gap-4" aria-busy="true"><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
      ) : subs.length === 0 ? (
        <EmptyState icon={<CalendarHeart size={36} />} title="No meal plans yet" text="Set up a recurring plan with a kitchen you love and never think about today's meal again." href="/subscriptions/new" cta="Set Up a Meal Plan" />
      ) : (
        <div className="grid gap-8 max-w-4xl">
          {hasActive ? (
            <button type="button" onClick={() => setVacation(true)} className={`${card} p-4 flex items-center gap-3 text-left hover:border-[#12865F]`}>
              <span className="w-10 h-10 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Palmtree size={19} /></span>
              <span className="flex-1"><span className="block font-extrabold">Going away?</span><span className="block text-sm text-slate-500 font-medium">Pause all your active meal plans for a vacation</span></span>
              <span className="hidden sm:inline-flex items-center h-10 px-5 rounded-full border-2 border-slate-200 bg-white text-sm font-bold text-slate-700">Pause All for Vacation</span>
              <ChevronRight size={18} className="text-slate-300 sm:hidden" />
            </button>
          ) : null}
          {current.length ? <section aria-label="Current subscriptions"><ul className="grid gap-3">{current.map((s) => <Item key={s.id} s={s} />)}</ul></section> : null}
          {past.length ? (
            <section aria-label="Past subscriptions">
              <h2 className="font-extrabold text-slate-500 text-sm uppercase tracking-wide mb-3">Past</h2>
              <ul className="grid gap-3 opacity-80">{past.map((s) => <Item key={s.id} s={s} />)}</ul>
            </section>
          ) : null}
        </div>
      )}

      <Modal open={vacation} onClose={() => setVacation(false)} title="Pause for vacation">
        <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400 -mt-2 mb-2">Vacation mode</p>
        <p className="text-sm text-slate-600">Every active subscription pauses together and resumes automatically on the date below.</p>
        <div className="flex gap-2 mt-4" role="radiogroup" aria-label="Pause length">
          {[7, 14, 30].map((d) => (
            <button key={d} type="button" role="radio" aria-checked={days === d} onClick={() => setDays(d)} className={`h-10 px-5 rounded-full border-2 text-sm font-bold ${days === d ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 text-slate-600"}`}>{d} days</button>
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
