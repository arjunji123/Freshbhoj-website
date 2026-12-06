"use client";

import { useMemo } from "react";
import { ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { ledgerApi, reasonLabel, type LedgerRow } from "../../../../lib/admin/api/ledger";
import { formatMoney, formatNumber } from "../../../../lib/admin/format";
import { DataTable, DateTime, FilterBar, PageHeader, StatusBadge, type Column, type FilterDef } from "../../_ui";
import { cn } from "../../_ui/cn";
import { TextFilter } from "../../_ui/filters";
import { KitchenLink, UserLink } from "../../_ui/links";
import { Stack, useListQuery } from "../../_content/shared";

const SOURCES = [{ value: "CUSTOMER_WALLET", label: "Customer wallet" }, { value: "COINS", label: "FreshBhoj Coins" }, { value: "KITCHEN_WALLET", label: "Kitchen wallet" }];
const SOURCE_LABEL = Object.fromEntries(SOURCES.map((s) => [s.value, s.label]));
const REASONS = ["TOPUP", "ORDER_PAYMENT", "SUBSCRIPTION_PAYMENT", "WITHDRAWAL", "REFUND", "ADMIN_ADJUSTMENT", "REFERRAL_REFERRER_BONUS", "REFERRAL_REFEREE_BONUS", "ORDER_REDEMPTION", "SUBSCRIPTION_REDEMPTION", "ORDER_REFUND", "AD_BOOST", "PREMIUM_PLAN", "AD_REFUND"];

const FILTERS: FilterDef[] = [
  { type: "select", id: "source", label: "Ledger", allLabel: "All ledgers", options: SOURCES },
  { type: "select", id: "type", label: "Type", allLabel: "Credit and debit", options: [{ value: "CREDIT", label: "Credit (in)" }, { value: "DEBIT", label: "Debit (out)" }] },
  { type: "select", id: "reason", label: "Reason", allLabel: "All reasons", options: REASONS.map((r) => ({ value: r, label: reasonLabel(r) })) },
  { type: "custom", id: "amountMin", label: "Min amount", chip: (v) => `At least ${v}`, render: (p) => <TextFilter {...p} placeholder="Min amount" numeric width={120} /> },
  { type: "custom", id: "amountMax", label: "Max amount", chip: (v) => `At most ${v}`, render: (p) => <TextFilter {...p} placeholder="Max amount" numeric width={120} /> },
  { type: "dateRange", label: "Date" },
];

export const amountText = (r: Pick<LedgerRow, "amount" | "unit">) => (r.unit === "INR" ? formatMoney(r.amount) : `${formatNumber(r.amount)} coins`);

export default function LedgerClient() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" });
  const q = useAdminQuery(`ledger?${JSON.stringify(query)}`, (signal) => ledgerApi.list(query, signal));

  const columns = useMemo<Column<LedgerRow>[]>(
    () => [
      { id: "createdAt", header: "When", sortable: true, cell: (r) => <DateTime value={r.createdAt} seconds className="!whitespace-normal md:!whitespace-nowrap" /> },
      { id: "who", header: "Who", mobile: "title", cell: (r) => <Stack primary={r.subject.kind === "kitchen" ? <KitchenLink id={r.subject.id}>{r.subject.name}</KitchenLink> : <UserLink id={r.subject.id}>{r.subject.name || "Customer"}</UserLink>} secondary={r.subject.kind === "kitchen" ? "Kitchen" : "Customer"} /> },
      { id: "source", header: "Ledger", cell: (r) => <span className="text-[13px] text-[#3D4D47]">{SOURCE_LABEL[r.source]}</span> },
      { id: "reason", header: "Reason", cell: (r) => <StatusBadge status={r.reason} label={reasonLabel(r.reason)} tone={r.reason === "ADMIN_ADJUSTMENT" ? "purple" : "gray"} dot={false} /> },
      { id: "amount", header: "Amount", sortable: true, align: "right", cell: (r) => (
        <span className={cn("inline-flex items-center gap-1 font-semibold tabular-nums", r.type === "CREDIT" ? "text-[#0C6446]" : "text-[#B42323]")}>
          {r.type === "CREDIT" ? <ArrowDownLeft className="h-3.5 w-3.5" aria-label="Credit" /> : <ArrowUpRight className="h-3.5 w-3.5" aria-label="Debit" />}
          {r.type === "CREDIT" ? "+" : "−"}{amountText(r)}
        </span>
      ) },
      { id: "details", header: "Details", cell: (r) => (
        <div className="max-w-[300px] min-w-0 text-[13px] text-[#3D4D47]">
          {r.description && <div className="truncate" title={r.description}>{r.description}</div>}
          {r.note && <div className="truncate text-[12.5px] italic text-[#6B7A74]" title={r.note}>Admin note: {r.note}</div>}
          {!r.description && !r.note && <span className="text-[#8A9791]">—</span>}
        </div>
      ) },
    ],
    [],
  );
  const filtered = !!(url.get("q") || url.get("source") || url.get("type") || url.get("reason") || url.get("from") || url.get("userId") || url.get("kitchenId") || url.get("amountMin") || url.get("amountMax"));
  return (
    <>
      <PageHeader title="Ledger" description="Every wallet, coin and kitchen-wallet movement in one place. Amounts are shown as the size of the movement; the arrow and colour show the direction. Manual changes are labelled Admin adjustment with the reason." />
      {(url.get("userId") || url.get("kitchenId")) && (
        <div className="mb-3 flex items-center justify-between gap-3 rounded-lg bg-[#F1F5F3] px-3 py-2 text-[13px] text-[#3D4D47]" role="status">
          <span>Showing one {url.get("userId") ? "customer" : "kitchen"} only.</span>
          <button type="button" className="font-semibold text-[#12865F] hover:underline" onClick={() => url.set({ userId: null, kitchenId: null })}>Show everyone</button>
        </div>
      )}
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search person, description or note…" }} />
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(r) => `${r.source}:${r.id}`} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onExport={() => adminDownload("/admin/ledger", query, "ledger.csv")} storageKey="ledger"
        emptyTitle={filtered ? "No ledger entries match" : "No ledger entries yet"} emptyDescription={filtered ? "Try a wider date range or clear the filters." : "Wallet and coin movements appear here as they happen."}
      />
    </>
  );
}
