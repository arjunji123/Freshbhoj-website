"use client";

import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import Link from "next/link";
import { useCallback, useMemo, useState } from "react";
import { BadgeCheck, CalendarClock, Eye, Play, XCircle } from "lucide-react";
import { adminDownload, adminGet, adminPost, type Paged } from "../../../../lib/admin/adminApi";
import { adminCache, useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import type { PayoutBatchResult, PayoutDetail, PayoutRow, PayoutStatus } from "../../../../lib/admin/api/payments";
import { Button, ConfirmDialog, DataTable, DateTime, Drawer, ErrorState, FilterBar, KeyValueGrid, Money, PageHeader, StatusBadge, Tabs, type Column, type FilterDef } from "../../_ui";
import { AdvChips, Block, DrawerSkeleton, Empty, KLink, MoreFilters, Note, UtrDialog, apiQuery, sortFromUrl, useAdvChips, useStatusCounts, type AdvField } from "../../_commerce/shared";
import { formatMoney } from "../../../../lib/admin/format";

const STATUSES: PayoutStatus[] = ["REQUESTED", "PROCESSING", "PAID", "FAILED"];
const LABEL: Record<PayoutStatus, string> = { REQUESTED: "Requested", PROCESSING: "Processing", PAID: "Paid", FAILED: "Failed" };
const FILTERS: FilterDef[] = [{ type: "dateRange", label: "Requested" }];
const ADV: AdvField[] = [{ type: "kitchen", idKey: "kitchenId", nameKey: "kitchenName", label: "Kitchen" }];
type Act = { kind: "process" | "paid" | "reject"; p: Pick<PayoutRow, "id" | "amount" | "kitchen"> };

export default function PayoutsPage() {
  const url = useUrlState({ limit: 20 });
  const status = url.get("status");
  const query = { ...apiQuery(url.params), page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = sortFromUrl(url.get);
  const list = useAdminQuery<Paged<PayoutRow>>(`payouts?${JSON.stringify(query)}`, (signal) => adminGet("/admin/payments/payouts", query, { signal }));
  const counts = useStatusCounts("payouts", "/admin/payments/payouts", STATUSES);
  const chips = useAdvChips(ADV, url.params, url.set);
  const [act, setAct] = useState<Act | null>(null);
  const money = useAdminAuth().can("payments:money");
  const [batchOpen, setBatchOpen] = useState(false);
  const batch = useAdminMutation(() => adminPost<PayoutBatchResult>("/admin/payments/payout-batches/run"), {
    invalidate: ["payouts", "payments"],
    successMessage: (r) => (r.created ? `Weekly batch: ${r.created} payout(s) created (${formatMoney(r.totalAmount)})` : "Weekly batch ran: nothing new to create"),
  });
  const urlSet = url.set;
  const openId = url.get("open") || null;
  const setOpen = useCallback((id: string | null) => urlSet({ open: id }, { keepPage: true }), [urlSet]);

  const done = { invalidate: ["payouts", "payments"], onError: () => adminCache.invalidate("payouts") };
  const process = useAdminMutation((id: string) => adminPost(`/admin/payments/payouts/${id}/process`), { ...done, successMessage: "Payout moved to Processing" });
  const paid = useAdminMutation((v: { id: string; utr: string }) => adminPost(`/admin/payments/payouts/${v.id}/mark-paid`, { utr: v.utr }), { ...done, successMessage: "Payout marked as paid" });
  const reject = useAdminMutation((v: { id: string; reason?: string }) => adminPost(`/admin/payments/payouts/${v.id}/reject`, { reason: v.reason }), { ...done, successMessage: "Payout rejected" });

  const tabs = [{ id: "all", label: "All", count: counts.data ? Object.values(counts.data).reduce((a, b) => a + b, 0) : undefined }, ...STATUSES.map((s) => ({ id: s, label: LABEL[s], count: counts.data?.[s] }))];

  const columns = useMemo<Column<PayoutRow>[]>(
    () => [
      { id: "requestedAt", header: "Requested", sortable: true, cell: (p) => <DateTime value={p.requestedAt} relative /> },
      { id: "kitchen", header: "Kitchen", mobile: "title", cell: (p) => <div className="min-w-0"><div className="truncate"><KLink id={p.kitchen?.id} name={p.kitchen?.name ?? "Unknown kitchen"} /></div><div className="text-[12px] text-[#6B7A74]">{p.owner.name} · {p.owner.phone}</div></div> },
      { id: "amount", header: "Amount", sortable: true, align: "right", cell: (p) => <div><b><Money value={p.amount} /></b>{p.source === "WEEKLY_BATCH" && <div className="text-[11.5px] font-semibold text-[#12865F]">Weekly batch{p.windowStart ? ` · ${new Date(p.windowStart).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" })}` : ""}</div>}</div> },
      { id: "status", header: "Status", sortable: true, cell: (p) => <StatusBadge status={p.status} label={LABEL[p.status]} /> },
      { id: "utr", header: "UTR", cell: (p) => (p.utr ? <code className="text-[12px]">{p.utr}</code> : p.failureReason ? <span className="block max-w-[220px] truncate text-[#B42323]" title={p.failureReason}>{p.failureReason}</span> : "—") },
      { id: "paidAt", header: "Paid", sortable: true, defaultHidden: true, cell: (p) => (p.paidAt ? <DateTime value={p.paidAt} /> : "—") },
    ],
    [],
  );
  const rowActions = useCallback(
    (p: PayoutRow) => [
      { label: "View details", icon: <Eye />, onClick: () => setOpen(p.id) },
      { label: "Start processing", icon: <Play />, hidden: !money || p.status !== "REQUESTED", onClick: () => setAct({ kind: "process", p }), separator: true },
      { label: "Mark as paid…", icon: <BadgeCheck />, hidden: !money || p.status !== "PROCESSING", onClick: () => setAct({ kind: "paid", p }), separator: true },
      { label: "Reject…", icon: <XCircle />, tone: "danger" as const, hidden: !money || p.status !== "REQUESTED" && p.status !== "PROCESSING", onClick: () => setAct({ kind: "reject", p }) },
    ],
    [setOpen, money],
  );
  const name = act?.p.kitchen?.name ?? "this kitchen";
  return (
    <>
      <PageHeader title="Payouts" description="Settlements requested by kitchen partners, plus the automatic weekly batch. Process, transfer, then record the UTR." actions={money ? <Button variant="secondary" leftIcon={<CalendarClock className="h-4 w-4" />} onClick={() => setBatchOpen(true)}>Run weekly batch</Button> : undefined} />
      <Tabs items={tabs} value={status || "all"} onChange={(id) => url.set({ status: id === "all" ? null : id })} ariaLabel="Payout status" className="mb-4" />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search kitchen, owner, phone or UTR…" }} actions={<MoreFilters fields={ADV} values={url.params} onChange={url.set} count={chips.length} />} />
      <AdvChips chips={chips} />
      <DataTable
        columns={columns} rows={list.data?.items} rowKey={(p) => p.id} loading={list.isLoading} fetching={list.isFetching} error={list.error} onRetry={list.refetch}
        meta={list.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })} onRowClick={(p) => setOpen(p.id)} rowActions={rowActions}
        onExport={() => adminDownload("/admin/payments/payouts", { ...query, page: undefined, limit: undefined }, "payouts.csv")}
        storageKey="payouts" emptyTitle="No payouts here" emptyDescription="Nothing matches this status and these filters."
      />
      <ConfirmDialog open={batchOpen} onClose={() => setBatchOpen(false)} title="Calculate last week's payouts?" confirmLabel="Run weekly batch"
        description={<>Creates one pending payout per kitchen for the last completed Monday-Sunday (IST) week: delivered orders minus commission and refunds. Safe to run twice: a week is only ever created once. No money moves until you process each payout.</>}
        onConfirm={() => batch.mutateAsync(undefined as never)} />
      <PayoutDrawer id={openId} onClose={() => setOpen(null)} onAct={(kind, p) => setAct({ kind, p })} />
      <ConfirmDialog open={act?.kind === "process"} onClose={() => setAct(null)} title={`Start processing ${formatMoney(act?.p.amount)}?`} confirmLabel="Start processing"
        description={<>Confirms you are about to transfer <b>{formatMoney(act?.p.amount)}</b> to <b>{name}</b>. Make the bank transfer, then come back and mark it paid with the UTR.</>}
        onConfirm={() => process.mutateAsync(act!.p.id)} />
      <UtrDialog open={act?.kind === "paid"} onClose={() => setAct(null)} title={`Mark ${formatMoney(act?.p.amount)} as paid`}
        description={<>Record the bank reference for the transfer to <b>{name}</b>. This closes the payout and cannot be undone.</>}
        onSubmit={(utr) => paid.mutateAsync({ id: act!.p.id, utr })} />
      <ConfirmDialog open={act?.kind === "reject"} onClose={() => setAct(null)} tone="danger" title={`Reject payout for ${name}?`} confirmLabel="Reject payout" reason="required" reasonLabel="Reason (shown to the kitchen)"
        description={<>The {formatMoney(act?.p.amount)} request is marked Failed with your reason. The kitchen can request a new payout afterwards.</>}
        onConfirm={(reason) => reject.mutateAsync({ id: act!.p.id, reason })} />
    </>
  );
}

function PayoutDrawer({ id, onClose, onAct }: { id: string | null; onClose: () => void; onAct: (k: Act["kind"], p: PayoutRow) => void }) {
  const q = useAdminQuery<PayoutDetail>(id ? `payouts/detail/${id}` : null, (signal) => adminGet(`/admin/payments/payouts/${id}`, undefined, { signal }), { keepPreviousData: false, staleTime: 5_000 });
  const p = q.data && q.data.id === id ? q.data : undefined;
  const b = p?.bankAccount;
  const money = useAdminAuth().can("payments:money");
  return (
    <Drawer open={!!id} onClose={onClose} width="lg" title={p ? `Payout ${formatMoney(p.amount)}` : "Payout"} description={p ? <>{p.kitchen?.name} · requested <DateTime value={p.requestedAt} /></> : undefined} headerExtra={p && <StatusBadge status={p.status} label={LABEL[p.status]} />}
      footer={p && money && (p.status === "REQUESTED" || p.status === "PROCESSING") ? (
        <>
          <Button variant="dangerSoft" onClick={() => onAct("reject", p)} leftIcon={<XCircle className="h-4 w-4" />} className="sm:mr-auto">Reject</Button>
          {p.status === "REQUESTED" ? <Button variant="primary" onClick={() => onAct("process", p)} leftIcon={<Play className="h-4 w-4" />}>Start processing</Button> : <Button variant="primary" onClick={() => onAct("paid", p)} leftIcon={<BadgeCheck className="h-4 w-4" />}>Mark as paid</Button>}
        </>
      ) : undefined}>
      {q.error && !p ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !p ? <DrawerSkeleton /> : (
        <div className="flex flex-col gap-4">
          {p.status === "FAILED" && <Note tone="danger">Rejected: {p.failureReason || "no reason recorded"}</Note>}
          {p.status === "PAID" && <Note tone="info">Paid <DateTime value={p.paidAt} /> · UTR <code>{p.utr}</code></Note>}
          <Block title="Bank account (snapshot at request)">
            {b ? <KeyValueGrid items={[
              { label: "Account holder", value: b.accountHolderName },
              { label: "Bank", value: b.bankName },
              { label: "Account number", value: b.accountNumberLast4 ? <span className="font-mono">•••• •••• {b.accountNumberLast4}</span> : null },
              { label: "IFSC", value: b.ifsc ? <span className="font-mono">{b.ifsc}</span> : null },
            ]} /> : <Empty>No bank details were captured.</Empty>}
          </Block>
          <Block title="Kitchen">
            <KeyValueGrid items={[{ label: "Kitchen", value: <KLink id={p.kitchen?.id} name={p.kitchen?.name ?? "—"} /> }, { label: "Owner", value: p.owner.name }, { label: "Phone", value: <a href={`tel:${p.owner.phone}`} className="hover:text-[#12865F]">{p.owner.phone}</a> }]} columns={3} />
          </Block>
          <Block title="Earnings at request time">
            <KeyValueGrid columns={3} items={[
              { label: "Delivered orders", value: p.earningsAtRequest.deliveredOrders },
              { label: "Commissionable value", value: <Money value={p.earningsAtRequest.commissionBase} /> },
              { label: `Net after ${p.earningsAtRequest.commissionPercent}% commission`, value: <b><Money value={p.earningsAtRequest.netEarnings} /></b> },
            ]} />
            <p className="mt-3 text-[12.5px] text-[#6B7A74]">Compare this lifetime figure with the requested {formatMoney(p.amount)} and the other payouts below before sending money.</p>
          </Block>
          <Block title={`Other payouts (${p.otherPayouts.length})`}>
            {p.otherPayouts.length === 0 ? <Empty>This is the kitchen&apos;s only payout.</Empty> : (
              <ul className="divide-y divide-[#EEF2F0]">
                {p.otherPayouts.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-[13.5px]">
                    <span><DateTime value={o.requestedAt} relative /></span>
                    <span className="flex items-center gap-2"><Money value={o.amount} className="font-semibold" /><StatusBadge status={o.status} label={LABEL[o.status]} /></span>
                  </li>
                ))}
              </ul>
            )}
          </Block>
          <Block title={`Recent delivered orders (${p.orders.items.length})`}>
            <p className="mb-3 text-[12.5px] text-[#6B7A74]">{p.orders.note}</p>
            {p.orders.items.length === 0 ? <Empty>No delivered orders before this request.</Empty> : (
              <ul className="max-h-[260px] divide-y divide-[#EEF2F0] overflow-y-auto">
                {p.orders.items.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2 text-[13px]">
                    <span><Link href={`/admin/orders?open=${o.id}`} className="font-semibold hover:text-[#12865F] hover:underline">{o.orderNumber}</Link> <span className="text-[#8A9791]">· {o.paymentMethod}</span></span>
                    <span className="flex items-center gap-3"><DateTime value={o.deliveredAt} relative className="text-[#8A9791]" /><Money value={o.totalAmount} className="font-semibold" /></span>
                  </li>
                ))}
              </ul>
            )}
          </Block>
        </div>
      )}
    </Drawer>
  );
}
