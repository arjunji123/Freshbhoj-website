"use client";
import { useState } from "react";
import { Ban, Pause, Play, SkipForward } from "lucide-react";
import { AdminApiError, adminGet, adminPost } from "../../../../lib/admin/adminApi";
import { adminCache, useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import type { SubscriptionDetail, SubscriptionStatus, Weekday } from "../../../../lib/admin/api/subscriptions";
import { formatDate, formatMoney, istDateString, shiftIstDate } from "../../../../lib/admin/format";
import { Button, ConfirmDialog, DateTime, Drawer, ErrorState, FormField, Input, KeyValueGrid, Modal, Money, StatusBadge, Tabs, Textarea, cn, Can } from "../../_ui";
import { Block, CheckRow, DrawerSkeleton, Empty, KLink, Line, Note, ULink, pretty } from "../shared";

const DAYS: Array<[Weekday, string]> = [["MONDAY", "Mon"], ["TUESDAY", "Tue"], ["WEDNESDAY", "Wed"], ["THURSDAY", "Thu"], ["FRIDAY", "Fri"], ["SATURDAY", "Sat"], ["SUNDAY", "Sun"]];
export const subTone = (s: SubscriptionStatus) => (s === "ACTIVE" ? "green" : s === "PENDING" || s === "PAUSED" ? "amber" : "red") as "green" | "amber" | "red";
export function SubStatus({ status, pausedUntil }: { status: SubscriptionStatus; pausedUntil?: string | null }) {
  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <StatusBadge status={status} tone={subTone(status)} />
      {status === "PAUSED" && pausedUntil && <span className="text-[11.5px] text-[#8A6A00]">until {formatDate(pausedUntil)}</span>}
    </span>
  );
}
export const daysText = (days: Weekday[]) => DAYS.filter(([d]) => days.includes(d)).map(([, l]) => l).join(" ");
export function DayStrip({ days, compact }: { days: Weekday[]; compact?: boolean }) {
  return (
    <div className={cn("flex", compact ? "gap-0.5" : "gap-1")} aria-label={`Delivers ${days.join(", ")}`}>
      {DAYS.map(([d, l]) => (
        <span key={d} className={cn("grid place-items-center font-bold", compact ? "h-6 w-6 rounded-md text-[11px]" : "h-8 min-w-[38px] flex-1 rounded-lg text-[12px]", days.includes(d) ? "bg-[#12865F] text-white" : "bg-[#F1F5F3] text-[#A3B0AA]")}>
          {compact ? l[0] : l}
        </span>
      ))}
    </div>
  );
}

const key = (id: string) => `subscriptions/detail/${id}`;
const ymd = (iso: string) => iso.slice(0, 10);

export type SubAct = "pause" | "resume" | "cancel";
export interface SubRef { id: string; status: SubscriptionStatus; planName: string; paymentMethod: string }

export function useSubscriptionActions() {
  const [st, setSt] = useState<{ kind: SubAct; sub: SubRef } | null>(null);
  const close = () => setSt(null);
  const dialogs = st && (
    <>
      {st.kind === "pause" && <PauseDialog sub={st.sub} onClose={close} />}
      {st.kind === "resume" && <ResumeDialog sub={st.sub} onClose={close} />}
      {st.kind === "cancel" && <CancelDialog sub={st.sub} onClose={close} />}
    </>
  );
  return { open: (kind: SubAct, sub: SubRef) => setSt({ kind, sub }), dialogs };
}
const opts = { invalidate: ["subscriptions"], onError: () => adminCache.invalidate("subscriptions") };

function PauseDialog({ sub, onClose }: { sub: SubRef; onClose: () => void }) {
  const [until, setUntil] = useState("");
  const m = useAdminMutation((v: { until?: string }) => adminPost(`/admin/subscriptions/${sub.id}/pause`, v), { ...opts, successMessage: "Subscription paused" });
  const min = shiftIstDate(1);
  const bad = !!until && until < min;
  const go = async () => { try { await m.mutateAsync({ until: until || undefined }); onClose(); } catch { /* toasted */ } };
  return (
    <Modal open onClose={m.loading ? () => {} : onClose} size="sm" title="Pause subscription"
      footer={<><Button variant="secondary" onClick={onClose} disabled={m.loading}>Cancel</Button><Button variant="primary" onClick={go} loading={m.loading} disabled={bad}>{until ? `Pause until ${formatDate(until)}` : "Pause indefinitely"}</Button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-[13.5px] leading-relaxed text-[#3D4D47]">While paused no deliveries are dispatched and no new cycle is billed. Resuming restores the schedule and billing.</p>
        <FormField label="Resume automatically on (optional)" hint="Leave empty to stay paused until you resume it." error={bad ? "Choose a future date" : null}>
          {({ id }) => <Input id={id} type="date" min={min} value={until} onChange={(e) => setUntil(e.target.value)} />}
        </FormField>
      </div>
    </Modal>
  );
}
function ResumeDialog({ sub, onClose }: { sub: SubRef; onClose: () => void }) {
  const m = useAdminMutation(() => adminPost(`/admin/subscriptions/${sub.id}/resume`), { ...opts, successMessage: "Subscription resumed" });
  return <ConfirmDialog open onClose={onClose} title="Resume this subscription?" confirmLabel="Resume" description="Deliveries and billing restart immediately: upcoming delivery dates are scheduled again and any cycle due is billed." onConfirm={() => m.mutateAsync()} />;
}
function CancelDialog({ sub, onClose }: { sub: SubRef; onClose: () => void }) {
  const q = useAdminQuery<SubscriptionDetail>(key(sub.id), (signal) => adminGet(`/admin/subscriptions/${sub.id}`, undefined, { signal }), { keepPreviousData: false, staleTime: 0 });
  const d = q.data;
  const wallet = sub.paymentMethod === "WALLET";
  const pending = sub.status === "PENDING";
  const refundable = d ? Math.max(0, d.billing.totalBilled - d.billing.refunded) : 0;
  const [refund, setRefund] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const n = Number(amount);
  const needAmount = refund && !pending;
  const amtErr = needAmount && amount ? (!Number.isInteger(n) || n < 1 ? "Enter a whole number of rupees" : n > refundable ? `At most ${formatMoney(refundable)} can be refunded` : null) : null;
  const m = useAdminMutation((v: { reason: string; refund: boolean; refundAmountRs?: number }) => adminPost<{ refunded: number }>(`/admin/subscriptions/${sub.id}/cancel`, v), { ...opts, successMessage: (r) => (r.refunded ? `Subscription cancelled, ${formatMoney(r.refunded)} refunded to the wallet` : "Subscription cancelled") });
  const ok = reason.trim() && (!needAmount || (!!amount && !amtErr)) && (!needAmount || !!d);
  const go = async () => { try { await m.mutateAsync({ reason: reason.trim(), refund, ...(needAmount ? { refundAmountRs: n } : {}) }); onClose(); } catch { /* toasted */ } };
  return (
    <Modal open onClose={m.loading ? () => {} : onClose} title={`Cancel ${sub.planName}?`}
      footer={<><Button variant="secondary" onClick={onClose} disabled={m.loading}>Keep subscription</Button><Button variant="danger" onClick={go} loading={m.loading} disabled={!ok}>Cancel subscription</Button></>}>
      <div className="flex flex-col gap-4">
        <p className="text-[13.5px] leading-relaxed text-[#3D4D47]">Stops all future deliveries and billing for good. Delivered meals are not affected.</p>
        <FormField label="Reason" required>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Recorded in the audit log" data-autofocus />
        </FormField>
        <CheckRow checked={refund} onChange={setRefund} disabled={!wallet} label="Refund to the customer's wallet"
          hint={!wallet ? <>Not available: this subscription is paid by <b>{pretty(sub.paymentMethod)}</b>. Only wallet-paid subscriptions can be refunded to the wallet.</> : pending ? <>This request was never approved, so the <b>first cycle and any coins used are returned automatically</b> in full.</> : <>For an {sub.status.toLowerCase()} subscription you choose the amount (whole rupees), up to what was billed minus what was already refunded.</>} />
        {needAmount && wallet && (
          <FormField label="Refund amount (₹)" required error={amtErr} hint={d ? `Billed ${formatMoney(d.billing.totalBilled)} · already refunded ${formatMoney(d.billing.refunded)} · refundable ${formatMoney(refundable)}` : "Loading billing…"}>
            {({ id, invalid }) => (
              <div className="flex gap-2">
                <Input id={id} type="number" inputMode="numeric" min={1} max={refundable} value={amount} invalid={invalid} onChange={(e) => setAmount(e.target.value.replace(/\D/g, ""))} />
                <Button variant="secondary" disabled={!refundable} onClick={() => setAmount(String(refundable))}>Max</Button>
              </div>
            )}
          </FormField>
        )}
      </div>
    </Modal>
  );
}

function SkipDialog({ id, date, onClose }: { id: string; date: string; onClose: () => void }) {
  const m = useAdminMutation((v: { reason?: string }) => adminPost(`/admin/subscriptions/${id}/deliveries/${date}/skip`, v), { ...opts, successMessage: `Delivery on ${formatDate(date)} skipped` });
  return <ConfirmDialog open onClose={onClose} tone="danger" title={`Skip delivery on ${formatDate(date)}?`} confirmLabel="Skip delivery" reason="required" reasonLabel="Reason (shown to the customer)" description="This one delivery will not be dispatched. It does not change billing or the rest of the schedule." onConfirm={(reason) => m.mutateAsync({ reason }).catch((e) => { if (e instanceof AdminApiError && e.status === 409) onClose(); throw e; })} />;
}

type TabId = "overview" | "deliveries" | "billing" | "wallet" | "history";

export function SubscriptionDrawer({ id, onClose, actions }: { id: string | null; onClose: () => void; actions: ReturnType<typeof useSubscriptionActions> }) {
  const [tab, setTab] = useState<TabId>("overview");
  const [last, setLast] = useState(id);
  const [skip, setSkip] = useState<string | null>(null);
  const [pick, setPick] = useState("");
  if (id !== last) { setLast(id); setTab("overview"); }
  const q = useAdminQuery<SubscriptionDetail>(id ? key(id) : null, (signal) => adminGet(`/admin/subscriptions/${id}`, undefined, { signal }), { keepPreviousData: false, staleTime: 5_000 });
  const s = q.data && q.data.id === id ? q.data : undefined;
  const ref: SubRef | null = s ? { id: s.id, status: s.status, planName: s.planName, paymentMethod: s.paymentMethod } : null;
  const today = istDateString();
  const horizon = shiftIstDate(60);
  const canSkipAny = s && (s.status === "ACTIVE" || s.status === "PAUSED");
  return (
    <Drawer open={!!id} onClose={onClose} width="xl" title={s ? s.planName : "Subscription"} description={s ? <>{s.customer.fullName || s.customer.phone} · {s.kitchen.name}</> : undefined} headerExtra={s && <SubStatus status={s.status} pausedUntil={s.pausedUntil} />}
      footer={s && ref ? (
        <>
          {s.status === "ACTIVE" && <Button perm="subscriptions:write" variant="secondary" onClick={() => actions.open("pause", ref)} leftIcon={<Pause className="h-4 w-4" />} className="sm:mr-auto">Pause</Button>}
          {(s.status === "ACTIVE" || s.status === "PAUSED" || s.status === "PENDING") && <Button perm="subscriptions:write" variant="dangerSoft" onClick={() => actions.open("cancel", ref)} leftIcon={<Ban className="h-4 w-4" />} className={s.status === "ACTIVE" ? "" : "sm:mr-auto"}>Cancel subscription</Button>}
          {s.status === "PAUSED" && <Button perm="subscriptions:write" variant="primary" onClick={() => actions.open("resume", ref)} leftIcon={<Play className="h-4 w-4" />}>Resume</Button>}
        </>
      ) : undefined}>
      {q.error && !s ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !s ? <DrawerSkeleton /> : (
        <div className="flex flex-col gap-4">
          {s.status === "PAUSED" && <Note tone="warn">{s.pauseExpired ? "The pause end date has passed; this resumes automatically on the next run." : s.pausedUntil ? `Paused until ${formatDate(s.pausedUntil)}, then resumes automatically.` : "Paused indefinitely. Resume it manually."}</Note>}
          {s.status === "PENDING" && <Note>Waiting for the kitchen to approve this request.</Note>}
          <Tabs ariaLabel="Subscription sections" value={tab} onChange={(t) => setTab(t as TabId)} items={[
            { id: "overview", label: "Overview" },
            { id: "deliveries", label: "Deliveries", count: s.deliveryCounts.total },
            { id: "billing", label: "Billing", count: s.billingEvents.length },
            { id: "wallet", label: "Wallet", count: s.walletTransactions.length },
            { id: "history", label: "History", count: s.adminHistory.length },
          ]} />
          <div key={tab} className="adm-fade">
            {tab === "overview" && (
              <div className="flex flex-col gap-4">
                <Block title="Schedule">
                  <DayStrip days={s.schedule.deliveryDays} />
                  <div className="mt-3"><KeyValueGrid columns={3} items={[
                    { label: "Slot", value: pretty(s.schedule.deliveryTime) },
                    { label: "Meals per day", value: s.schedule.mealsPerDay },
                    { label: "Starts", value: formatDate(s.schedule.startDate) },
                  ]} /></div>
                </Block>
                <div className="grid gap-4 md:grid-cols-2">
                  <Block title="Customer"><div className="text-[14.5px]"><ULink id={s.customer.id} name={s.customer.fullName || "Unnamed"} /></div><div className="mt-1 text-[13px] text-[#5B6B65]">{s.customer.phone}{s.customer.email && <div className="break-all">{s.customer.email}</div>}</div></Block>
                  <Block title="Kitchen"><div className="text-[14.5px]"><KLink id={s.kitchen.id} name={s.kitchen.name} /></div>{s.kitchen.contactPhone && <div className="mt-1 text-[13px] text-[#5B6B65]">{s.kitchen.contactPhone}</div>}</Block>
                </div>
                <KeyValueGrid columns={3} items={[
                  { label: "Plan", value: s.plan ? s.plan.name : `${s.planName} (custom)` },
                  { label: "Food type", value: pretty(s.foodType) },
                  { label: "Billing", value: <><Money value={s.pricePerCycle} /> / {s.billingCycle.toLowerCase()}</> },
                  { label: "Payment", value: pretty(s.paymentMethod) },
                  { label: "Requested", value: <DateTime value={s.createdAt} /> },
                  { label: "Approved", value: s.approvedAt ? <DateTime value={s.approvedAt} /> : null },
                  { label: "Paused", value: s.pausedAt ? <DateTime value={s.pausedAt} /> : null },
                  { label: "Cancelled", value: s.cancelledAt ? <DateTime value={s.cancelledAt} /> : null },
                ]} />
              </div>
            )}
            {tab === "deliveries" && (
              <div className="flex flex-col gap-3">
                <div className="grid grid-cols-3 gap-2 text-center">
                  {([["Scheduled", s.deliveryCounts.scheduled], ["Dispatched", s.deliveryCounts.dispatched], ["Skipped", s.deliveryCounts.skipped]] as const).map(([l, v]) => <div key={l} className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] p-2.5"><div className="text-[18px] font-bold tabular-nums">{v}</div><div className="text-[12px] text-[#6B7A74]">{l}</div></div>)}
                </div>
                {s.deliveries.length === 0 ? <Empty>No deliveries generated yet.</Empty> : (
                  <ul className="divide-y divide-[#EEF2F0] rounded-xl border border-[#E6ECE9]">
                    {s.deliveries.map((dl) => {
                      const date = ymd(dl.date);
                      const can = canSkipAny && dl.status === "SCHEDULED" && date >= today && date <= horizon;
                      return (
                        <li key={dl.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-semibold">{new Date(dl.date).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" })}{date === today && <span className="ml-2 rounded bg-[#E6F6EF] px-1.5 py-px text-[11px] font-bold text-[#0C6446]">TODAY</span>}</div>
                            <div className="truncate text-[12.5px] text-[#6B7A74]">{dl.meal?.name ?? "Kitchen's choice"}{dl.skipReason && ` · ${dl.skipReason}`}</div>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <StatusBadge status={dl.status} tone={dl.status === "DISPATCHED" ? "green" : dl.status === "SKIPPED" ? "gray" : "amber"} />
                            {can && <Button perm="subscriptions:write" size="sm" variant="secondary" onClick={() => setSkip(date)} leftIcon={<SkipForward className="h-3.5 w-3.5" />}>Skip</Button>}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                {canSkipAny && (
                  <Can perm="subscriptions:write"><div className="rounded-xl border border-dashed border-[#DDE5E1] p-3">
                    <div className="mb-2 text-[13px] font-semibold">Skip an upcoming date</div>
                    <div className="flex gap-2">
                      <Input type="date" aria-label="Date to skip" min={today} max={horizon} value={pick} onChange={(e) => setPick(e.target.value)} />
                      <Button variant="secondary" disabled={!pick || pick < today || pick > horizon} onClick={() => setSkip(pick)}>Skip</Button>
                    </div>
                    <p className="mt-2 text-[12.5px] text-[#6B7A74]">Any delivery day of this plan from today up to 60 days ahead. Dates that are not a delivery day are rejected.</p>
                  </div></Can>
                )}
              </div>
            )}
            {tab === "billing" && (
              <div className="flex flex-col gap-4">
                <Block title="Summary">
                  <Line label="Cycles billed" value={s.billing.cycles} />
                  <Line label="Total billed" value={<Money value={s.billing.totalBilled} />} />
                  <Line label="Refunded to wallet" value={<Money value={s.billing.refunded} />} tone={s.billing.refunded ? "neg" : "muted"} />
                  <Line label="Net" value={<Money value={s.billing.totalBilled - s.billing.refunded} />} strong />
                </Block>
                <Block title="Billing events">
                  {s.billingEvents.length === 0 ? <Empty>Nothing billed yet.</Empty> : <ul className="divide-y divide-[#EEF2F0]">{s.billingEvents.map((b) => <li key={b.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]"><span>Cycle from {formatDate(b.cycleStart)}</span><span className="flex items-center gap-2"><Money value={b.amount} className="font-semibold" /><StatusBadge status={b.paymentStatus} /></span></li>)}</ul>}
                </Block>
              </div>
            )}
            {tab === "wallet" && (
              s.walletTransactions.length === 0 ? <Empty>No wallet movement for this subscription.</Empty> : (
                <ul className="divide-y divide-[#EEF2F0] rounded-xl border border-[#E6ECE9] px-3.5">
                  {s.walletTransactions.map((t) => <li key={t.id} className="flex items-start justify-between gap-3 py-2.5"><div className="min-w-0"><div className="text-[13.5px] font-semibold">{pretty(t.reason)}</div>{t.description && <div className="truncate text-[12.5px] text-[#6B7A74]">{t.description}</div>}<DateTime value={t.createdAt} className="text-[12px] text-[#8A9791]" /></div><span className={cn("shrink-0 font-bold", t.type === "CREDIT" ? "text-[#0C6446]" : "text-[#B42323]")}>{t.type === "CREDIT" ? "+" : "−"}<Money value={t.amountRs} /></span></li>)}
                </ul>
              )
            )}
            {tab === "history" && (
              s.adminHistory.length === 0 ? <Empty>No admin actions on this subscription.</Empty> : (
                <ul className="space-y-3">
                  {s.adminHistory.map((h, i) => <li key={i} className="rounded-xl border border-[#E6ECE9] p-3 text-[13.5px]"><b>{pretty(h.action.replace("subscription.", "").replace("-", " "))}</b> <DateTime value={h.at} className="ml-1 text-[12px] text-[#8A9791]" /><div className="mt-0.5 text-[12.5px] text-[#5B6B65]">{[h.reason, h.date && `Delivery ${h.date}`, h.until && `until ${h.until}`, h.refunded ? `refunded ${formatMoney(h.refunded)}` : null, h.previousStatus && `was ${h.previousStatus.toLowerCase()}`].filter(Boolean).join(" · ")}</div></li>)}
                </ul>
              )
            )}
          </div>
        </div>
      )}
      {skip && id && <SkipDialog id={id} date={skip} onClose={() => setSkip(null)} />}
    </Drawer>
  );
}
