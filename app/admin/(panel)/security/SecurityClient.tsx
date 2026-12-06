"use client";

import { useCallback, useMemo, useState } from "react";
import { Ban, Eye, LogOut, Smartphone, UserX } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { securityApi, type OtpLogRow, type SessionRow } from "../../../../lib/admin/api/security";
import { Button, ConfirmDialog, DataTable, DateTime, FilterBar, Modal, PageHeader, StatusBadge, Tabs, type Column, type FilterDef } from "../../_ui";
import { KitchenLink, UserLink } from "../../_ui/links";
import { Stack, useListQuery } from "../../_content/shared";

type View = "otp" | "sessions";

export default function SecurityClient() {
  const { url } = useListQuery();
  const view: View = url.get("view") === "sessions" ? "sessions" : "otp";
  return (
    <>
      <PageHeader title="Security" description="OTP requests and login sessions. Phone numbers are masked to the last 4 digits, OTP codes and tokens are never shown. Revealing a number and revoking a session are written to the audit log." />
      <Tabs className="mb-5" ariaLabel="Security sections" value={view} onChange={(id) => url.set({ view: id === "otp" ? null : id, status: null, purpose: null, type: null, state: null, from: null, to: null, q: null, sort: null, order: null })} items={[{ id: "otp", label: "OTP requests", icon: <Smartphone className="h-4 w-4" /> }, { id: "sessions", label: "Devices and sessions", icon: <LogOut className="h-4 w-4" /> }]} />
      {view === "otp" ? <OtpLogs /> : <Sessions />}
    </>
  );
}

// ── OTP logs ────────────────────────────────────────────────────────────────
const OTP_FILTERS: FilterDef[] = [
  { type: "select", id: "status", label: "Status", allLabel: "Any status", options: [{ value: "PENDING", label: "Pending" }, { value: "USED", label: "Used" }, { value: "EXPIRED", label: "Expired" }, { value: "LOCKED", label: "Locked (too many tries)" }] },
  { type: "select", id: "purpose", label: "Purpose", allLabel: "Any purpose", options: [{ value: "LOGIN", label: "Customer login" }, { value: "VERIFY_PHONE", label: "Partner login" }, { value: "RESET", label: "Reset" }, { value: "ACCOUNT_DELETION", label: "Account deletion" }] },
  { type: "dateRange", label: "Requested" },
];
const PURPOSE_LABEL: Record<string, string> = { LOGIN: "Customer login", VERIFY_PHONE: "Partner login", RESET: "Reset", ACCOUNT_DELETION: "Account deletion" };
const OTP_TONE: Record<string, "green" | "amber" | "red" | "gray"> = { USED: "green", PENDING: "amber", EXPIRED: "gray", LOCKED: "red" };

function OtpLogs() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" }, {});
  const q = useAdminQuery(`security/otp?${JSON.stringify(query)}`, (signal) => securityApi.otpLogs(query, signal));
  const { can } = useAdminAuth();
  const [revealed, setRevealed] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<OtpLogRow | null>(null);
  const reveal = useAdminMutation((row: OtpLogRow) => securityApi.revealPhone(row.id), { onSuccess: (r) => setRevealed((m) => ({ ...m, [r.id]: r.phone })), successMessage: "Phone revealed. This was recorded in the audit log." });

  const columns = useMemo<Column<OtpLogRow>[]>(
    () => [
      { id: "createdAt", header: "Requested", sortable: true, cell: (r) => <DateTime value={r.createdAt} seconds className="!whitespace-normal md:!whitespace-nowrap" /> },
      { id: "phone", header: "Phone", mobile: "title", cell: (r) => (
        <span className="inline-flex items-center gap-2">
          <span className="font-mono text-[13px] tabular-nums" data-testid="otp-phone">{revealed[r.id] ?? r.phone}</span>
          {!revealed[r.id] && can("security:write") && (
            <button type="button" onClick={(e) => { e.stopPropagation(); setConfirm(r); }} className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12px] font-semibold text-[#12865F] hover:bg-[#E6F6EF]" aria-label={`Reveal full phone for request ${r.phone}`}>
              <Eye className="h-3.5 w-3.5" />Reveal
            </button>
          )}
        </span>
      ) },
      { id: "purpose", header: "Purpose", cell: (r) => PURPOSE_LABEL[r.purpose] ?? r.purpose },
      { id: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} tone={OTP_TONE[r.status]} /> },
      { id: "attempts", header: "Attempts", sortable: true, align: "right", cell: (r) => <span className="tabular-nums">{r.attempts} / {r.maxAttempts}</span> },
      { id: "ip", header: "IP address", cell: (r) => <span className="font-mono text-[12px]">{r.ip ?? "—"}</span> },
      { id: "account", header: "Account", defaultHidden: true, cell: (r) => (r.userId ? <UserLink id={r.userId}>Customer</UserLink> : <span className="text-[#8A9791]">No customer account</span>) },
      { id: "expiresAt", header: "Expires", defaultHidden: true, cell: (r) => <DateTime value={r.expiresAt} seconds className="!whitespace-normal md:!whitespace-nowrap" /> },
    ],
    [revealed, can],
  );
  const filtered = !!(url.get("q") || url.get("status") || url.get("purpose") || url.get("from"));
  return (
    <>
      <FilterBar filters={OTP_FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search by phone digits (e.g. last 4)…" }} />
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(r) => r.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onExport={() => adminDownload("/admin/security/otp-logs", query, "otp-logs.csv")} storageKey="security-otp"
        emptyTitle={filtered ? "No OTP requests match" : "No OTP requests yet"} emptyDescription={filtered ? "Try a wider date range or clear the filters." : "Requests appear when customers and partners sign in."}
      />
      <ConfirmDialog
        open={!!confirm} onClose={() => setConfirm(null)} title="Reveal the full phone number?" confirmLabel="Reveal"
        description={<>This shows the full number for the request made at <b>{confirm ? new Date(confirm.createdAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : ""}</b>. Who revealed which request is written to the audit log.</>}
        onConfirm={() => reveal.mutateAsync(confirm!)}
      />
    </>
  );
}

// ── Sessions ────────────────────────────────────────────────────────────────
const SESSION_FILTERS: FilterDef[] = [
  { type: "select", id: "type", label: "Who", allLabel: "Customers and partners", options: [{ value: "customer", label: "Customers" }, { value: "kitchen", label: "Kitchen partners" }] },
  { type: "select", id: "state", label: "State", allLabel: "Any state", options: [{ value: "active", label: "Active" }, { value: "revoked", label: "Revoked" }, { value: "expired", label: "Expired" }] },
  { type: "dateRange", label: "Signed in" },
];

function Sessions() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "createdAt", order: "desc" });
  const q = useAdminQuery(`security/sessions?${JSON.stringify(query)}`, (signal) => securityApi.sessions(query, signal));
  const { can } = useAdminAuth();
  const canWrite = can("security:write");
  const [revoke, setRevoke] = useState<SessionRow | null>(null);
  const [subject, setSubject] = useState<SessionRow | null>(null);
  const [all, setAll] = useState(false);
  const inv = { invalidate: ["security/sessions"] };
  const doRevoke = useAdminMutation((s: SessionRow) => securityApi.revoke(s.type, s.id), { ...inv, successMessage: "Session revoked" });
  const doSubject = useAdminMutation((s: SessionRow) => securityApi.revokeSubject(s.type, s.subjectId), { ...inv, successMessage: (r) => `Signed out of ${r.revokedSessions} session${r.revokedSessions === 1 ? "" : "s"}` });
  const doAll = useAdminMutation((scope: "customers" | "kitchens" | "all") => securityApi.forceLogoutAll(scope), { ...inv, successMessage: (r) => `Signed out ${r.revokedCustomerSessions} customer and ${r.revokedKitchenSessions} partner sessions` });

  const columns = useMemo<Column<SessionRow>[]>(
    () => [
      { id: "who", header: "Who", mobile: "title", cell: (s) => <Stack primary={s.type === "kitchen" ? <KitchenLink id={null}>{s.subjectName || "Partner"}</KitchenLink> : <UserLink id={s.subjectId}>{s.subjectName || "Customer"}</UserLink>} secondary={`${s.type === "kitchen" ? "Partner" : "Customer"} · ${s.phone}`} /> },
      { id: "device", header: "Device", cell: (s) => <span className="line-clamp-2 max-w-[240px] text-[13px] text-[#3D4D47]">{s.device || "Unknown device"}</span> },
      { id: "ip", header: "IP address", defaultHidden: true, cell: (s) => <span className="font-mono text-[12px]">{s.ip ?? "—"}</span> },
      { id: "createdAt", header: "Last sign-in", sortable: true, cell: (s) => <DateTime value={s.issuedAt} relative className="!whitespace-normal md:!whitespace-nowrap" /> },
      { id: "expiresAt", header: "Expires", sortable: true, defaultHidden: true, cell: (s) => <DateTime value={s.expiresAt} className="!whitespace-normal md:!whitespace-nowrap" /> },
      { id: "state", header: "State", cell: (s) => <StatusBadge status={s.state} tone={s.state === "active" ? "green" : s.state === "revoked" ? "red" : "gray"} /> },
    ],
    [],
  );
  const actions = useCallback((s: SessionRow) => canWrite ? [
    ...(s.state === "active" ? [{ label: "Revoke this session", icon: <Ban />, tone: "danger" as const, onClick: () => setRevoke(s) }] : []),
    { label: "Sign out everywhere", icon: <UserX />, tone: "danger" as const, onClick: () => setSubject(s) },
  ] : [], [canWrite]);
  const filtered = !!(url.get("q") || url.get("type") || url.get("state") || url.get("from"));
  return (
    <>
      <FilterBar filters={SESSION_FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search name, phone digits, device or IP…" }}
        actions={canWrite ? <Button variant="danger" size="sm" leftIcon={<LogOut className="h-4 w-4" />} onClick={() => setAll(true)}>Force logout all</Button> : undefined} />
      <p className="mb-3 text-[12.5px] text-[#6B7A74]">Sessions renew when the app refreshes its login, so the sign-in time is the last time the device was used.</p>
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(s) => `${s.type}:${s.id}`} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} rowActions={actions} onExport={() => adminDownload("/admin/security/sessions", query, "sessions.csv")} storageKey="security-sessions"
        emptyTitle={filtered ? "No sessions match" : "No sessions yet"} emptyDescription={filtered ? "Try another state or clear the filters." : "Sessions appear when people sign in to the apps."}
      />
      <ConfirmDialog open={!!revoke} onClose={() => setRevoke(null)} tone="danger" title="Revoke this session?" confirmLabel="Revoke" description="That device is signed out the next time it refreshes its login." onConfirm={() => doRevoke.mutateAsync(revoke!)} />
      <ConfirmDialog open={!!subject} onClose={() => setSubject(null)} tone="danger" title={`Sign ${subject?.subjectName || "this person"} out everywhere?`} confirmLabel="Sign out everywhere" description="Every device of this account has to sign in again." onConfirm={() => doSubject.mutateAsync(subject!)} />
      <ForceAll open={all} onClose={() => setAll(false)} onRun={(scope) => doAll.mutateAsync(scope)} />
    </>
  );
}

function ForceAll({ open, onClose, onRun }: { open: boolean; onClose: () => void; onRun: (s: "customers" | "kitchens" | "all") => Promise<unknown> }) {
  const [scope, setScope] = useState<"customers" | "kitchens" | "all">("all");
  if (!open) return null;
  return (
    <Modal open onClose={onClose} size="sm" title="Force logout" description="Use after a suspected leak. Everyone in scope has to sign in again with an OTP."
      footer={null}>
      <div role="radiogroup" aria-label="Who to sign out" className="mb-4 flex flex-col gap-2">
        {([["all", "Everyone (customers and partners)"], ["customers", "Customers only"], ["kitchens", "Kitchen partners only"]] as const).map(([v, l]) => (
          <label key={v} className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-[#DDE5E1] px-3 py-2 text-[13.5px] has-[:checked]:border-[#12865F] has-[:checked]:bg-[#F1FAF6]">
            <input type="radio" name="scope" checked={scope === v} onChange={() => setScope(v)} className="accent-[#12865F]" />{l}
          </label>
        ))}
      </div>
      <ConfirmInline onCancel={onClose} onConfirm={() => onRun(scope).then(onClose)} />
    </Modal>
  );
}

function ConfirmInline({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => Promise<unknown> }) {
  const [phrase, setPhrase] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex flex-col gap-3">
      <label className="text-[13px] font-semibold text-[#3D4D47]" htmlFor="force-phrase">Type &quot;LOGOUT ALL&quot; to confirm</label>
      <input id="force-phrase" value={phrase} onChange={(e) => setPhrase(e.target.value)} autoComplete="off" className="h-10 rounded-lg border border-[#DDE5E1] px-3 text-[14px] focus:border-[#12865F] focus:outline-none focus:ring-[3px] focus:ring-[#12865F]/15" />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button variant="danger" loading={busy} disabled={phrase.trim() !== "LOGOUT ALL"} onClick={async () => { setBusy(true); try { await onConfirm(); } catch { /* toasted */ } finally { setBusy(false); } }}>Sign everyone out</Button>
      </div>
    </div>
  );
}
