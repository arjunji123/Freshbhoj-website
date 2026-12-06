"use client";

import { useCallback, useMemo, useState } from "react";
import { Check, Eye, MapPin, Store, Trash2, Users } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { waitlistApi, type WaitlistKitchen, type WaitlistUser } from "../../../../lib/admin/api/support";
import { formatDateTime, formatNumber } from "../../../../lib/admin/format";
import { Button, Card, ConfirmDialog, DataTable, DateTime, Drawer, FilterBar, KeyValueGrid, PageHeader, StatCard, StatusBadge, Tabs, type Column, type FilterDef } from "../../_ui";
import { Stack, useListQuery } from "../../_content/shared";

const pretty = (s?: string | null) => (s ? s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : null);
const yesNo = (v: boolean) => (v ? "Yes" : "No");
const lookingFor = (v: string[] | string | null) => (Array.isArray(v) ? v.map(pretty).join(", ") : pretty(v));
const VERIFIED = { type: "select" as const, id: "verified", label: "Phone verified", options: [{ value: "true", label: "Verified" }, { value: "false", label: "Not verified" }] };

type Target = { kind: "user"; row: WaitlistUser } | { kind: "kitchen"; row: WaitlistKitchen };

export default function WaitlistPage() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" });
  const tab = url.get("tab") === "kitchens" ? "kitchens" : "users";
  const summary = useAdminQuery("content/waitlist/summary", (signal) => waitlistApi.summary(signal));
  const users = useAdminQuery(`content/waitlist/users?${JSON.stringify(query)}`, (signal) => waitlistApi.users(query, signal), { enabled: tab === "users" });
  const kitchens = useAdminQuery(`content/waitlist/kitchens?${JSON.stringify(query)}`, (signal) => waitlistApi.kitchens(query, signal), { enabled: tab === "kitchens" });
  const [view, setView] = useState<Target | null>(null);
  const [del, setDel] = useState<Target | null>(null);

  const remove = useAdminMutation((t: Target) => (t.kind === "user" ? waitlistApi.removeUser(t.row.id) : waitlistApi.removeKitchen(t.row.id)), {
    successMessage: "Removed from the waitlist", invalidate: ["content/waitlist"], onSuccess: () => setView(null),
  });

  const cityOptions = useMemo(() => (summary.data?.[tab].byCity ?? []).filter((c) => c.city !== "Unknown").map((c) => ({ value: c.city, label: `${c.city} (${c.count})` })), [summary.data, tab]);
  const filters = useMemo<FilterDef[]>(() => [
    ...(cityOptions.length ? [{ type: "select" as const, id: "city", label: "City", options: cityOptions }] : []),
    ...(tab === "users"
      ? [{ type: "select" as const, id: "taste", label: "Taste", options: [{ value: "VEG", label: "Veg" }, { value: "NON_VEG", label: "Non-veg" }, { value: "BOTH", label: "Both" }] }, VERIFIED]
      : [{ type: "select" as const, id: "vendorType", label: "Type", options: [{ value: "CLOUD_KITCHEN", label: "Cloud kitchen" }, { value: "TIFFIN_SERVICE", label: "Tiffin service" }, { value: "STREET_FOOD", label: "Street food" }, { value: "RESTAURANT", label: "Restaurant" }] }, { type: "select" as const, id: "interestedInReels", label: "Reels", options: [{ value: "true", label: "Interested" }, { value: "false", label: "Not interested" }] }, VERIFIED]),
    { type: "dateRange", label: "Joined" },
  ], [cityOptions, tab]);

  const userCols = useMemo<Column<WaitlistUser>[]>(() => [
    { id: "fullName", header: "Name", sortable: true, mobile: "title", cell: (u) => <Stack primary={u.fullName} secondary={u.mobileNo} /> },
    { id: "city", header: "City", sortable: true, cell: (u) => <Stack primary={u.city || "—"} secondary={[u.state, u.areaPincode].filter(Boolean).join(" · ") || undefined} /> },
    { id: "about", header: "Who", cell: (u) => pretty(u.aboutYourself) ?? "—" },
    { id: "taste", header: "Taste", cell: (u) => pretty(u.taste) ?? "—" },
    { id: "looking", header: "Looking for", defaultHidden: true, cell: (u) => lookingFor(u.lookingFor) ?? "—" },
    { id: "verified", header: "Phone", cell: (u) => <StatusBadge status={u.isVerified ? "VERIFIED" : "UNVERIFIED"} /> },
    { id: "createdAt", header: "Joined", sortable: true, cell: (u) => <DateTime value={u.createdAt} relative /> },
  ], []);
  const kitchenCols = useMemo<Column<WaitlistKitchen>[]>(() => [
    { id: "kitchenName", header: "Kitchen", sortable: true, mobile: "title", cell: (k) => <Stack primary={k.kitchenName} secondary={`${k.contactPerson ?? ""} · ${k.mobileNo}`} /> },
    { id: "city", header: "City", sortable: true, cell: (k) => <Stack primary={k.city || "—"} secondary={k.state || undefined} /> },
    { id: "type", header: "Type", cell: (k) => pretty(k.vendorType) ?? "—" },
    { id: "price", header: "Avg meal price", defaultHidden: true, cell: (k) => (k.avgMealPrice ? `₹${k.avgMealPrice}` : "—") },
    { id: "fssai", header: "FSSAI", cell: (k) => pretty(k.fssaiStatus) ?? "—" },
    { id: "reels", header: "Reels", cell: (k) => (k.interestedInReels ? <Check className="h-4 w-4 text-[#12865F]" aria-label="Interested" /> : <span className="text-[#8A9791]">—</span>) },
    { id: "verified", header: "Phone", cell: (k) => <StatusBadge status={k.isVerified ? "VERIFIED" : "UNVERIFIED"} /> },
    { id: "createdAt", header: "Joined", sortable: true, cell: (k) => <DateTime value={k.createdAt} relative /> },
  ], []);

  const userActions = useCallback((u: WaitlistUser) => [{ label: "View", icon: <Eye />, onClick: () => setView({ kind: "user", row: u }) }, { label: "Delete", icon: <Trash2 />, perm: "content:delete" as const, tone: "danger" as const, separator: true, onClick: () => setDel({ kind: "user", row: u }) }], []);
  const kitchenActions = useCallback((k: WaitlistKitchen) => [{ label: "View", icon: <Eye />, onClick: () => setView({ kind: "kitchen", row: k }) }, { label: "Delete", icon: <Trash2 />, perm: "content:delete" as const, tone: "danger" as const, separator: true, onClick: () => setDel({ kind: "kitchen", row: k }) }], []);

  const s = summary.data;
  const cities = s?.[tab].byCity.slice(0, 5) ?? [];
  const maxCity = Math.max(1, ...cities.map((c) => c.count));
  const common = { fetching: tab === "users" ? users.isFetching : kitchens.isFetching, onPageChange: (p: number) => url.set({ page: p }, { push: true }), onPageSizeChange: (l: number) => url.set({ limit: l }), sort, onSortChange };

  return (
    <>
      <PageHeader title="Waitlist" description="People and kitchens who signed up on the website before launch." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <StatCard label="Customers waiting" value={formatNumber(s?.users.total)} icon={<Users />} loading={!s} hint="Signed up as eaters" />
        <StatCard label="Kitchens waiting" value={formatNumber(s?.kitchens.total)} icon={<Store />} loading={!s} hint="Signed up as partners" />
        <Card title={`Top cities · ${tab === "users" ? "customers" : "kitchens"}`} className="col-span-2 min-h-[120px] lg:col-span-1">
          {!s ? <div className="adm-skel h-16 rounded-md" /> : cities.length === 0 ? <p className="text-[13px] text-[#6B7A74]">No sign-ups yet.</p> : (
            <ul className="flex flex-col gap-2">
              {cities.map((c) => (
                <li key={c.city} className="flex items-center gap-2 text-[13px]">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#8A9791]" /><span className="w-24 shrink-0 truncate font-semibold">{c.city}</span>
                  <span className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF2F0]"><span className="block h-full rounded-full bg-[#12865F]" style={{ width: `${(c.count / maxCity) * 100}%` }} /></span>
                  <span className="w-8 text-right tabular-nums text-[#5B6B65]">{c.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      <Tabs items={[{ id: "users", label: "Customers", count: s?.users.total }, { id: "kitchens", label: "Kitchens", count: s?.kitchens.total }]} value={tab} onChange={(id) => url.set({ tab: id === "users" ? null : id, city: null, taste: null, verified: null, vendorType: null, interestedInReels: null, sort: null, order: null, q: null, from: null, to: null })} className="mb-3" ariaLabel="Waitlist type" />
      <FilterBar filters={filters} values={url.params} onChange={url.set} search={{ placeholder: tab === "users" ? "Search name, mobile or email…" : "Search kitchen, contact, mobile or email…" }} />
      {tab === "users" ? (
        <DataTable columns={userCols} rows={users.data?.items} rowKey={(u) => u.id} loading={users.isLoading} error={users.error} onRetry={users.refetch} meta={users.data?.meta} {...common}
          onRowClick={(u) => setView({ kind: "user", row: u })} rowActions={userActions} onExport={() => adminDownload("/admin/content/waitlist/users", query, "waitlist-customers.csv")} storageKey="waitlist-users"
          emptyTitle="No customers on the waitlist" emptyDescription="Website sign-ups from eaters appear here." />
      ) : (
        <DataTable columns={kitchenCols} rows={kitchens.data?.items} rowKey={(k) => k.id} loading={kitchens.isLoading} error={kitchens.error} onRetry={kitchens.refetch} meta={kitchens.data?.meta} {...common}
          onRowClick={(k) => setView({ kind: "kitchen", row: k })} rowActions={kitchenActions} onExport={() => adminDownload("/admin/content/waitlist/kitchens", query, "waitlist-kitchens.csv")} storageKey="waitlist-kitchens"
          emptyTitle="No kitchens on the waitlist" emptyDescription="Website sign-ups from kitchens appear here." />
      )}

      <Drawer open={!!view} onClose={() => setView(null)} title={view?.kind === "user" ? view.row.fullName : view?.row.kitchenName} description={view ? (view.kind === "user" ? "Customer waitlist entry" : "Kitchen waitlist entry") : undefined}
        footer={view && <Button perm="content:delete" variant="dangerSoft" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => setDel(view)}>Delete entry</Button>}>
        {view?.kind === "user" && (
          <KeyValueGrid items={[
            { label: "Mobile", value: view.row.mobileNo }, { label: "Email", value: view.row.email }, { label: "City", value: view.row.city }, { label: "State", value: view.row.state },
            { label: "Pincode", value: view.row.areaPincode }, { label: "Who they are", value: pretty(view.row.aboutYourself) }, { label: "Taste", value: pretty(view.row.taste) }, { label: "Looking for", value: lookingFor(view.row.lookingFor) },
            { label: "Phone verified", value: yesNo(view.row.isVerified) }, { label: "Joined", value: formatDateTime(view.row.createdAt) },
          ]} />
        )}
        {view?.kind === "kitchen" && (
          <KeyValueGrid items={[
            { label: "Contact person", value: view.row.contactPerson }, { label: "Mobile", value: view.row.mobileNo }, { label: "Email", value: view.row.email }, { label: "Type", value: pretty(view.row.vendorType) },
            { label: "City", value: view.row.city }, { label: "State", value: view.row.state }, { label: "Avg meal price", value: view.row.avgMealPrice ? `₹${view.row.avgMealPrice}` : null }, { label: "FSSAI", value: [pretty(view.row.fssaiStatus), view.row.fssaiLicenseNo].filter(Boolean).join(" · ") || null },
            { label: "GST", value: (view.row.gstNumber as string | null) ?? null }, { label: "Delivery", value: pretty(view.row.deliveryCapability) }, { label: "Service timing", value: view.row.serviceTiming?.map(pretty).join(", ") || null }, { label: "Interested in reels", value: yesNo(view.row.interestedInReels) },
            { label: "Why FreshBhoj", value: (view.row.whyJoinFreshbhoj as string | null) ?? null, wide: true }, { label: "Phone verified", value: yesNo(view.row.isVerified) }, { label: "Joined", value: formatDateTime(view.row.createdAt) },
          ]} />
        )}
      </Drawer>
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title={`Delete ${del ? (del.kind === "user" ? del.row.fullName : del.row.kitchenName) : ""}?`} confirmLabel="Delete entry"
        description="This removes the sign-up for good. They would have to register again." onConfirm={() => remove.mutateAsync(del!)} />
    </>
  );
}
