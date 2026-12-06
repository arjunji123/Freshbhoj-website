"use client";

import { useCallback, useMemo } from "react";
import { Ban, Eye, Pause, Play } from "lucide-react";
import { adminDownload, adminGet, adminPatch, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import { SUBSCRIPTION_STATUSES, type PlanRow, type SubscriptionRow } from "../../../../lib/admin/api/subscriptions";
import { formatDate } from "../../../../lib/admin/format";
import { DataTable, DateTime, FilterBar, Money, PageHeader, StatusBadge, Switch, Tabs, cn, type Column, type FilterDef } from "../../_ui";
import { AdvChips, KLink, MoreFilters, Person, apiQuery, pretty, sortFromUrl, useAdvChips, useStatusCounts, type AdvField } from "../../_commerce/shared";
import { DayStrip, daysText, SubStatus, SubscriptionDrawer, useSubscriptionActions } from "../../_commerce/subscriptions/SubscriptionDrawer";

const ADV: AdvField[] = [
  { type: "kitchen", idKey: "kitchenId", nameKey: "kitchenName", label: "Kitchen" },
  { type: "customer", idKey: "userId", nameKey: "userName", label: "Customer" },
];

export default function SubscriptionsPage() {
  const url = useUrlState({ limit: 20 });
  const plansView = url.get("view") === "plans";
  const status = url.get("status");
  const counts = useStatusCounts("subscriptions", "/admin/subscriptions", SUBSCRIPTION_STATUSES);
  const tabs = [
    { id: "all", label: "All", count: counts.data ? Object.values(counts.data).reduce((a, b) => a + b, 0) : undefined },
    ...SUBSCRIPTION_STATUSES.map((s) => ({ id: s, label: pretty(s), count: counts.data?.[s] })),
    { id: "plans", label: "Plans" },
  ];
  const onTab = (id: string) => url.set({ view: id === "plans" ? "plans" : null, status: id === "all" || id === "plans" ? null : id, q: null, sort: null, order: null, kitchenId: null, kitchenName: null, userId: null, userName: null, planId: null });
  return (
    <>
      <PageHeader title="Subscriptions" description="Recurring meal plans between customers and kitchens." />
      <Tabs items={tabs} value={plansView ? "plans" : status || "all"} onChange={onTab} ariaLabel="Subscription status" className="mb-4" />
      {plansView ? <Plans url={url} /> : <List url={url} />}
    </>
  );
}

type Url = ReturnType<typeof useUrlState>;

function DeliveryProgress({ s }: { s: SubscriptionRow }) {
  const { dispatched, skipped, scheduled, total } = s.deliveries;
  if (!total) return <span className="text-[12.5px] text-[#8A9791]">No deliveries yet</span>;
  const pct = (n: number) => `${(n / total) * 100}%`;
  return (
    <div className="min-w-[130px]" title={`${dispatched} dispatched, ${scheduled} scheduled, ${skipped} skipped`}>
      <div className="flex h-2 overflow-hidden rounded-full bg-[#E9EFEC]" role="progressbar" aria-valuenow={dispatched} aria-valuemax={total}>
        <span className="h-full bg-[#12865F]" style={{ width: pct(dispatched) }} />
        <span className="h-full bg-[#F2A900]" style={{ width: pct(skipped) }} />
      </div>
      <div className="mt-1 text-[12px] text-[#5B6B65]">{dispatched}/{total} delivered{skipped > 0 && <span className="text-[#8A6A00]"> · {skipped} skipped</span>}</div>
    </div>
  );
}

function List({ url }: { url: Url }) {
  const actions = useSubscriptionActions();
  const query = { ...apiQuery(url.params), page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = sortFromUrl(url.get);
  const list = useAdminQuery<Paged<SubscriptionRow>>(`subscriptions?${JSON.stringify(query)}`, (signal) => adminGet("/admin/subscriptions", query, { signal }));
  const plans = useAdminQuery<Paged<PlanRow>>("subscriptions/plan-options", (signal) => adminGet("/admin/subscriptions/plans", { limit: 100 }, { signal }), { staleTime: 120_000 });
  const filters = useMemo<FilterDef[]>(() => [
    { type: "select", id: "planId", label: "Plan", allLabel: "All plans", options: (plans.data?.items ?? []).map((p) => ({ value: p.id, label: `${p.name} · ${p.kitchen.name}` })) },
    { type: "dateRange", label: "Requested" },
  ], [plans.data]);
  const chips = useAdvChips(ADV, url.params, url.set);
  const urlSet = url.set;
  const openId = url.get("open") || null;
  const setOpen = useCallback((id: string | null) => urlSet({ open: id }, { keepPage: true }), [urlSet]);
  const { open: act } = actions;

  const columns = useMemo<Column<SubscriptionRow>[]>(() => [
    { id: "planName", header: "Plan", sortable: true, mobile: "title", locked: true, cell: (s) => <div className="min-w-0"><div className="truncate font-bold">{s.planName}</div><div className="text-[12px] text-[#6B7A74]">{pretty(s.foodType)} · {daysText(s.deliveryDays)} · {pretty(s.deliveryTime)}</div></div> },
    { id: "customer", header: "Customer", cell: (s) => <Person id={s.customer.id} name={s.customer.fullName} phone={s.customer.phone} /> },
    { id: "kitchen", header: "Kitchen", cell: (s) => <span className="block max-w-[180px] truncate"><KLink id={s.kitchen.id} name={s.kitchen.name} /></span> },
    { id: "status", header: "Status", sortable: true, cell: (s) => <SubStatus status={s.status} pausedUntil={s.pausedUntil} /> },
    { id: "schedule", header: "Days", mobile: "hide", defaultHidden: true, cell: (s) => <DayStrip days={s.deliveryDays} compact /> },
    { id: "deliveries", header: "Deliveries", cell: (s) => <DeliveryProgress s={s} /> },
    { id: "billing", header: "Billing", cell: (s) => <div><div className="font-semibold"><Money value={s.pricePerCycle} /><span className="font-normal text-[#6B7A74]"> / {s.billingCycle.toLowerCase()}</span></div><div className="text-[12px] text-[#6B7A74]">{s.billing.cycles} cycle{s.billing.cycles === 1 ? "" : "s"} · <Money value={s.billing.totalBilled} /> billed · {pretty(s.paymentMethod)}</div></div> },
    { id: "startDate", header: "Starts", sortable: true, cell: (s) => formatDate(s.startDate) },
    { id: "createdAt", header: "Requested", sortable: true, defaultHidden: true, cell: (s) => <DateTime value={s.createdAt} relative /> },
  ], []);
  const rowActions = useCallback((s: SubscriptionRow) => [
    { label: "View details", icon: <Eye />, onClick: () => setOpen(s.id) },
    { label: "Pause…", icon: <Pause />, perm: "subscriptions:write" as const, hidden: s.status !== "ACTIVE", separator: true, onClick: () => act("pause", s) },
    { label: "Resume", icon: <Play />, perm: "subscriptions:write" as const, hidden: s.status !== "PAUSED", separator: true, onClick: () => act("resume", s) },
    { label: "Cancel…", icon: <Ban />, tone: "danger" as const, perm: "subscriptions:write" as const, hidden: !["PENDING", "ACTIVE", "PAUSED"].includes(s.status), onClick: () => act("cancel", s) },
  ], [act, setOpen]);

  return (
    <>
      <FilterBar filters={filters} values={url.params} onChange={url.set} search={{ placeholder: "Search plan, customer, phone, kitchen…" }} actions={<MoreFilters fields={ADV} values={url.params} onChange={url.set} count={chips.length} />} />
      <AdvChips chips={chips} />
      <DataTable
        columns={columns} rows={list.data?.items} rowKey={(s) => s.id} loading={list.isLoading} fetching={list.isFetching} error={list.error} onRetry={list.refetch}
        meta={list.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })} onRowClick={(s) => setOpen(s.id)} rowActions={rowActions}
        onExport={() => adminDownload("/admin/subscriptions", { ...query, page: undefined, limit: undefined }, "subscriptions.csv")}
        storageKey="subscriptions" emptyTitle="No subscriptions found" emptyDescription="Try another status or clear the filters."
      />
      <SubscriptionDrawer id={openId} onClose={() => setOpen(null)} actions={actions} />
      {actions.dialogs}
    </>
  );
}

// ── Plans ──────────────────────────────────────────────────────────────────
const PLAN_FILTERS: FilterDef[] = [{ type: "select", id: "status", label: "Availability", allLabel: "Active + inactive", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }] }];
const PLAN_ADV: AdvField[] = [{ type: "kitchen", idKey: "kitchenId", nameKey: "kitchenName", label: "Kitchen" }];

function Plans({ url }: { url: Url }) {
  // The plan list uses `status` for active/inactive, which the page tabs also use for subscription status.
  const query = { ...apiQuery(url.params), page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = sortFromUrl(url.get);
  const list = useAdminQuery<Paged<PlanRow>>(`subscriptions/plans?${JSON.stringify(query)}`, (signal) => adminGet("/admin/subscriptions/plans", query, { signal }));
  const chips = useAdvChips(PLAN_ADV, url.params, url.set);
  const toggle = useAdminMutation((v: { id: string; isActive: boolean }) => adminPatch(`/admin/subscriptions/plans/${v.id}/active`, { isActive: v.isActive }), {
    invalidate: ["subscriptions"],
    successMessage: (_r, v) => (v.isActive ? "Plan is active again" : "Plan hidden from new customers"),
  });
  const tg = toggle.mutate;
  const columns = useMemo<Column<PlanRow>[]>(() => [
    { id: "name", header: "Plan", sortable: true, mobile: "title", locked: true, cell: (p) => <div className="min-w-0"><div className="flex items-center gap-1.5 font-bold">{p.name}{p.isPopular && <span className="rounded bg-[#FFF4D9] px-1 py-px text-[10.5px] font-bold text-[#8A5A00]">POPULAR</span>}</div><div className="text-[12px] text-[#6B7A74]">{p.mealsPerDay} meal{p.mealsPerDay > 1 ? "s" : ""}/day · {p.slotOptions.map(pretty).join(", ") || "—"}{p.jainAvailable ? " · Jain" : ""}</div></div> },
    { id: "kitchen", header: "Kitchen", cell: (p) => <span className="block max-w-[200px] truncate"><KLink id={p.kitchen.id} name={p.kitchen.name} /></span> },
    { id: "price", header: "Price", sortable: true, sortKey: "priceRs", align: "right", cell: (p) => <div><b><Money value={p.priceRs} /></b><span className="text-[12px] text-[#6B7A74]"> / {p.billingCycle.toLowerCase()}</span>{p.originalPriceRs && p.originalPriceRs > p.priceRs && <div className="text-[12px] text-[#8A9791] line-through"><Money value={p.originalPriceRs} /></div>}</div> },
    { id: "days", header: "Days", mobile: "hide", cell: (p) => <DayStrip days={p.deliveryDays} compact /> },
    { id: "subs", header: "Subscribers", align: "right", cell: (p) => <div><b>{p.subscribers.open}</b> <span className="text-[12px] text-[#6B7A74]">open · {p.subscribers.total} total</span></div> },
    { id: "active", header: "Active", cell: (p) => (
      <div onClick={(e) => e.stopPropagation()} className="flex items-center gap-2">
        <Switch perm="subscriptions:write" checked={p.isActive} onChange={(v) => tg({ id: p.id, isActive: v })} label={undefined} />
        <StatusBadge status={p.isActive ? "ACTIVE" : "INACTIVE"} />
      </div>
    ) },
    { id: "createdAt", header: "Created", sortable: true, defaultHidden: true, cell: (p) => <DateTime value={p.createdAt} relative /> },
  ], [tg]);
  return (
    <>
      <FilterBar filters={PLAN_FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search plans or kitchens…" }} actions={<MoreFilters fields={PLAN_ADV} values={url.params} onChange={url.set} count={chips.length} />} />
      <AdvChips chips={chips} />
      <DataTable
        columns={columns} rows={list.data?.items} rowKey={(p) => p.id} loading={list.isLoading} fetching={list.isFetching} error={list.error} onRetry={list.refetch}
        meta={list.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })}
        storageKey="sub-plans" emptyTitle="No plans" emptyDescription="Kitchens have not created subscription plans yet."
        toolbar={<span className={cn("mr-auto text-[12.5px] text-[#6B7A74]")}>Deactivating a plan hides it from new customers; existing subscribers keep it.</span>}
      />
    </>
  );
}
