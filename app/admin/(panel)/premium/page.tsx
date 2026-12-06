"use client";

import { useMemo, useState } from "react";
import { Crown, RefreshCw, RefreshCwOff } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { premiumApi, type PremiumDetail, type PremiumSub, type PremiumTier, type PremiumTotal } from "../../../../lib/admin/api/growth";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "../../../../lib/admin/format";
import { Card, DataTable, DateTime, Drawer, ErrorState, FilterBar, KeyValueGrid, Money, PageHeader, Skeleton, StatCard, StatusBadge, type Column, type FilterDef } from "../../_ui";
import { EntityLink, SectionTitle, Stack, useListQuery } from "../../_content/shared";

const TIERS: PremiumTier[] = ["BASIC", "PRO", "ELITE"];
const FILTERS: FilterDef[] = [
  { type: "select", id: "tier", label: "Tier", options: TIERS.map((t) => ({ value: t, label: t[0] + t.slice(1).toLowerCase() })) },
  { type: "select", id: "status", label: "Status", options: [{ value: "ACTIVE", label: "Active" }, { value: "EXPIRED", label: "Expired" }] },
  { type: "select", id: "autoRenew", label: "Auto-renew", options: [{ value: "true", label: "On" }, { value: "false", label: "Off" }] },
  { type: "select", id: "expiringInDays", label: "Expiring", allLabel: "Any time", options: [{ value: "7", label: "Within 7 days" }, { value: "14", label: "Within 14 days" }, { value: "30", label: "Within 30 days" }] },
  { type: "dateRange", label: "Period ends" },
];
const cap = (s: string) => s[0] + s.slice(1).toLowerCase();
const daysLeft = (iso: string) => {
  const ms = new Date(iso).getTime() - Date.now();
  return ms < 0 ? Math.floor(ms / 86400000) : Math.ceil(ms / 86400000);
};

export default function PremiumPage() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "currentPeriodEnd", order: "asc" });
  const q = useAdminQuery(`content/premium?${JSON.stringify(query)}`, (signal) => premiumApi.list(query, signal));
  const [open, setOpen] = useState<PremiumSub | null>(null);
  const detail = useAdminQuery<PremiumDetail>(open ? `content/premium/${open.id}` : null, (signal) => premiumApi.detail(open!.id, signal));
  const totals = q.data?.totals;
  const perTier = (t: PremiumTier) => totals?.filter((x: PremiumTotal) => x.tier === t) ?? [];
  const active = (t: PremiumTier) => perTier(t).find((x) => x.status === "ACTIVE");
  const expired = (t: PremiumTier) => perTier(t).find((x) => x.status === "EXPIRED")?.count ?? 0;

  const columns = useMemo<Column<PremiumSub>[]>(() => [
    { id: "kitchen", header: "Kitchen", mobile: "title", cell: (s) => <Stack primary={<EntityLink kind="kitchens" id={s.kitchen.id}>{s.kitchen.name}</EntityLink>} secondary={s.kitchen.city} /> },
    { id: "tier", header: "Tier", sortable: true, cell: (s) => <StatusBadge status={s.tier} label={cap(s.tier)} tone="purple" /> },
    { id: "status", header: "Status", cell: (s) => <StatusBadge status={s.status} /> },
    { id: "price", header: "Plan price", sortable: true, sortKey: "priceRs", align: "right", cell: (s) => <Money value={s.priceRs} /> },
    { id: "end", header: "Period ends", sortable: true, sortKey: "currentPeriodEnd", cell: (s) => {
      const d = daysLeft(s.currentPeriodEnd);
      const note = s.status !== "ACTIVE" ? "ended" : d < 0 ? `overdue by ${-d} day${d === -1 ? "" : "s"}` : d === 0 ? "ends today" : `in ${d} day${d === 1 ? "" : "s"}`;
      return <Stack primary={formatDate(s.currentPeriodEnd)} secondary={<span className={s.status === "ACTIVE" && d < 0 ? "text-[#B42323]" : undefined}>{note}</span>} />;
    } },
    { id: "autoRenew", header: "Auto-renew", cell: (s) => (s.autoRenew ? <span className="inline-flex items-center gap-1.5 text-[#0C6446]"><RefreshCw className="h-3.5 w-3.5" />On</span> : <span className="inline-flex items-center gap-1.5 text-[#8A9791]"><RefreshCwOff className="h-3.5 w-3.5" />Off</span>) },
    { id: "createdAt", header: "Since", sortable: true, defaultHidden: true, mobile: "hide", cell: (s) => <DateTime value={s.createdAt} relative /> },
  ], []);
  const d = detail.data && detail.data.id === open?.id ? detail.data : undefined;

  return (
    <>
      <PageHeader title="Premium kitchens" description="Kitchens on a paid plan, when it renews and what they pay." />
      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {TIERS.map((t) => (
          <StatCard key={t} label={`${cap(t)} plan`} value={formatNumber(active(t)?.count ?? 0)} icon={<Crown />} loading={!totals} hint={`${formatMoney(active(t)?.priceSumRs ?? 0)} per cycle · ${expired(t)} expired`} />
        ))}
      </div>
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search kitchen…" }} />
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(s) => s.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onRowClick={setOpen}
        onExport={() => adminDownload("/admin/content/premium", query, "premium-kitchens.csv")} storageKey="premium"
        emptyTitle="No premium kitchens match" emptyDescription="Try clearing the filters."
      />
      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.kitchen.name} description={open ? `${cap(open.tier)} plan` : undefined} headerExtra={open && <StatusBadge status={open.status} />}>
        {detail.error && !d ? <ErrorState message={detail.error.message} onRetry={detail.refetch} /> : !d ? <div className="flex flex-col gap-3"><Skeleton className="h-32" /><Skeleton className="h-40" /></div> : (
          <>
            <KeyValueGrid items={[
              { label: "Kitchen", value: <EntityLink kind="kitchens" id={d.kitchen.id}>{d.kitchen.name}</EntityLink> },
              { label: "City", value: d.kitchen.city },
              { label: "Kitchen status", value: <StatusBadge status={d.kitchen.status} /> },
              { label: "Plan", value: cap(d.tier) },
              { label: "Price per cycle", value: <Money value={d.priceRs} /> },
              { label: "Current period ends", value: formatDate(d.currentPeriodEnd) },
              { label: "Auto-renew", value: d.autoRenew ? "On" : "Off" },
              { label: "Subscribed", value: formatDateTime(d.createdAt) },
            ]} />
            <SectionTitle>Recent charges</SectionTitle>
            {d.recentCharges.length === 0 ? <p className="rounded-xl border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#6B7A74]">No plan charges yet.</p> : (
              <Card padded={false}><ul className="divide-y divide-[#EEF2F0]">
                {d.recentCharges.map((c, i) => (
                  <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                    <div className="min-w-0"><div className="truncate font-semibold text-[#0F1F1A]">{c.description || "Premium plan charge"}</div><DateTime value={c.createdAt} className="text-[12px] text-[#8A9791]" /></div>
                    <span className="shrink-0 font-semibold tabular-nums text-[#B42323]">−{formatMoney(c.amountRs)}</span>
                  </li>
                ))}
              </ul></Card>
            )}
          </>
        )}
      </Drawer>
    </>
  );
}
