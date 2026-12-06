"use client";

import { useCallback, useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { ISSUE_LABEL, supportApi, type Escalation } from "../../../../lib/admin/api/support";
import { DataTable, DateTime, FilterBar, PageHeader, Tabs, type Column, type FilterDef } from "../../_ui";
import { EntityLink, Stack, useListQuery } from "../../_content/shared";
import SupportDrawer, { EscalationBadge } from "./SupportDrawer";

const TABS = [{ id: "open", label: "Open" }, { id: "assigned", label: "Assigned" }, { id: "resolved", label: "Resolved" }, { id: "all", label: "All" }];
const FILTERS: FilterDef[] = [
  { type: "select", id: "source", label: "Source", allLabel: "All sources", options: [{ value: "ORDER_HELP", label: "Customer order help" }, { value: "BHOJAI", label: "Partner (BhojAI)" }] },
  { type: "select", id: "issueType", label: "Issue", allLabel: "Any issue", options: Object.entries(ISSUE_LABEL).map(([value, label]) => ({ value, label })) },
  { type: "dateRange", label: "Raised" },
];

export default function SupportPage() {
  const { url, query: raw, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" });
  const tab = url.get("status") || "open";
  const query = useMemo(() => {
    const { status: _s, ...rest } = raw;
    void _s;
    return tab === "open" ? { ...rest, status: "OPEN", assigned: false } : tab === "assigned" ? { ...rest, status: "OPEN", assigned: true } : tab === "resolved" ? { ...rest, status: "RESOLVED" } : rest;
  }, [raw, tab]);
  const q = useAdminQuery(`content/support?${JSON.stringify(query)}`, (signal) => supportApi.list(query, signal));
  const [open, setOpen] = useState<string | null>(null);

  const columns = useMemo<Column<Escalation>[]>(() => [
    {
      id: "partner", header: "From", mobile: "title",
      cell: (e) => e.account
        ? <Stack primary={e.account.kitchen ? <EntityLink kind="kitchens" id={e.account.kitchen.id}>{e.account.kitchen.name}</EntityLink> : e.account.ownerName || "Partner"} secondary={`Partner · ${e.account.phone}`} />
        : <Stack primary={e.user?.fullName || "Customer"} secondary={`Customer · ${e.user?.phone ?? ""}`} />,
    },
    { id: "order", header: "Order", cell: (e) => (e.order ? <Stack primary={<span className="font-mono">#{e.order.orderNumber}</span>} secondary={e.issueType ? ISSUE_LABEL[e.issueType] : undefined} /> : <span className="text-[#8A9791]">n/a</span>) },
    { id: "reason", header: "Reason", cell: (e) => <span className="line-clamp-2 max-w-[320px] text-[13px] text-[#3D4D47]">{e.reason}</span> },
    { id: "status", header: "Status", sortable: true, cell: (e) => <EscalationBadge e={e} /> },
    { id: "assignee", header: "Assigned to", cell: (e) => e.assignedTo || <span className="text-[#8A9791]">Unassigned</span> },
    { id: "createdAt", header: "Raised", sortable: true, cell: (e) => <DateTime value={e.createdAt} relative /> },
    { id: "resolvedAt", header: "Resolved", sortable: true, defaultHidden: true, mobile: "hide", cell: (e) => (e.resolvedAt ? <DateTime value={e.resolvedAt} relative /> : "—") },
  ], []);
  const actions = useCallback((e: Escalation) => [{ label: "Open conversation", icon: <Eye />, onClick: () => setOpen(e.id) }], []);

  const filtered = !!(url.get("q") || url.get("from") || url.get("to") || url.get("paymentStatus") || url.get("assigned"));
  return (
    <>
      <PageHeader title="Support" description="Partners BhojAI could not help and customers asking for help with an order. Read the thread, reply, assign and close the loop." />
      <Tabs items={TABS} value={tab} onChange={(id) => url.set({ status: id === "open" ? null : id })} className="mb-3" ariaLabel="Request status" />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search reason, kitchen, phone or order #…" }} />
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(e) => e.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onRowClick={(e) => setOpen(e.id)} rowActions={actions}
        onExport={() => adminDownload("/admin/content/support", query, "support-requests.csv")} storageKey="support"
        emptyTitle={tab === "open" && !filtered ? "Nothing waiting for a human" : "No requests here"} emptyDescription={tab === "open" && !filtered ? "Every escalation has an owner. Nice." : "Try another tab or clear the filters."}
      />
      <SupportDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}
