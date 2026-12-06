"use client";

import { useCallback, useMemo, useState } from "react";
import { Eye, Pause, Play, X } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { adsApi, type Ad } from "../../../../lib/admin/api/growth";
import { formatDate, formatNumber } from "../../../../lib/admin/format";
import { DataTable, DateTime, FilterBar, Money, PageHeader, StatusBadge, Tabs, type Column, type FilterDef } from "../../_ui";
import { EntityLink, Stack, useListQuery } from "../../_content/shared";
import AdDrawer from "./AdDrawer";

const TABS = [{ id: "all", label: "All" }, { id: "ACTIVE", label: "Active" }, { id: "PAUSED", label: "Paused" }, { id: "ENDED", label: "Ended" }];
const FILTERS: FilterDef[] = [{ type: "dateRange", label: "Created" }];

export default function AdsPage() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" });
  const q = useAdminQuery(`content/ads?${JSON.stringify(query)}`, (signal) => adsApi.list(query, signal));
  const [open, setOpen] = useState<string | null>(null);
  const act = useAdminMutation((v: { id: string; fn: "pause" | "resume" }) => adsApi.act(v.id, v.fn), {
    successMessage: (_r, v) => (v.fn === "pause" ? "Campaign paused" : "Campaign resumed"), invalidate: ["content/ads"],
  });
  const kitchenId = url.get("kitchenId");
  const kitchenName = q.data?.items.find((a) => a.kitchenId === kitchenId)?.kitchen.name;

  const columns = useMemo<Column<Ad>[]>(() => [
    { id: "kitchen", header: "Kitchen & reel", mobile: "title", cell: (a) => <Stack primary={<EntityLink kind="kitchens" id={a.kitchen.id}>{a.kitchen.name}</EntityLink>} secondary={a.reel.caption || "Untitled reel"} /> },
    { id: "status", header: "Status", sortable: true, cell: (a) => <StatusBadge status={a.status} /> },
    { id: "impressions", header: "Impressions", align: "right", cell: (a) => <span className="tabular-nums">{formatNumber(a.impressions)}</span> },
    { id: "clicks", header: "Clicks", align: "right", cell: (a) => <span className="tabular-nums">{formatNumber(a.clicks)}</span> },
    { id: "ctr", header: "CTR", align: "right", cell: (a) => <span className="tabular-nums">{a.ctrPct}%</span> },
    { id: "budget", header: "Budget", sortable: true, sortKey: "dailyBudgetRs", align: "right", cell: (a) => <Stack className="text-right" primary={<Money value={a.totalBudgetRs ?? a.dailyBudgetRs} />} secondary={a.totalBudgetRs != null ? `₹${a.dailyBudgetRs}/day × ${a.durationDays}d` : "per day"} /> },
    { id: "spent", header: "Spent", align: "right", cell: (a) => <Money value={a.accruedSpendRs} /> },
    { id: "endDate", header: "Ends", sortable: true, defaultHidden: true, cell: (a) => (a.endDate ? formatDate(a.endDate) : "—") },
    { id: "createdAt", header: "Created", sortable: true, defaultHidden: true, mobile: "hide", cell: (a) => <DateTime value={a.createdAt} relative /> },
  ], []);
  const actions = useCallback((a: Ad) => [
    { label: "View details", icon: <Eye />, onClick: () => setOpen(a.id) },
    { label: "Pause", icon: <Pause />, perm: "content:write" as const, hidden: a.status !== "ACTIVE", onClick: () => act.mutate({ id: a.id, fn: "pause" }) },
    { label: "Resume", icon: <Play />, perm: "content:write" as const, hidden: a.status !== "PAUSED", onClick: () => act.mutate({ id: a.id, fn: "resume" }) },
  ], [act]);

  return (
    <>
      <PageHeader title="Ads" description="Reel ad campaigns bought by kitchens: delivery, clicks and what they spent." />
      <Tabs items={TABS} value={url.get("status") || "all"} onChange={(id) => url.set({ status: id === "all" ? null : id })} className="mb-3" ariaLabel="Campaign status" />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search kitchen or reel caption…" }} />
      {kitchenId && (
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#E6F6EF] py-1 pl-3 pr-1.5 text-[13px] font-semibold text-[#0C6446]">
          Kitchen: {kitchenName ?? "selected"}
          <button type="button" aria-label="Clear kitchen filter" onClick={() => url.set({ kitchenId: null })} className="rounded-full p-1 hover:bg-white/60"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(a) => a.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onRowClick={(a) => setOpen(a.id)} rowActions={actions}
        onExport={() => adminDownload("/admin/content/ads", query, "ad-campaigns.csv")} storageKey="ads"
        emptyTitle="No campaigns found" emptyDescription="Campaigns appear here when kitchens promote their reels."
      />
      <AdDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}
