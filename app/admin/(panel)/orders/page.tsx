"use client";

import { useCallback, useMemo } from "react";
import { Ban, CheckCheck, CircleDollarSign, Eye, MessageSquarePlus, Radio } from "lucide-react";
import { adminDownload, adminGet, adminPost, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import { ACTIVE_ORDER_STATUSES, ORDER_STATUS_LABEL, ORDER_STATUSES, type OrderRow, type OrderStats } from "../../../../lib/admin/api/orders";
import { formatMoney } from "../../../../lib/admin/format";
import { Button, DataTable, DateTime, FilterBar, Money, PageHeader, Tabs, cn, type Column, type FilterDef, type TabItem } from "../../_ui";
import { AdvChips, KLink, MoreFilters, Person, apiQuery, sortFromUrl, useAdvChips, type AdvField } from "../../_commerce/shared";
import { canCancel, canRefund, nextStatus, useOrderActions } from "../../_commerce/orders/actions";
import { EtaCell, FlagPills, OrderStatusBadge, PaymentBadge, orderFlags } from "../../_commerce/orders/parts";
import { OrderDrawer } from "../../_commerce/orders/OrderDrawer";

const ACTIVE = ACTIVE_ORDER_STATUSES.join(",");
const FILTERS: FilterDef[] = [
  { type: "multi", id: "status", label: "Status", options: ORDER_STATUSES.map((s) => ({ value: s, label: ORDER_STATUS_LABEL[s] })) },
  { type: "select", id: "paymentMethod", label: "Method", allLabel: "Any method", options: [{ value: "UPI", label: "UPI" }, { value: "CARD", label: "Card" }, { value: "WALLET", label: "Wallet" }, { value: "COD", label: "Cash on delivery" }] },
  { type: "select", id: "paymentStatus", label: "Payment", allLabel: "Any payment", options: ["PENDING", "PROCESSING", "PAID", "FAILED", "REFUNDED"].map((v) => ({ value: v, label: v[0] + v.slice(1).toLowerCase() })) },
  { type: "select", id: "type", label: "Type", allLabel: "Instant + scheduled", options: [{ value: "instant", label: "Instant" }, { value: "scheduled", label: "Scheduled" }] },
  { type: "dateRange", label: "Placed" },
];
const ADV: AdvField[] = [
  { type: "kitchen", idKey: "kitchenId", nameKey: "kitchenName", label: "Kitchen" },
  { type: "customer", idKey: "userId", nameKey: "userName", label: "Customer" },
  { type: "text", key: "couponCode", label: "Coupon code", placeholder: "e.g. WELCOME50" },
  { type: "range", minKey: "minTotal", maxKey: "maxTotal", label: "Order total" },
];

export default function OrdersPage() {
  const url = useUrlState({ limit: 20 });
  const actions = useOrderActions();
  const status = url.get("status");
  const tab = !status ? "all" : status === ACTIVE ? "active" : ORDER_STATUSES.includes(status as never) ? status : "custom";
  const query = { ...apiQuery(url.params), page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = sortFromUrl(url.get);
  const refreshInterval = tab === "active" ? 30_000 : undefined;

  const list = useAdminQuery<Paged<OrderRow>>(`orders?${JSON.stringify(query)}`, (signal) => adminGet("/admin/orders", query, { signal }), { refreshInterval });
  const stats = useAdminQuery<OrderStats>("orders/stats", (signal) => adminGet("/admin/orders/stats", undefined, { signal }), { refreshInterval: 30_000 });
  const chips = useAdvChips(ADV, url.params, url.set);
  const openId = url.get("open") || null;
  const urlSet = url.set;
  const setOpen = useCallback((id: string | null) => urlSet({ open: id }, { keepPage: true }), [urlSet]);

  const counts = stats.data?.counts;
  const tabs = useMemo<TabItem[]>(() => {
    const activeN = counts ? ACTIVE_ORDER_STATUSES.reduce((a, s) => a + counts[s], 0) : undefined;
    return [
      { id: "all", label: "All", count: stats.data?.total },
      { id: "active", label: "Active", count: activeN },
      ...(["SCHEDULED", "PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED", "PENDING_PAYMENT"] as const).map((s) => ({ id: s, label: ORDER_STATUS_LABEL[s], count: counts?.[s] })),
    ];
  }, [counts, stats.data?.total]);
  const onTab = (id: string) => url.set({ status: id === "all" ? null : id === "active" ? ACTIVE : id });

  const columns = useMemo<Column<OrderRow>[]>(
    () => [
      {
        id: "orderNumber", header: "Order", sortable: true, mobile: "title", locked: true,
        cell: (o) => {
          const flags = orderFlags(o);
          return (
            <div className={cn("min-w-0", flags.length > 0 && "relative pl-2.5")}>
              {flags.length > 0 && <span className={cn("absolute inset-y-0 left-0 w-[3px] rounded-full", flags.some((f) => f.kind === "stuck") ? "bg-[#D14343]" : "bg-[#F2A900]")} aria-hidden />}
              <div className="flex items-center gap-1.5 font-bold">{o.orderNumber}{o.type === "scheduled" && <span className="rounded bg-[#F0EAFB] px-1 py-px text-[10.5px] font-bold text-[#5B35A6]">SCHEDULED</span>}</div>
              <div className="text-[12px] font-normal text-[#6B7A74]">{o.itemsCount} item{o.itemsCount === 1 ? "" : "s"}</div>
              <FlagPills flags={flags} className="mt-1" />
            </div>
          );
        },
      },
      { id: "customer", header: "Customer", cell: (o) => <Person id={o.customer.id} name={o.customer.fullName} phone={o.customer.phone} /> },
      { id: "kitchen", header: "Kitchen", cell: (o) => <span className="block max-w-[200px] truncate"><KLink id={o.kitchen.id} name={o.kitchen.name} /></span> },
      { id: "items", header: "Items", mobile: "hide", defaultHidden: true, cell: (o) => <span className="text-[#4A5A54]">{o.itemsCount} item{o.itemsCount === 1 ? "" : "s"}{o.itemLines > 1 ? ` · ${o.itemLines} lines` : ""}</span> },
      { id: "status", header: "Status", sortable: true, cell: (o) => <OrderStatusBadge status={o.status} /> },
      { id: "payment", header: "Payment", secondary: true, cell: (o) => <div className="flex flex-wrap items-center gap-1.5"><span className="text-[12.5px] font-semibold text-[#3D4D47]">{o.paymentMethod}</span><PaymentBadge status={o.paymentStatus} /></div> },
      { id: "total", header: "Total", sortable: true, sortKey: "totalAmount", align: "right", cell: (o) => <span className="font-bold"><Money value={o.totalAmount} /></span> },
      { id: "placedAt", header: "Placed", keep: true, sortable: true, cell: (o) => <DateTime value={o.placedAt ?? o.createdAt} relative /> },
      { id: "eta", header: "ETA", secondary: true, cell: (o) => <EtaCell o={o} /> },
      { id: "coupon", header: "Coupon", defaultHidden: true, cell: (o) => (o.couponCode ? <code className="rounded bg-[#E6F6EF] px-1.5 py-px text-[12px] text-[#0C6446]">{o.couponCode}</code> : "—") },
    ],
    [],
  );
  const { open: openAction } = actions;
  const rowActions = useCallback(
    (o: OrderRow) => {
      const next = nextStatus(o.status);
      return [
        { label: "View details", icon: <Eye />, onClick: () => setOpen(o.id) },
        { label: next ? `Mark ${ORDER_STATUS_LABEL[next].toLowerCase()}` : "Mark next step", icon: <CheckCheck />, perm: "orders:write" as const, hidden: !next, onClick: () => openAction("advance", o) },
        { label: "Refund…", icon: <CircleDollarSign />, perm: "orders:money" as const, hidden: !canRefund(o), onClick: () => openAction("refund", o) },
        { label: "Add note", icon: <MessageSquarePlus />, perm: "orders:write" as const, onClick: () => openAction("note", o) },
        { label: "Cancel order…", icon: <Ban />, tone: "danger" as const, separator: true, perm: "orders:write" as const, hidden: !canCancel(o.status), onClick: () => openAction("cancel", o) },
      ];
    },
    [openAction, setOpen],
  );

  const promote = useAdminMutation(() => adminPost<{ checked: number; promoted: number; cancelled: number; skipped: number }>("/admin/orders/scheduled/promote"), {
    successMessage: (r) => `Checked ${r.checked} scheduled: ${r.promoted} sent to kitchens, ${r.cancelled} cancelled and refunded`,
    invalidate: ["orders"],
  });
  const t = stats.data?.today;
  return (
    <>
      <PageHeader title="Orders" description="Every order across all kitchens. Track, advance, cancel and refund." actions={tab === "SCHEDULED" ? <Button perm="orders:write" variant="secondary" loading={promote.loading} onClick={() => promote.mutate()}>Promote due orders now</Button> : tab === "active" ? <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E6F6EF] px-2.5 py-1 text-[12px] font-semibold text-[#0C6446]"><Radio className="h-3.5 w-3.5" />Live · refreshes every 30s</span> : undefined} />

      <div className="adm-card mb-4 grid grid-cols-2 divide-[#EEF2F0] sm:grid-cols-4 sm:divide-x [&>div]:p-3.5 sm:[&>div]:p-4 max-sm:[&>div:nth-child(n+3)]:border-t max-sm:[&>div]:border-[#EEF2F0] max-sm:[&>div:nth-child(even)]:border-l" aria-label="Today">
        {[
          ["Placed today", t?.placedOrders, t ? formatMoney(t.placedValue) : undefined],
          ["Delivered today", t?.deliveredOrders, t ? formatMoney(t.deliveredValue) : undefined],
          ["Cancelled today", t?.cancelledOrders, "orders"],
          ["Discounts given", t ? formatMoney(t.discountsGiven) : undefined, "on today's orders"],
        ].map(([l, v, s]) => (
          <div key={l as string}>
            <div className="text-[12px] font-semibold uppercase tracking-wide text-[#8A9791]">{l}</div>
            <div className="mt-1 text-[22px] font-bold leading-none tabular-nums">{v ?? <span className="adm-skel inline-block h-6 w-12 rounded" />}</div>
            <div className="mt-1 h-4 text-[12.5px] text-[#6B7A74]">{s}</div>
          </div>
        ))}
      </div>

      <Tabs items={tabs} value={tab} onChange={onTab} ariaLabel="Order status" className="mb-4" />
      <FilterBar
        filters={FILTERS}
        values={url.params}
        onChange={url.set}
        search={{ placeholder: "Search order #, customer, kitchen…" }}
        actions={<MoreFilters fields={ADV} values={url.params} onChange={url.set} count={chips.length} />}
      />
      <AdvChips chips={chips} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(o) => o.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={(p) => url.set({ page: p }, { push: true })}
        onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort}
        onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })}
        onRowClick={(o) => setOpen(o.id)}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/orders", { ...query, page: undefined, limit: undefined }, "orders.csv")}
        storageKey="orders"
        emptyTitle="No orders match"
        emptyDescription="Try another status tab or clear some filters."
      />
      <OrderDrawer id={openId} onClose={() => setOpen(null)} actions={actions} />
      {actions.dialogs}
    </>
  );
}
