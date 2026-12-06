"use client";

import { useCallback, useMemo, useState } from "react";
import { Ban, CheckCircle2, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { couponsApi, type Coupon } from "../../../../lib/admin/api/growth";
import { formatDate, formatNumber } from "../../../../lib/admin/format";
import { Button, DataTable, DateTime, FilterBar, Money, PageHeader, StatusBadge, Tabs, type Column, type FilterDef } from "../../_ui";
import { EntityLink, Stack, useListQuery } from "../../_content/shared";
import CouponForm, { describeOffer } from "./CouponForm";
import CouponDrawer from "./CouponDrawer";
import { ConfirmDialog } from "../../_ui";
import { AdvChips, MoreFilters, useAdvChips, type AdvField } from "../../_commerce/shared";

const ADV: AdvField[] = [{ type: "kitchen", idKey: "kitchenId", nameKey: "kitchenName", label: "Kitchen" }];

const TABS = [
  { id: "all", label: "All" },
  { id: "active", label: "Active" },
  { id: "scheduled", label: "Scheduled" },
  { id: "expired", label: "Expired" },
  { id: "inactive", label: "Inactive" },
];
const FILTERS: FilterDef[] = [
  { type: "select", id: "type", label: "Type", options: [{ value: "PERCENT", label: "Percent off" }, { value: "FLAT", label: "Flat amount" }] },
  { type: "select", id: "createdBy", label: "Created by", allLabel: "Anyone", options: [{ value: "PLATFORM", label: "FreshBhoj" }, { value: "KITCHEN", label: "Kitchens" }] },
  { type: "dateRange", label: "Created" },
];

export default function CouponsPage() {
  const { url, query: rawQuery, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" });
  const query = useMemo(() => {
    const { kitchenName: _n, ...rest } = rawQuery;
    void _n;
    return rest;
  }, [rawQuery]);
  const chips = useAdvChips(ADV, url.params, url.set);
  const q = useAdminQuery(`content/coupons?${JSON.stringify(query)}`, (signal) => couponsApi.list(query, signal));
  const [viewId, setViewId] = useState<string | null>(null);
  const [form, setForm] = useState<{ coupon: Coupon | null } | null>(null);
  const [del, setDel] = useState<Coupon | null>(null);

  const toggle = useAdminMutation((c: Coupon) => couponsApi.setActive(c.id, !c.isActive), {
    successMessage: (_r, c) => (c.isActive ? `${c.code} deactivated` : `${c.code} activated`),
    invalidate: ["content/coupons"],
  });
  const remove = useAdminMutation((c: Coupon) => couponsApi.remove(c.id), { successMessage: "Coupon deleted", invalidate: ["content/coupons"], onSuccess: () => setViewId(null) });

  const columns = useMemo<Column<Coupon>[]>(() => [
    { id: "code", header: "Coupon", sortable: true, mobile: "title", cell: (c) => <Stack primary={<span className="font-mono tracking-wide">{c.code}</span>} secondary={c.title} /> },
    { id: "offer", header: "Offer", sortable: true, sortKey: "value", cell: (c) => <span className="text-[13px]">{describeOffer(c)}</span> },
    { id: "createdBy", header: "Created by", cell: (c) => (c.kitchen ? <EntityLink kind="kitchens" id={c.kitchen.id}>{c.kitchen.name}</EntityLink> : <span className="text-[#6B7A74]">FreshBhoj</span>) },
    { id: "status", header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
    { id: "validity", header: "Valid till", sortable: true, sortKey: "validTill", cell: (c) => <span className="whitespace-nowrap">{formatDate(c.validTill)}</span> },
    { id: "used", header: "Used", sortable: true, sortKey: "usedCount", align: "right", cell: (c) => <span className="tabular-nums">{formatNumber(c.usedCount)}{c.usageLimit ? <span className="text-[#8A9791]"> / {formatNumber(c.usageLimit)}</span> : null}</span> },
    { id: "discount", header: "Discount given", align: "right", cell: (c) => <Money value={c.usage.discountGivenRs} /> },
    { id: "revenue", header: "Revenue", align: "right", cell: (c) => <Money value={c.usage.revenueRs} /> },
    { id: "users", header: "Customers", align: "right", defaultHidden: true, mobile: "hide", cell: (c) => <span className="tabular-nums">{formatNumber(c.usage.uniqueUsers)}</span> },
    { id: "createdAt", header: "Created", sortable: true, defaultHidden: true, mobile: "hide", cell: (c) => <DateTime value={c.createdAt} relative /> },
  ], []);
  const actions = useCallback((c: Coupon) => [
    { label: "View details", icon: <Eye />, onClick: () => setViewId(c.id) },
    { label: "Edit", icon: <Pencil />, perm: "content:write" as const, onClick: () => setForm({ coupon: c }) },
    c.isActive ? { label: "Deactivate", icon: <Ban />, perm: "content:write" as const, onClick: () => toggle.mutate(c) } : { label: "Activate", icon: <CheckCircle2 />, perm: "content:write" as const, onClick: () => toggle.mutate(c) },
    { label: "Delete", icon: <Trash2 />, perm: "content:delete" as const, tone: "danger" as const, separator: true, onClick: () => setDel(c) },
  ], [toggle]);

  const status = url.get("status") || "all";
  return (
    <>
      <PageHeader title="Coupons" description="Discount codes, who used them and what they cost." actions={<Button perm="content:write" variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ coupon: null })}>New coupon</Button>} />
      <Tabs items={TABS} value={status} onChange={(id) => url.set({ status: id === "all" ? null : id })} className="mb-3" ariaLabel="Coupon status" />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search code or title…" }} actions={<MoreFilters fields={ADV} values={url.params} onChange={url.set} count={chips.length} />} />
      <AdvChips chips={chips} />
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(c) => c.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onRowClick={(c) => setViewId(c.id)} rowActions={actions}
        onExport={() => adminDownload("/admin/content/coupons", query, "coupons.csv")} storageKey="coupons"
        emptyTitle="No coupons found" emptyDescription="Try another status or clear the filters, or create a new coupon."
        emptyAction={<Button perm="content:write" variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ coupon: null })}>New coupon</Button>}
      />
      <CouponDrawer id={viewId} onClose={() => setViewId(null)} onEdit={(c) => { setViewId(null); setForm({ coupon: c }); }} onDelete={setDel} />
      <CouponForm open={!!form} coupon={form?.coupon ?? null} onClose={() => setForm(null)} onSaved={(c) => { setForm(null); setViewId(c.id); }} />
      <ConfirmDialog
        open={!!del} onClose={() => setDel(null)} tone="danger" title={`Delete ${del?.code}?`} confirmLabel="Delete coupon"
        description="This permanently removes the coupon. A coupon that was ever redeemed cannot be deleted; deactivate it instead."
        onConfirm={() => remove.mutateAsync(del!)}
      />
    </>
  );
}
