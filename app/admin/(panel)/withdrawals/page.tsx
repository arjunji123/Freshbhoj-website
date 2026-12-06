"use client";

import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { useCallback, useMemo, useState } from "react";
import { BadgeCheck, Check, Eye, XCircle } from "lucide-react";
import { adminDownload, adminGet, adminPost, type Paged } from "../../../../lib/admin/adminApi";
import { adminCache, useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import type { WithdrawalDetail, WithdrawalRow, WithdrawalStatus } from "../../../../lib/admin/api/payments";
import { formatMoney } from "../../../../lib/admin/format";
import { Button, ConfirmDialog, DataTable, DateTime, Drawer, ErrorState, FilterBar, KeyValueGrid, Money, PageHeader, StatusBadge, Tabs, cn, type Column, type FilterDef } from "../../_ui";
import { AdvChips, Block, DrawerSkeleton, Empty, MoreFilters, Note, Person, UtrDialog, ULink, apiQuery, pretty, sortFromUrl, useAdvChips, useStatusCounts, type AdvField } from "../../_commerce/shared";

const STATUSES: WithdrawalStatus[] = ["REQUESTED", "PROCESSING", "PAID", "FAILED"];
// The API also accepts PENDING / APPROVED / REJECTED as aliases of these.
const LABEL: Record<WithdrawalStatus, string> = { REQUESTED: "Requested", PROCESSING: "Approved", PAID: "Paid", FAILED: "Rejected" };
const ALIAS: Record<WithdrawalStatus, string> = { REQUESTED: "PENDING", PROCESSING: "APPROVED", PAID: "PAID", FAILED: "REJECTED" };
const FILTERS: FilterDef[] = [{ type: "dateRange", label: "Requested" }];
const ADV: AdvField[] = [
  { type: "customer", idKey: "userId", nameKey: "userName", label: "Customer" },
  { type: "range", minKey: "minAmount", maxKey: "maxAmount", label: "Amount" },
];
type Act = { kind: "approve" | "paid" | "reject"; w: Pick<WithdrawalRow, "id" | "amountRs" | "user"> };

/** Destination is free-form JSON ({ upiId } or bank fields); label keys nicely. */
function destinationText(d: Record<string, unknown> | null): string {
  if (!d) return "—";
  const upi = d.upiId ?? d.upi;
  if (typeof upi === "string") return upi;
  return Object.values(d).filter((v) => typeof v === "string" || typeof v === "number").join(" · ") || "—";
}

export default function WithdrawalsPage() {
  const money = useAdminAuth().can("payments:money");
  const url = useUrlState({ limit: 20 });
  const status = url.get("status");
  const query = { ...apiQuery(url.params), page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = sortFromUrl(url.get);
  const list = useAdminQuery<Paged<WithdrawalRow>>(`withdrawals?${JSON.stringify(query)}`, (signal) => adminGet("/admin/payments/withdrawals", query, { signal }));
  const counts = useStatusCounts("withdrawals", "/admin/payments/withdrawals", STATUSES);
  const chips = useAdvChips(ADV, url.params, url.set);
  const [act, setAct] = useState<Act | null>(null);
  const urlSet = url.set;
  const openId = url.get("open") || null;
  const setOpen = useCallback((id: string | null) => urlSet({ open: id }, { keepPage: true }), [urlSet]);

  const done = { invalidate: ["withdrawals", "payments"], onError: () => adminCache.invalidate("withdrawals") };
  const approve = useAdminMutation((id: string) => adminPost(`/admin/payments/withdrawals/${id}/approve`, {}), { ...done, successMessage: "Withdrawal approved" });
  const paid = useAdminMutation((v: { id: string; utr: string; note?: string }) => adminPost(`/admin/payments/withdrawals/${v.id}/mark-paid`, { utr: v.utr, note: v.note }), { ...done, successMessage: "Withdrawal marked as paid" });
  const reject = useAdminMutation((v: { id: string; reason?: string }) => adminPost(`/admin/payments/withdrawals/${v.id}/reject`, { reason: v.reason }), { ...done, successMessage: "Withdrawal rejected: the held amount is back in the wallet" });

  const tabs = [{ id: "all", label: "All", count: counts.data ? Object.values(counts.data).reduce((a, b) => a + b, 0) : undefined }, ...STATUSES.map((s) => ({ id: s, label: LABEL[s], count: counts.data?.[s] }))];
  // Honour alias values in the URL (?status=PENDING) by mapping them to the canonical tab.
  const activeTab = STATUSES.find((s) => s === status || ALIAS[s] === status) ?? (status ? "custom" : "all");

  const columns = useMemo<Column<WithdrawalRow>[]>(
    () => [
      { id: "requestedAt", header: "Requested", sortable: true, cell: (w) => <DateTime value={w.requestedAt} relative /> },
      { id: "user", header: "Customer", mobile: "title", cell: (w) => <Person id={w.user.id} name={w.user.fullName} phone={w.user.phone} /> },
      { id: "amount", header: "Amount", sortable: true, sortKey: "amountRs", align: "right", cell: (w) => <b><Money value={w.amountRs} /></b> },
      { id: "dest", header: "Destination", cell: (w) => <span className="block max-w-[220px] truncate font-mono text-[12.5px]" title={destinationText(w.destination)}>{destinationText(w.destination)}</span> },
      { id: "balance", header: "Wallet balance", align: "right", cell: (w) => <Money value={w.walletBalance} muted /> },
      { id: "status", header: "Status", sortable: true, cell: (w) => <StatusBadge status={w.status} label={LABEL[w.status]} /> },
      { id: "paidAt", header: "Paid", sortable: true, defaultHidden: true, cell: (w) => (w.paidAt ? <DateTime value={w.paidAt} /> : "—") },
    ],
    [],
  );
  const rowActions = useCallback(
    (w: WithdrawalRow) => [
      { label: "View details", icon: <Eye />, onClick: () => setOpen(w.id) },
      { label: "Approve", icon: <Check />, hidden: !money || w.status !== "REQUESTED", separator: true, onClick: () => setAct({ kind: "approve", w }) },
      { label: "Mark as paid…", icon: <BadgeCheck />, hidden: !money || w.status !== "PROCESSING", separator: true, onClick: () => setAct({ kind: "paid", w }) },
      { label: "Reject…", icon: <XCircle />, tone: "danger" as const, hidden: !money || w.status !== "REQUESTED" && w.status !== "PROCESSING", onClick: () => setAct({ kind: "reject", w }) },
    ],
    [setOpen, money],
  );
  const who = act?.w.user.fullName || act?.w.user.phone || "the customer";
  return (
    <>
      <PageHeader title="Withdrawals" description="Customers cashing out their FreshBhoj wallet. Approve, send the money, then record the UTR. Requested = Pending, Approved = Processing, Rejected = Failed (the API accepts both names)." />
      <Tabs items={tabs} value={activeTab} onChange={(id) => url.set({ status: id === "all" ? null : id })} ariaLabel="Withdrawal status" className="mb-4" />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search customer name or phone…" }} actions={<MoreFilters fields={ADV} values={url.params} onChange={url.set} count={chips.length} />} />
      <AdvChips chips={chips} />
      <DataTable
        columns={columns} rows={list.data?.items} rowKey={(w) => w.id} loading={list.isLoading} fetching={list.isFetching} error={list.error} onRetry={list.refetch}
        meta={list.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })} onRowClick={(w) => setOpen(w.id)} rowActions={rowActions}
        onExport={() => adminDownload("/admin/payments/withdrawals", { ...query, page: undefined, limit: undefined }, "withdrawals.csv")}
        storageKey="withdrawals" emptyTitle="No withdrawals here" emptyDescription="Nothing matches this status and these filters."
      />
      <WithdrawalDrawer id={openId} onClose={() => setOpen(null)} onAct={(kind, w) => setAct({ kind, w })} />
      <ConfirmDialog open={act?.kind === "approve"} onClose={() => setAct(null)} title={`Approve ${formatMoney(act?.w.amountRs)} withdrawal?`} confirmLabel="Approve"
        description={<>Moves the request to <b>Approved</b>. The amount stays held (already deducted from {who}&apos;s wallet). Send the money, then mark it paid with the UTR.</>}
        onConfirm={() => approve.mutateAsync(act!.w.id)} />
      <UtrDialog open={act?.kind === "paid"} onClose={() => setAct(null)} withNote title={`Mark ${formatMoney(act?.w.amountRs)} as paid`}
        description={<>Record the UPI / bank reference for the payment to <b>{who}</b>. This closes the withdrawal for good.</>}
        onSubmit={(utr, note) => paid.mutateAsync({ id: act!.w.id, utr, note })} />
      <ConfirmDialog open={act?.kind === "reject"} onClose={() => setAct(null)} tone="danger" title="Reject this withdrawal?" confirmLabel="Reject and return money" reason="required" reasonLabel="Reason (shown to the customer)"
        description={<>The held <b>{formatMoney(act?.w.amountRs)}</b> is returned to {who}&apos;s wallet immediately as a refund entry. This cannot be undone.</>}
        onConfirm={(reason) => reject.mutateAsync({ id: act!.w.id, reason })} />
    </>
  );
}

function WithdrawalDrawer({ id, onClose, onAct }: { id: string | null; onClose: () => void; onAct: (k: Act["kind"], w: WithdrawalRow) => void }) {
  const q = useAdminQuery<WithdrawalDetail>(id ? `withdrawals/detail/${id}` : null, (signal) => adminGet(`/admin/payments/withdrawals/${id}`, undefined, { signal }), { keepPreviousData: false, staleTime: 5_000 });
  const w = q.data && q.data.id === id ? q.data : undefined;
  const money = useAdminAuth().can("payments:money");
  const dest = w?.destination ? Object.entries(w.destination).filter(([, v]) => v !== null && v !== "") : [];
  return (
    <Drawer open={!!id} onClose={onClose} width="lg" title={w ? `Withdrawal ${formatMoney(w.amountRs)}` : "Withdrawal"} description={w ? <>{w.user.fullName || w.user.phone} · requested <DateTime value={w.requestedAt} /></> : undefined} headerExtra={w && <StatusBadge status={w.status} label={LABEL[w.status]} />}
      footer={w && money && (w.status === "REQUESTED" || w.status === "PROCESSING") ? (
        <>
          <Button variant="dangerSoft" onClick={() => onAct("reject", w)} leftIcon={<XCircle className="h-4 w-4" />} className="sm:mr-auto">Reject</Button>
          {w.status === "REQUESTED" ? <Button variant="primary" onClick={() => onAct("approve", w)} leftIcon={<Check className="h-4 w-4" />}>Approve</Button> : <Button variant="primary" onClick={() => onAct("paid", w)} leftIcon={<BadgeCheck className="h-4 w-4" />}>Mark as paid</Button>}
        </>
      ) : undefined}>
      {q.error && !w ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !w ? <DrawerSkeleton /> : (
        <div className="flex flex-col gap-4">
          {w.status === "FAILED" && <Note tone="danger">Rejected: {w.failureReason || "no reason recorded"}. The held amount went back to the customer&apos;s wallet.</Note>}
          {w.status === "PAID" && <Note tone="info">Paid <DateTime value={w.paidAt} />{w.utr && <> · UTR <code>{w.utr}</code></>}</Note>}
          <Block title="Customer">
            <KeyValueGrid columns={3} items={[
              { label: "Customer", value: <ULink id={w.user.id} name={w.user.fullName || "Unnamed"} /> },
              { label: "Phone", value: <a href={`tel:${w.user.phone}`} className="hover:text-[#12865F]">{w.user.phone}</a> },
              { label: "Wallet balance now", value: <b><Money value={w.walletBalance} /></b> },
            ]} />
          </Block>
          <Block title="Pay to">
            {dest.length ? <KeyValueGrid items={dest.map(([k, v]) => ({ label: pretty(k.replace(/([A-Z])/g, "_$1")), value: <span className="break-all font-mono text-[13px]">{String(v)}</span> }))} /> : <Empty>No destination recorded.</Empty>}
          </Block>
          <Block title="Wallet ledger for this request">
            {w.walletTransactions.length === 0 ? <Empty>No ledger rows.</Empty> : (
              <ul className="divide-y divide-[#EEF2F0]">
                {w.walletTransactions.map((t) => (
                  <li key={t.id} className="flex items-start justify-between gap-3 py-2.5">
                    <div className="min-w-0"><div className="text-[13.5px] font-semibold">{pretty(t.reason)}</div>{t.description && <div className="truncate text-[12.5px] text-[#6B7A74]">{t.description}</div>}<DateTime value={t.createdAt} className="text-[12px] text-[#8A9791]" /></div>
                    <span className={cn("shrink-0 font-bold", t.type === "CREDIT" ? "text-[#0C6446]" : "text-[#B42323]")}>{t.type === "CREDIT" ? "+" : "−"}<Money value={t.amountRs} /></span>
                  </li>
                ))}
              </ul>
            )}
          </Block>
          <Block title="History">
            {w.history.length === 0 ? <Empty>No admin actions yet.</Empty> : (
              <ul className="space-y-2.5">
                {w.history.map((h, i) => (
                  <li key={i} className="text-[13.5px]"><b>{pretty(h.action.replace("withdrawal.", ""))}</b> <DateTime value={h.at} className="text-[12px] text-[#8A9791]" />{(h.utr || h.reason || h.note) && <div className="text-[12.5px] text-[#5B6B65]">{[h.utr && `UTR ${h.utr}`, h.reason, h.note].filter(Boolean).join(" · ")}</div>}</li>
                ))}
              </ul>
            )}
          </Block>
        </div>
      )}
    </Drawer>
  );
}
