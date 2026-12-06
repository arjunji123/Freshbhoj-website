"use client";

import { useCallback, useMemo } from "react";
import { BadgeCheck, ExternalLink } from "lucide-react";
import { adminDownload, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { kitchensApi, type KitchenRow, type KitchenStats } from "../../../../lib/admin/api/kitchens";
import { KITCHEN_TYPE_LABEL, prettyPhone } from "../../../../lib/admin/text";
import { DataTable, DateTime, FilterBar, Money, PageHeader, StatusBadge, Switch, type Column, type FilterDef } from "../../_ui";
import { StatTabs } from "../../_ui/StatTabs";
import { TextFilter } from "../../_ui/filters";
import { Rating, Thumb, initials } from "../../_ui/media";
import { KitchenDrawer, accountBadge } from "./KitchenDrawer";
import { useKitchenActions } from "./kitchenActions";

const VIEWS: Record<string, Record<string, string>> = {
  all: {},
  review: { accountStatus: "UNDER_REVIEW" },
  onboarding: { accountStatus: "ONBOARDING" },
  active: { status: "ACTIVE" },
  paused: { status: "PAUSED" },
  suspended: { status: "SUSPENDED" },
  rejected: { accountStatus: "REJECTED" },
};

const YES_NO = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];

const FILTERS: FilterDef[] = [
  { type: "select", id: "verified", label: "Verified", options: YES_NO, allLabel: "Verified: any" },
  { type: "select", id: "accepting", label: "Accepting orders", options: YES_NO, allLabel: "Accepting: any" },
  { type: "select", id: "type", label: "Type", options: Object.entries(KITCHEN_TYPE_LABEL).map(([value, label]) => ({ value, label })), allLabel: "All types" },
  { type: "select", id: "hasMenu", label: "Menu", options: [{ value: "true", label: "Has menu" }, { value: "false", label: "No menu yet" }], allLabel: "Menu: any" },
  { type: "select", id: "isDemo", label: "Demo", options: [{ value: "true", label: "Demo only" }, { value: "false", label: "Real only" }], allLabel: "Demo: any" },
  { type: "custom", id: "city", label: "City", render: (p) => <TextFilter {...p} placeholder="City" /> },
  { type: "dateRange", label: "Created" },
];

export default function KitchensPage() {
  const ls = useListState(["verified", "accepting", "city", "type", "hasMenu", "isDemo"], { limit: 20 });
  const { url, openId, setOpen } = ls;
  const view = VIEWS[url.get("view")] ? url.get("view") : "all";
  const apiQuery = useMemo(() => ({ ...ls.query, ...VIEWS[view] }), [ls.query, view]);
  const key = `kitchens?${JSON.stringify(apiQuery)}`;

  const list = useAdminQuery<Paged<KitchenRow>>(key, (signal) => kitchensApi.list(apiQuery, signal));
  const stats = useAdminQuery<KitchenStats>("kitchens/stats", (signal) => kitchensApi.stats(signal), { staleTime: 15_000 });

  const actions = useKitchenActions({ onDeleted: () => setOpen(null) });

  const setAccepting = useAdminMutation((v: { k: KitchenRow; on: boolean }) => kitchensApi.setAccepting(v.k.id, v.on), {
    successMessage: (_r, v) => `${v.k.name} is ${v.on ? "accepting" : "not accepting"} orders`,
    invalidate: ["kitchens"],
    onError: () => void list.refetch(),
  });
  const toggleAccepting = useCallback(
    (k: KitchenRow, on: boolean) => {
      list.mutate((cur) => (cur ? { ...cur, items: cur.items.map((r) => (r.id === k.id ? { ...r, isAcceptingOrders: on } : r)) } : cur));
      setAccepting.mutate({ k, on });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list.mutate, setAccepting.mutate],
  );

  const columns = useMemo<Column<KitchenRow>[]>(
    () => [
      {
        id: "name",
        header: "Kitchen",
        sortable: true,
        locked: true,
        width: "260px",
        cell: (k) => (
          <div className="flex min-w-0 items-center gap-3">
            <Thumb src={k.logoUrl} size={38} fallback={initials(k.name)} />
            <div className="min-w-0">
              <div className="flex items-center gap-1 truncate font-semibold text-[#0F1F1A]">
                <span className="truncate">{k.name}</span>
                {k.isVerified && <BadgeCheck className="h-4 w-4 shrink-0 text-[#12865F]" aria-label="Verified" />}
                {k.isDemo && <span className="shrink-0 rounded-full bg-[#EEF1FF] px-1.5 py-px text-[10px] font-bold uppercase tracking-wide text-[#4457C6]">Demo</span>}
              </div>
              <div className="truncate text-[12px] font-normal text-[#6B7A74]">@{k.username ?? "—"}</div>
            </div>
          </div>
        ),
      },
      {
        id: "owner",
        header: "Owner",
        cell: (k) => (
          <div className="min-w-0">
            <div className="truncate">{k.ownerName ?? "—"}</div>
            <div className="text-[12px] text-[#6B7A74]">{prettyPhone(k.ownerPhone)}</div>
          </div>
        ),
      },
      { id: "city", header: "City", sortable: true, cell: (k) => k.city ?? <span className="text-[#8A9791]">—</span> },
      {
        id: "status",
        header: "Status",
        sortable: true,
        cell: (k) => (
          <div className="flex flex-col items-start gap-1">
            <StatusBadge status={k.status} />
            {k.accountStatus !== "ACTIVE" && k.accountStatus !== k.status && <span className="origin-left scale-[.92]">{accountBadge(k.accountStatus, k.onboardingStep, k.rejectionReason)}</span>}
          </div>
        ),
      },
      {
        id: "accepting",
        header: "Accepting",
        mobile: "hide",
        cell: (k) => (
          <span onClick={(e) => e.stopPropagation()} className="inline-block">
            <Switch checked={k.isAcceptingOrders} disabled={!k.isAcceptingOrders && k.status !== "ACTIVE"} onChange={(on) => toggleAccepting(k, on)} id={`acc-${k.id}`} ariaLabel={`${k.name} accepting orders`} />
          </span>
        ),
      },
      { id: "rating", header: "Rating", sortable: true, cell: (k) => <Rating value={k.rating} count={k.ratingCount} /> },
      { id: "meals", header: "Meals", sortable: true, align: "right", cell: (k) => k.mealsCount },
      { id: "orders", header: "Orders", sortable: true, align: "right", cell: (k) => k.ordersCount },
      { id: "revenue", header: "Revenue", sortable: true, align: "right", cell: (k) => <Money value={k.revenue} /> },
      { id: "createdAt", header: "Created", sortable: true, cell: (k) => <DateTime value={k.createdAt} relative /> },
      { id: "lastLoginAt", header: "Last login", sortable: true, defaultHidden: true, mobile: "hide", cell: (k) => (k.lastLoginAt ? <DateTime value={k.lastLoginAt} relative /> : <span className="text-[#8A9791]">Never</span>) },
    ],
    [toggleAccepting],
  );

  const rowActions = useCallback((k: KitchenRow) => actions.menu(k, [{ label: "Open details", icon: <ExternalLink />, onClick: () => setOpen(k.id) }]), [actions, setOpen]);

  const s = stats.data;
  const tabs = [
    { id: "all", label: "All", count: s?.all },
    { id: "review", label: "Pending review", count: s?.pendingReview, attention: true },
    { id: "onboarding", label: "Onboarding", count: s?.onboarding },
    { id: "active", label: "Active", count: s?.active },
    { id: "paused", label: "Paused", count: s?.paused },
    { id: "suspended", label: "Suspended", count: s?.suspended },
    { id: "rejected", label: "Rejected", count: s?.rejected },
  ];

  return (
    <>
      <PageHeader title="Kitchens" description="Review applications, manage kitchen partners and keep the marketplace healthy." />
      <StatTabs items={tabs} value={view} loading={stats.isLoading} onChange={(id) => url.set({ view: id === "all" ? null : id })} />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search name, @username, owner, phone, FSSAI…" }} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(k) => k.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={ls.onPageChange}
        onPageSizeChange={ls.onPageSizeChange}
        sort={ls.sort}
        onSortChange={ls.onSortChange}
        onRowClick={(k) => setOpen(k.id)}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/kitchens", apiQuery, "kitchens.csv")}
        emptyTitle="No kitchens match"
        emptyDescription="Try another tab or clear a filter."
        storageKey="kitchens"
      />
      <KitchenDrawer id={openId} onClose={() => setOpen(null)} actions={actions} />
      {actions.dialogs}
    </>
  );
}
