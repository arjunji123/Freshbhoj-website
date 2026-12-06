"use client";

import { useMemo, useState } from "react";
import { Check, ChevronRight, Copy } from "lucide-react";
import type { AuditEntry } from "../../../../lib/admin/api/audit";
import { adminGet, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { staffApi } from "../../../../lib/admin/api/staff";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import { DataTable, DateTime, FilterBar, PageHeader, StatusBadge, cn, type Column, type FilterDef } from "../../_ui";

const PREFIXES = ["auth", "staff", "bhojai", "otp-log", "session", "kitchen", "user", "order", "meal", "category", "cuisine", "coupon", "banner", "ad", "reel", "story", "review", "subscription", "payout", "withdrawal", "fssai", "support", "faq", "config", "notification", "waitlist"];
const ENTITIES = ["Admin", "AppConfig", "Coupon", "Cuisine", "FaqItem", "FssaiAssistanceRequest", "HomeBanner", "AdminAccount", "BhojAiConversation", "OtpLog", "Session", "Kitchen", "KitchenStory", "Meal", "MealCategory", "Notification", "Order", "Payout", "Reel", "ReelCampaign", "Review", "Subscription", "User", "Withdrawal"];
const pretty = (s: string) => s.replace(/([a-z])([A-Z])/g, "$1 $2");

const ROLE_OPTIONS = [{ value: "OWNER", label: "Owner" }, { value: "ADMIN", label: "Admin" }, { value: "SUPPORT", label: "Support" }, { value: "FINANCE", label: "Finance" }, { value: "VIEWER", label: "Viewer" }];
const BASE_FILTERS: FilterDef[] = [
  { type: "select", id: "action", label: "Action", allLabel: "All actions", options: PREFIXES.map((p) => ({ value: `${p}.`, label: `${p[0].toUpperCase()}${p.slice(1)}…` })) },
  { type: "select", id: "entityType", label: "Entity", allLabel: "All entities", options: ENTITIES.map((e) => ({ value: e, label: pretty(e) })) },
  { type: "select", id: "actorRole", label: "Role", allLabel: "Any role", options: ROLE_OPTIONS },
  { type: "dateRange", label: "Date" },
];

function statusOf(e: AuditEntry): number | null {
  const s = e.metadata && typeof e.metadata === "object" ? (e.metadata as Record<string, unknown>).status : null;
  return typeof s === "number" ? s : null;
}

function Details({ entry }: { entry: AuditEntry }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const json = useMemo(() => (entry.metadata ? JSON.stringify(entry.metadata, null, 2) : ""), [entry.metadata]);
  if (!entry.metadata)
    return <span className="text-[12.5px] text-[#8A9791]">No request details</span>;
  return (
    <div className="min-w-0 max-w-full" onClick={(e) => e.stopPropagation()}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#12865F] hover:underline">
        <ChevronRight className={cn("h-4 w-4 transition-transform", open && "rotate-90")} />
        {open ? "Hide details" : "Details"}
      </button>
      {open && (
        <div className="adm-fade relative mt-2 w-full min-w-0 max-w-[380px]">
          <pre className="adm-scroll max-h-[320px] overflow-auto whitespace-pre-wrap break-all rounded-lg border border-[#E6ECE9] bg-[#F6F8F7] p-3 pr-10 font-mono text-[12px] leading-relaxed text-[#2B3A35]">{json}</pre>
          <button
            type="button"
            aria-label="Copy JSON"
            onClick={() => void navigator.clipboard?.writeText(json).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
            className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-md border border-[#DDE5E1] bg-white text-[#5B6B65] hover:bg-[#F1F5F3]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-[#12865F]" /> : <Copy className="h-3.5 w-3.5" />}
          </button>
        </div>
      )}
    </div>
  );
}

const csvCell = (v: unknown) => {
  const t = v === null || v === undefined ? "" : typeof v === "string" ? v : JSON.stringify(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

/** The audit endpoint has no `format=csv`, so the filtered result is paged through (max 5,000 rows) and written client-side. */
async function exportCsv(query: Record<string, string | number | undefined>) {
  const rows: AuditEntry[] = [];
  for (let page = 1; page <= 50; page++) {
    const res = await adminGet<Paged<AuditEntry>>("/admin/audit-log", { ...query, page, limit: 100 });
    rows.push(...res.items);
    if (!res.meta.hasNextPage) break;
  }
  const head = ["When (UTC)", "Actor", "Actor role", "Action", "Entity type", "Entity id", "Summary", "IP", "Request metadata"];
  const body = rows.map((e) => [e.createdAt, e.actorName, e.actorRole, e.action, e.entityType, e.entityId, e.summary, e.ip, e.metadata].map(csvCell).join(","));
  const href = URL.createObjectURL(new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = href;
  a.download = "audit-log.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

export default function AuditLogClient() {
  const url = useUrlState({ limit: 20 });
  const query = { ...url.params, page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = url.get("sort") ? { key: url.get("sort")!, order: (url.get("order") || "asc") as "asc" | "desc" } : null;
  const q = useAdminQuery<Paged<AuditEntry>>(`audit?${JSON.stringify(query)}`, (signal) => adminGet("/admin/audit-log", query, { signal }));
  // Actor picker: the owner can name individual staff; everyone else filters by role.
  const { can } = useAdminAuth();
  const staff = useAdminQuery(can("staff:read") ? "staff/actors" : null, (signal) => staffApi.list({ limit: 100 }, signal));
  const filters = useMemo<FilterDef[]>(() => {
    const actors = [{ value: "owner", label: "Owner" }, ...(staff.data?.items ?? []).map((s) => ({ value: s.id, label: `${s.name} (${s.role.toLowerCase()})` }))];
    const f = [...BASE_FILTERS];
    if (can("staff:read")) f.splice(2, 0, { type: "select", id: "actor", label: "Actor", allLabel: "Anyone", options: actors });
    return f;
  }, [staff.data, can]);

  const columns = useMemo<Column<AuditEntry>[]>(
    () => [
      { id: "createdAt", header: "When", sortable: true, width: "190px", cell: (e) => <DateTime value={e.createdAt} seconds /> },
      { id: "actor", header: "Actor", cell: (e) => (e.actorName ? <span className="inline-flex flex-col leading-tight"><span className="font-semibold text-[#0F1F1A]">{e.actorName}</span><span className="text-[11.5px] text-[#6B7A74]">{e.actorRole ? e.actorRole[0] + e.actorRole.slice(1).toLowerCase() : ""}</span></span> : <span className="text-[#8A9791]" title="Not signed in (for example a failed login)">—</span>) },
      { id: "action", header: "Action", sortable: true, cell: (e) => <code className="rounded bg-[#EEF2F0] px-1.5 py-0.5 text-[12.5px] font-semibold text-[#2B3A35]">{e.action}</code> },
      { id: "entity", header: "Entity", cell: (e) => (e.entityType ? <span>{pretty(e.entityType)}{e.entityId && <span className="ml-1.5 font-mono text-[11.5px] text-[#8A9791]" title={e.entityId}>{e.entityId.slice(0, 8)}</span>}</span> : <span className="text-[#8A9791]">—</span>) },
      { id: "result", header: "Result", cell: (e) => { const s = statusOf(e); return s === null ? <span className="text-[#8A9791]">—</span> : <StatusBadge status={s < 400 ? "SUCCESS" : "FAILED"} label={String(s)} />; } },
      { id: "summary", header: "Summary", defaultHidden: true, cell: (e) => <span className="break-words text-[#3D4D47]">{e.summary}</span> },
      { id: "ip", header: "IP", defaultHidden: true, cell: (e) => <span className="font-mono text-[12px]">{e.ip ?? "—"}</span> },
      { id: "details", header: "Request", width: "380px", cell: (e) => <Details entry={e} /> },
    ],
    [],
  );

  return (
    <>
      <PageHeader title="Audit log" description="Every change made from this admin panel, with the redacted request that caused it. Secrets and codes are never stored." />
      <FilterBar filters={filters} values={url.params} onChange={url.set} search={{ placeholder: "Search summary, action, actor or entity id…" }} />
      <DataTable
        columns={columns}
        rows={q.data?.items}
        rowKey={(e) => e.id}
        loading={q.isLoading}
        fetching={q.isFetching}
        error={q.error}
        onRetry={q.refetch}
        meta={q.data?.meta}
        onPageChange={(p) => url.set({ page: p }, { push: true })}
        onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort}
        onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })}
        onExport={() => exportCsv({ ...url.params, page: undefined, limit: undefined })}
        emptyTitle="No audit entries match"
        emptyDescription="Try a wider date range or clear the filters."
        storageKey="audit-log"
      />
    </>
  );
}
