"use client";

import { useCallback, useMemo } from "react";
import { ExternalLink, Lock } from "lucide-react";
import { adminDownload, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { usersApi, type UserRow, type UserStats } from "../../../../lib/admin/api/users";
import { humanize, prettyPhone } from "../../../../lib/admin/text";
import { DataTable, DateTime, FilterBar, Money, PageHeader, StatusBadge, type Column, type FilterDef } from "../../_ui";
import { StatTabs } from "../../_ui/StatTabs";
import { TextFilter } from "../../_ui/filters";
import { Thumb, initials } from "../../_ui/media";
import { UserDrawer } from "./UserDrawer";
import { useUserActions } from "./userActions";

const FILTERS: FilterDef[] = [
  {
    type: "select",
    id: "status",
    label: "Status",
    options: [
      { value: "ACTIVE", label: "Active" },
      { value: "PENDING_PROFILE", label: "Pending profile" },
      { value: "BANNED", label: "Banned" },
      { value: "INACTIVE", label: "Inactive" },
      { value: "DELETED", label: "Deleted" },
    ],
  },
  { type: "select", id: "role", label: "Role", options: [{ value: "USER", label: "Customer" }, { value: "VENDOR", label: "Vendor" }, { value: "ADMIN", label: "Admin" }], allLabel: "All roles" },
  { type: "select", id: "hasOrders", label: "Orders", options: [{ value: "true", label: "Has orders" }, { value: "false", label: "No orders yet" }], allLabel: "Orders: any" },
  { type: "custom", id: "city", label: "City", render: (p) => <TextFilter {...p} placeholder="City" /> },
  { type: "dateRange", label: "Joined" },
];

export default function UsersPage() {
  const ls = useListState(["status", "role", "city", "hasOrders"], { limit: 20 });
  const { url, openId, setOpen } = ls;
  const list = useAdminQuery<Paged<UserRow>>(`users?${ls.key}`, (signal) => usersApi.list(ls.query, signal));
  const stats = useAdminQuery<UserStats>("users/stats", (signal) => usersApi.stats(signal), { staleTime: 15_000 });
  const actions = useUserActions({ onDeleted: () => setOpen(null) });

  const status = url.get("status");
  const tab = status ? status : url.get("hasOrders") === "true" ? "orders" : "all";
  const pickTab = (id: string) => {
    if (id === "all") url.set({ status: null, hasOrders: null });
    else if (id === "orders") url.set({ status: null, hasOrders: "true" });
    else url.set({ status: id, hasOrders: null });
  };

  const columns = useMemo<Column<UserRow>[]>(
    () => [
      {
        id: "name",
        header: "Customer",
        sortable: true,
        locked: true,
        width: "260px",
        cell: (u) => (
          <div className="flex min-w-0 items-center gap-3">
            <Thumb src={u.profileImage} size={36} rounded="full" fallback={initials(u.name)} />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-semibold text-[#0F1F1A]">
                <span className="truncate">{u.name || <span className="font-normal text-[#8A9791]">Unnamed</span>}</span>
                {u.role === "ADMIN" && <Lock className="h-3.5 w-3.5 shrink-0 text-[#5B35A6]" aria-label="Protected admin" />}
              </div>
              <div className="truncate text-[12px] font-normal text-[#6B7A74]">{u.email ?? "No email"}</div>
            </div>
          </div>
        ),
      },
      { id: "phone", header: "Phone", cell: (u) => <span className="tabular-nums">{prettyPhone(u.phone)}</span> },
      {
        id: "status",
        header: "Status",
        sortable: true,
        cell: (u) => (
          <div className="flex flex-wrap items-center gap-1">
            <StatusBadge status={u.status} />
            {u.role !== "USER" && <StatusBadge status="PREMIUM" tone="purple" label={humanize(u.role)} />}
          </div>
        ),
      },
      { id: "city", header: "City", sortable: true, cell: (u) => u.city ?? <span className="text-[#8A9791]">—</span> },
      { id: "ordersCount", header: "Orders", keep: true, sortable: true, align: "right", cell: (u) => u.ordersCount },
      { id: "totalSpent", header: "Total spent", sortable: true, align: "right", cell: (u) => <Money value={u.totalSpent} /> },
      { id: "walletBalance", header: "Wallet", secondary: true, sortable: true, align: "right", cell: (u) => <Money value={u.walletBalance} muted={!u.walletBalance} /> },
      { id: "coins", header: "Coins", secondary: true, sortable: true, align: "right", cell: (u) => u.coins.toLocaleString("en-IN") },
      { id: "createdAt", header: "Joined", sortable: true, cell: (u) => <DateTime value={u.createdAt} relative /> },
      { id: "lastActive", header: "Last active", secondary: true, sortable: true, cell: (u) => (u.lastActive ? <DateTime value={u.lastActive} relative /> : <span className="text-[#8A9791]">Never</span>) },
    ],
    [],
  );

  const rowActions = useCallback((u: UserRow) => actions.menu({ id: u.id, name: u.name, phone: u.phone, status: u.status, role: u.role }, [{ label: "Open details", icon: <ExternalLink />, onClick: () => setOpen(u.id) }]), [actions, setOpen]);

  const s = stats.data;
  const tabs = [
    { id: "all", label: "All", count: s?.all },
    { id: "ACTIVE", label: "Active", count: s?.active },
    { id: "PENDING_PROFILE", label: "Pending profile", count: s?.pendingProfile },
    { id: "orders", label: "With orders", count: s?.withOrders },
    { id: "BANNED", label: "Banned", count: s?.banned },
    { id: "DELETED", label: "Deleted", count: s?.deleted },
  ];

  return (
    <>
      <PageHeader title="Users" description="Customers, their money and their account status." />
      <StatTabs items={tabs} value={tab} loading={stats.isLoading} onChange={pickTab} />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search name, phone, email, referral code…" }} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(u) => u.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={ls.onPageChange}
        onPageSizeChange={ls.onPageSizeChange}
        sort={ls.sort}
        onSortChange={ls.onSortChange}
        onRowClick={(u) => setOpen(u.id)}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/users", ls.query, "users.csv")}
        emptyTitle="No customers match"
        emptyDescription="Try another tab or clear a filter."
        storageKey="users"
      />
      <UserDrawer id={openId} onClose={() => setOpen(null)} actions={actions} />
      {actions.dialogs}
    </>
  );
}
