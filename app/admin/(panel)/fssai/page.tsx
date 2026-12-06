"use client";

import { useCallback, useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { fssaiApi, type FssaiRow } from "../../../../lib/admin/api/support";
import { formatDate } from "../../../../lib/admin/format";
import { DataTable, DateTime, FilterBar, Money, PageHeader, StatusBadge, Tabs, type Column, type FilterDef } from "../../_ui";
import { EntityLink, Stack, useListQuery } from "../../_content/shared";
import FssaiDrawer, { FssaiBadge } from "./FssaiDrawer";

const TABS = [
  { id: "queue", label: "Review queue" }, { id: "DOCUMENTS_SUBMITTED", label: "Documents in" }, { id: "APPLICATION_FILED", label: "Filed" }, { id: "GOVT_REVIEW_IN_PROGRESS", label: "Govt review" },
  { id: "APPROVED", label: "Approved" }, { id: "REJECTED", label: "Rejected" }, { id: "PENDING_PAYMENT", label: "Awaiting payment" }, { id: "all", label: "All" },
];
const FILTERS: FilterDef[] = [
  { type: "select", id: "paymentStatus", label: "Payment", options: [{ value: "PAID", label: "Paid" }, { value: "PENDING", label: "Pending" }, { value: "FAILED", label: "Failed" }, { value: "REFUNDED", label: "Refunded" }] },
  { type: "dateRange", label: "Created" },
];

export default function FssaiPage() {
  const { url, query: raw, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" });
  const tab = url.get("status") || "queue";
  const query = useMemo(() => {
    const { status: _s, ...rest } = raw;
    void _s;
    return tab === "queue" ? { ...rest, queue: true } : tab === "all" ? rest : { ...rest, status: tab };
  }, [raw, tab]);
  const q = useAdminQuery(`content/fssai?${JSON.stringify(query)}`, (signal) => fssaiApi.list(query, signal));
  const [open, setOpen] = useState<string | null>(null);

  const columns = useMemo<Column<FssaiRow>[]>(() => [
    { id: "kitchen", header: "Kitchen", mobile: "title", cell: (r) => <Stack primary={r.account.kitchen ? <EntityLink kind="kitchens" id={r.account.kitchen.id}>{r.account.kitchen.name}</EntityLink> : "No kitchen yet"} secondary={`${r.account.ownerName || "Owner"} · ${r.account.phone}`} /> },
    { id: "status", header: "Status", sortable: true, cell: (r) => <FssaiBadge status={r.status} /> },
    { id: "payment", header: "Payment", cell: (r) => <Stack primary={<Money value={r.totalFee} />} secondary={<StatusBadge status={r.paymentStatus} dot={false} className="!px-1.5 !py-0.5 !text-[11px]" />} /> },
    { id: "licence", header: "Licence", cell: (r) => (r.licenseNumber ? <Stack primary={<span className="font-mono text-[12.5px]">{r.licenseNumber}</span>} secondary={r.validTill ? `till ${formatDate(r.validTill)}` : undefined} /> : <span className="text-[#8A9791]">—</span>) },
    { id: "submittedAt", header: "Submitted", sortable: true, cell: (r) => (r.submittedAt ? <DateTime value={r.submittedAt} relative /> : <span className="text-[#8A9791]">—</span>) },
    { id: "createdAt", header: "Created", sortable: true, defaultHidden: true, mobile: "hide", cell: (r) => <DateTime value={r.createdAt} relative /> },
    { id: "updatedAt", header: "Updated", sortable: true, defaultHidden: true, mobile: "hide", cell: (r) => <DateTime value={r.updatedAt} relative /> },
  ], []);
  const actions = useCallback((r: FssaiRow) => [{ label: "Review", icon: <Eye />, onClick: () => setOpen(r.id) }], []);

  const filtered = !!(url.get("q") || url.get("from") || url.get("to") || url.get("paymentStatus") || url.get("assigned"));
  return (
    <>
      <PageHeader title="FSSAI assistance" description="Kitchens that asked us to get their food licence. Review documents, file the application and record the outcome." />
      <Tabs items={TABS} value={tab} onChange={(id) => url.set({ status: id === "queue" ? null : id })} className="mb-3" ariaLabel="Request status" />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search kitchen, owner, phone or licence…" }} />
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(r) => r.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onRowClick={(r) => setOpen(r.id)} rowActions={actions}
        onExport={() => adminDownload("/admin/content/fssai", query, "fssai-requests.csv")} storageKey="fssai"
        emptyTitle={tab === "queue" && !filtered ? "The review queue is empty" : "No requests here"} emptyDescription={tab === "queue" && !filtered ? "New requests show up once a partner pays and submits documents." : "Try another tab or clear the filters."}
      />
      <FssaiDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}
