"use client";

import { useMemo, useState } from "react";
import { Ban, Send } from "lucide-react";
import { broadcastsApi, describeSegment, type Broadcast } from "../../../../lib/admin/api/broadcasts";
import { formatNumber } from "../../../../lib/admin/format";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { Button, ConfirmDialog, DataTable, DateTime, Drawer, FilterBar, KeyValueGrid, StatusBadge, type Column, type FilterDef, type MenuItem } from "../../_ui";

const FILTERS: FilterDef[] = [
  { type: "select", id: "status", label: "Status", allLabel: "All statuses", options: ["SCHEDULED", "SENDING", "SENT", "FAILED", "CANCELLED"].map((s) => ({ value: s, label: s[0] + s.slice(1).toLowerCase() })) },
  { type: "select", id: "audience", label: "Audience", allLabel: "Everyone", options: [{ value: "CUSTOMERS", label: "Customers" }, { value: "KITCHENS", label: "Kitchens" }, { value: "BOTH", label: "Both" }] },
  { type: "dateRange", label: "Created" },
];

export default function HistoryTab({ onCompose }: { onCompose: () => void }) {
  const list = useListState(["status", "audience"], { defaultSort: { key: "createdAt", order: "desc" } });
  const query = list.query as Record<string, string | number>;
  const q = useAdminQuery(`broadcast-list?${JSON.stringify(query)}`, (s) => broadcastsApi.list(query, s), { refreshInterval: 15_000 });
  const [open, setOpen] = useState<Broadcast | null>(null);
  const [cancelId, setCancelId] = useState<Broadcast | null>(null);
  const [sendId, setSendId] = useState<Broadcast | null>(null);
  const sendNow = useAdminMutation((id: string) => broadcastsApi.sendNow(id), { successMessage: "Broadcast sent", invalidate: ["broadcast", "audit"] });
  const cancel = useAdminMutation((id: string) => broadcastsApi.cancel(id), { successMessage: "Broadcast cancelled", invalidate: ["broadcast", "audit"] });

  const columns = useMemo<Column<Broadcast>[]>(
    () => [
      { id: "title", header: "Broadcast", cell: (b) => <div className="min-w-0 max-w-[320px]"><div className="truncate font-semibold text-[#0F1F1A]">{b.title}</div><div className="truncate text-[12.5px] text-[#5B6B65]">{b.body}</div></div> },
      { id: "audience", header: "Audience", cell: (b) => <span className="text-[13px]">{describeSegment(b)}</span> },
      { id: "status", header: "Status", sortable: true, cell: (b) => <StatusBadge status={b.status} tone={b.status === "SENT" ? "green" : b.status === "SCHEDULED" || b.status === "SENDING" ? "blue" : b.status === "FAILED" ? "red" : "gray"} /> },
      { id: "scheduledAt", header: "When", sortable: true, cell: (b) => <DateTime value={b.sentAt ?? b.scheduledAt} className="!whitespace-normal" /> },
      { id: "targetedCount", header: "Targeted", sortable: true, align: "right", cell: (b) => <span className="tabular-nums">{formatNumber(b.stats.targeted)}</span> },
      { id: "inApp", header: "In-app", align: "right", cell: (b) => <span className="tabular-nums">{formatNumber(b.stats.inApp)}</span> },
      { id: "push", header: "Push sent / failed", align: "right", cell: (b) => <span className="tabular-nums">{formatNumber(b.stats.pushSent)} / {formatNumber(b.stats.pushFailed)}</span> },
    ],
    [],
  );

  const actions = (b: Broadcast): MenuItem[] => [
    { label: "Send now", icon: <Send className="h-4 w-4" />, perm: "content:write", hidden: b.status !== "SCHEDULED", onClick: () => setSendId(b) },
    { label: "Cancel", icon: <Ban className="h-4 w-4" />, perm: "content:write", tone: "danger", hidden: b.status !== "SCHEDULED", onClick: () => setCancelId(b) },
  ];

  const s = q.data?.summary;
  return (
    <>
      {s && (
        <p className="mb-4 text-[13px] text-[#5B6B65]" data-testid="broadcast-summary">
          <b className="tabular-nums text-[#0F1F1A]">{s.usedLast24h}</b> of {s.dailyLimit} daily broadcasts used in the last 24 hours
          {s.scheduled > 0 && <> &middot; <b className="tabular-nums text-[#0F1F1A]">{s.scheduled}</b> scheduled</>}
          {!s.pushEnabled && <> &middot; push is not configured (in-app only)</>}
        </p>
      )}
      <FilterBar filters={FILTERS} values={list.url.params} onChange={list.url.set} search={{ placeholder: "Search title or message..." }} />
      <DataTable
        columns={columns}
        rows={q.data?.items}
        rowKey={(b) => b.id}
        loading={q.isLoading}
        fetching={q.isFetching}
        error={q.error}
        onRetry={q.refetch}
        meta={q.data?.meta}
        onPageChange={list.onPageChange}
        onPageSizeChange={list.onPageSizeChange}
        sort={list.sort}
        onSortChange={list.onSortChange}
        onRowClick={(b) => setOpen(b)}
        rowActions={actions}
        emptyTitle="No broadcasts yet"
        emptyDescription="Compose your first announcement to customers or kitchen partners."
        emptyAction={<Button perm="content:write" onClick={onCompose}>Compose a broadcast</Button>}
        storageKey="broadcasts"
      />

      <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ""}>
        {open && (
          <div className="space-y-5">
            <p className="whitespace-pre-wrap break-words text-[14px] text-[#3D4D47]">{open.body}</p>
            <KeyValueGrid
              items={[
                { label: "Status", value: <StatusBadge status={open.status} /> },
                { label: "Type", value: open.kind === "SERVICE" ? "Service notice" : "Promotion" },
                { label: "Audience", value: describeSegment(open), wide: true },
                { label: "Opens", value: open.deepLink },
                { label: "Scheduled for", value: <DateTime value={open.scheduledAt} /> },
                { label: "Sent at", value: open.sentAt ? <DateTime value={open.sentAt} /> : null },
                { label: "Targeted", value: formatNumber(open.stats.targeted) },
                { label: "In-app created", value: formatNumber(open.stats.inApp) },
                { label: "Push delivered", value: formatNumber(open.stats.pushSent) },
                { label: "Push failed", value: formatNumber(open.stats.pushFailed) },
                { label: "Not pushed (no device / opted out)", value: formatNumber(open.stats.pushSkipped), wide: true },
                { label: "Error", value: open.error, wide: true },
              ]}
            />
          </div>
        )}
      </Drawer>

      <ConfirmDialog open={!!sendId} onClose={() => setSendId(null)} title="Send this broadcast now?" description={sendId && <>&ldquo;{sendId.title}&rdquo; will go out immediately to {formatNumber(sendId.stats.targeted)} people.</>} confirmLabel="Send now" onConfirm={() => sendNow.mutateAsync(sendId!.id).then((b) => { setOpen((o) => (o?.id === b.id ? b : o)); })} />
      <ConfirmDialog open={!!cancelId} onClose={() => setCancelId(null)} tone="danger" title="Cancel this scheduled broadcast?" description={cancelId && <>&ldquo;{cancelId.title}&rdquo; will not be sent.</>} confirmLabel="Cancel broadcast" cancelLabel="Keep it" onConfirm={() => cancel.mutateAsync(cancelId!.id)} />
    </>
  );
}
