"use client";

import { useCallback, useMemo } from "react";
import { ExternalLink, Star } from "lucide-react";
import { adminDownload, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { catalogApi, type MealRow, type MealStats } from "../../../../lib/admin/api/catalog";
import { humanize } from "../../../../lib/admin/text";
import { DataTable, DateTime, FilterBar, Money, PageHeader, Switch, cn, type Column, type FilterDef } from "../../_ui";
import { StatTabs } from "../../_ui/StatTabs";
import { KitchenPicker, TextFilter, kitchenChipLabel } from "../../_ui/filters";
import { KitchenLink } from "../../_ui/links";
import { FoodMark, Rating, Thumb, initials } from "../../_ui/media";
import { MealDrawer } from "./MealDrawer";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { useMealActions } from "./mealActions";

const YES_NO = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];

export default function MealsPage() {
  const ls = useListState(["kitchenId", "isAvailable", "foodType", "category", "slot", "cuisine", "isBestseller", "minPrice", "maxPrice"], { limit: 20 });
  const { url, openId, setOpen } = ls;
  const list = useAdminQuery<Paged<MealRow>>(`meals?${ls.key}`, (signal) => catalogApi.meals(ls.query, signal));
  const stats = useAdminQuery<MealStats>("meals/stats", (signal) => catalogApi.mealStats(signal), { staleTime: 15_000 });
  const cats = useAdminQuery("meals/categories", (signal) => catalogApi.categories(signal), { staleTime: 300_000 });
  const cuis = useAdminQuery("meals/cuisines", (signal) => catalogApi.cuisines(signal), { staleTime: 300_000 });
  const actions = useMealActions({ onDeleted: () => setOpen(null) });
  const canWrite = useAdminAuth().can("catalog:write");

  const filters = useMemo<FilterDef[]>(
    () => [
      { type: "custom", id: "kitchenId", label: "Kitchen", chip: kitchenChipLabel, render: (p) => <KitchenPicker {...p} /> },
      { type: "select", id: "isAvailable", label: "Availability", options: [{ value: "true", label: "Available" }, { value: "false", label: "Hidden" }], allLabel: "Availability: any" },
      { type: "select", id: "foodType", label: "Food type", options: [{ value: "VEG", label: "Veg" }, { value: "EGG", label: "Egg" }, { value: "NON_VEG", label: "Non-veg" }, { value: "VEGAN", label: "Vegan" }], allLabel: "All food types" },
      { type: "select", id: "category", label: "Category", options: (cats.data?.items ?? []).map((c) => ({ value: c.id, label: c.name })), allLabel: "All categories" },
      { type: "select", id: "slot", label: "Slot", options: ["BREAKFAST", "LUNCH", "DINNER", "SNACKS"].map((v) => ({ value: v, label: humanize(v) })), allLabel: "All slots" },
      { type: "select", id: "cuisine", label: "Cuisine", options: (cuis.data?.items ?? []).map((c) => ({ value: c.id, label: c.name })), allLabel: "All cuisines" },
      { type: "select", id: "isBestseller", label: "Bestseller", options: YES_NO, allLabel: "Bestseller: any" },
      { type: "custom", id: "minPrice", label: "Min price", chip: (v) => `₹${v}+`, render: (p) => <TextFilter {...p} numeric width={104} placeholder="Min ₹" /> },
      { type: "custom", id: "maxPrice", label: "Max price", chip: (v) => `up to ₹${v}`, render: (p) => <TextFilter {...p} numeric width={104} placeholder="Max ₹" /> },
      { type: "dateRange", label: "Created" },
    ],
    [cats.data, cuis.data],
  );

  const toggleAvailable = useCallback(
    (m: MealRow, on: boolean) => {
      list.mutate((cur) => (cur ? { ...cur, items: cur.items.map((r) => (r.id === m.id ? { ...r, isAvailable: on } : r)) } : cur));
      actions.setAvailability({ m, on });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list.mutate, actions.setAvailability],
  );
  const toggleBest = useCallback(
    (m: MealRow) => {
      list.mutate((cur) => (cur ? { ...cur, items: cur.items.map((r) => (r.id === m.id ? { ...r, isBestseller: !m.isBestseller } : r)) } : cur));
      actions.setBestseller({ m, on: !m.isBestseller });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [list.mutate, actions.setBestseller],
  );

  const columns = useMemo<Column<MealRow>[]>(
    () => [
      {
        id: "name",
        header: "Dish",
        sortable: true,
        locked: true,
        width: "280px",
        cell: (m) => (
          <div className="flex min-w-0 items-center gap-3">
            <Thumb src={m.image} size={42} fallback={initials(m.name)} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-semibold text-[#0F1F1A]">
                <FoodMark type={m.foodType} />
                <span className="truncate">{m.name}</span>
              </div>
              <div className="truncate text-[12px] font-normal text-[#6B7A74]">{[m.category?.name, m.cuisine?.name].filter(Boolean).join(" · ") || "Uncategorised"}</div>
            </div>
          </div>
        ),
      },
      { id: "kitchen", header: "Kitchen", sortable: true, cell: (m) => <KitchenLink id={m.kitchen.id}>{m.kitchen.name}</KitchenLink> },
      {
        id: "price",
        header: "Price",
        sortable: true,
        align: "right",
        cell: (m) => (
          <div className="text-right">
            <Money value={m.price} className="font-semibold" />
            {m.mrp && m.mrp > m.price && (
              <div className="text-[12px] text-[#8A9791]">
                <Money value={m.mrp} className="line-through" /> <span className="font-semibold text-[#0C6446]">{m.discountPct}% off</span>
              </div>
            )}
          </div>
        ),
      },
      { id: "rating", header: "Rating", sortable: true, cell: (m) => <Rating value={m.rating} count={m.ratingCount} /> },
      { id: "orders", header: "Orders", sortable: true, align: "right", cell: (m) => m.orderCount },
      {
        id: "available",
        header: "Available",
        cell: (m) => (
          <span onClick={(e) => e.stopPropagation()} className="inline-block">
            <Switch perm="catalog:write" checked={m.isAvailable} onChange={(on) => toggleAvailable(m, on)} id={`av-${m.id}`} ariaLabel={`${m.name} available`} />
          </span>
        ),
      },
      {
        id: "bestseller",
        header: "Bestseller",
        mobile: "hide",
        cell: (m) => (
          <button
            type="button"
            aria-label={m.isBestseller ? "Remove bestseller" : "Mark as bestseller"}
            aria-pressed={m.isBestseller}
            disabled={!canWrite}
            title={canWrite ? undefined : "Your role cannot do this"}
            onClick={(e) => {
              e.stopPropagation();
              toggleBest(m);
            }}
            className="rounded-lg p-1.5 transition hover:bg-[#FFF4D9] active:scale-90 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            <Star className={cn("h-[18px] w-[18px] transition", m.isBestseller ? "fill-[#F2A900] text-[#F2A900]" : "text-[#C5D1CC]")} />
          </button>
        ),
      },
      { id: "prepTimeMins", header: "Prep", sortable: true, defaultHidden: true, cell: (m) => (m.prepTimeMins ? `${m.prepTimeMins} min` : "—") },
      { id: "createdAt", header: "Created", sortable: true, defaultHidden: true, cell: (m) => <DateTime value={m.createdAt} relative /> },
    ],
    [toggleAvailable, toggleBest, canWrite],
  );

  const rowActions = useCallback((m: MealRow) => actions.menu(m, [{ label: "Open details", icon: <ExternalLink />, onClick: () => setOpen(m.id) }]), [actions, setOpen]);

  const s = stats.data;
  const view = url.get("isBestseller") === "true" ? "best" : url.get("isAvailable") === "true" ? "available" : url.get("isAvailable") === "false" ? "hidden" : "all";
  const pick = (id: string) => url.set({ isAvailable: id === "available" ? "true" : id === "hidden" ? "false" : null, isBestseller: id === "best" ? "true" : null });
  const tabs = [
    { id: "all", label: "All dishes", count: s?.all },
    { id: "available", label: "Available", count: s?.available },
    { id: "hidden", label: "Hidden", count: s?.unavailable },
    { id: "best", label: "Bestsellers", count: s?.bestsellers },
  ];

  return (
    <>
      <PageHeader title="Meals" description="Every dish across kitchens. Hide, edit or clean up the catalogue." />
      <StatTabs items={tabs} value={view} loading={stats.isLoading} onChange={pick} />
      <FilterBar filters={filters} values={url.params} onChange={url.set} search={{ placeholder: "Search dish, description or kitchen…" }} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(m) => m.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={ls.onPageChange}
        onPageSizeChange={ls.onPageSizeChange}
        sort={ls.sort}
        onSortChange={ls.onSortChange}
        onRowClick={(m) => setOpen(m.id)}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/catalog/meals", ls.query, "meals.csv")}
        emptyTitle="No dishes match"
        emptyDescription="Try another filter or search."
        storageKey="meals"
      />
      <MealDrawer id={openId} onClose={() => setOpen(null)} actions={actions} />
      {actions.dialogs}
    </>
  );
}
