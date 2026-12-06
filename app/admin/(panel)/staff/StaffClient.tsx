"use client";

import { useCallback, useMemo, useState } from "react";
import { Check, Copy, KeyRound, Pencil, Plus, Power, ShieldCheck, Trash2, TriangleAlert } from "lucide-react";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { ROLE_INFO, staffApi, type StaffRole, type StaffRow, type StaffWithCode } from "../../../../lib/admin/api/staff";
import { Button, Card, ConfirmDialog, DataTable, DateTime, FilterBar, FormField, Input, Modal, PageHeader, Select, StatusBadge, Textarea, type Column, type FilterDef } from "../../_ui";
import { Stack, useListQuery } from "../../_content/shared";

const ROLES = (["ADMIN", "SUPPORT", "FINANCE", "VIEWER"] as StaffRole[]).map((r) => ({ value: r, label: ROLE_INFO[r].label }));
const FILTERS: FilterDef[] = [
  { type: "select", id: "role", label: "Role", allLabel: "All roles", options: ROLES },
  { type: "select", id: "state", label: "State", allLabel: "Active and inactive", options: [{ value: "active", label: "Active" }, { value: "inactive", label: "Deactivated" }] },
];
const ROLE_TONE = { ADMIN: "blue", SUPPORT: "purple", FINANCE: "amber", VIEWER: "gray" } as const;

export default function StaffClient() {
  const { url, query } = useListQuery();
  const q = useAdminQuery(`staff?${JSON.stringify(query)}`, (signal) => staffApi.list(query, signal));
  const [editing, setEditing] = useState<StaffRow | "new" | null>(null);
  const [code, setCode] = useState<{ who: StaffWithCode; kind: "created" | "rotated" } | null>(null);
  const [rotate, setRotate] = useState<StaffRow | null>(null);
  const [toggle, setToggle] = useState<StaffRow | null>(null);
  const [del, setDel] = useState<StaffRow | null>(null);
  const inv = { invalidate: ["staff", "audit"] };
  const doRotate = useAdminMutation((s: StaffRow) => staffApi.rotate(s.id), { ...inv, onSuccess: (who) => setCode({ who, kind: "rotated" }) });
  const doToggle = useAdminMutation((s: StaffRow) => staffApi.setActive(s.id, !s.isActive), { ...inv, successMessage: (_r, s) => (s.isActive ? "Deactivated. Their sessions ended." : "Reactivated") });
  const doDelete = useAdminMutation((s: StaffRow) => staffApi.remove(s.id, s.name), { ...inv, successMessage: "Staff account deleted" });

  const columns = useMemo<Column<StaffRow>[]>(
    () => [
      { id: "name", header: "Name", mobile: "title", cell: (s) => <Stack primary={s.name} secondary={s.note} /> },
      { id: "role", header: "Role", cell: (s) => <StatusBadge status={s.role} label={ROLE_INFO[s.role].label} tone={ROLE_TONE[s.role]} dot={false} /> },
      { id: "state", header: "State", cell: (s) => (s.lockedUntil ? <StatusBadge status="LOCKED" label="Locked (too many tries)" tone="red" /> : <StatusBadge status={s.isActive ? "ACTIVE" : "INACTIVE"} label={s.isActive ? "Active" : "Deactivated"} tone={s.isActive ? "green" : "gray"} />) },
      { id: "codeId", header: "Code id", cell: (s) => <code className="rounded bg-[#EEF2F0] px-1.5 py-0.5 text-[12px] font-semibold text-[#2B3A35]" title="The first part of the access code. The rest is secret and cannot be shown again.">{s.codeId}…</code> },
      { id: "lastLoginAt", header: "Last sign-in", cell: (s) => (s.lastLoginAt ? <span className="inline-flex flex-col"><DateTime value={s.lastLoginAt} relative className="!whitespace-normal md:!whitespace-nowrap" />{s.lastLoginIp && <span className="font-mono text-[11px] text-[#8A9791]">{s.lastLoginIp}</span>}</span> : <span className="text-[#8A9791]">Never</span>) },
      { id: "createdAt", header: "Added", defaultHidden: true, cell: (s) => <span className="text-[13px]"><DateTime value={s.createdAt} className="!whitespace-normal md:!whitespace-nowrap" />{s.createdByName ? ` · by ${s.createdByName}` : ""}</span> },
    ],
    [],
  );
  const actions = useCallback((s: StaffRow) => [
    { label: "Edit name or role", icon: <Pencil />, onClick: () => setEditing(s) },
    { label: "Rotate access code", icon: <KeyRound />, onClick: () => setRotate(s) },
    { label: s.isActive ? "Deactivate" : "Reactivate", icon: <Power />, onClick: () => (s.isActive ? setToggle(s) : doToggle.mutate(s)) },
    { label: "Delete", icon: <Trash2 />, tone: "danger" as const, separator: true, onClick: () => setDel(s) },
  ], [doToggle]);

  return (
    <>
      <PageHeader title="Staff" description="People who can sign in to this panel with their own access code. Each code is shown once, stored only as a hash, and can be rotated or revoked at any time." actions={<Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>Add staff</Button>} />

      <Card className="mb-5" title="Roles">
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {(["OWNER", "ADMIN", "SUPPORT", "FINANCE", "VIEWER"] as const).map((r) => (
            <li key={r} className="rounded-xl border border-[#E6ECE9] p-3">
              <div className="flex items-center gap-1.5 text-[13.5px] font-bold text-[#0F1F1A]">{r === "OWNER" && <ShieldCheck className="h-4 w-4 text-[#12865F]" />}{ROLE_INFO[r].label}</div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#5B6B65]">{ROLE_INFO[r].summary}</p>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[12.5px] text-[#6B7A74]">The owner is not a staff account: it signs in with the server access code, can never be removed or locked out from here, and is the only one who can manage staff.</p>
      </Card>

      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search name or note…" }} />
      <DataTable
        columns={columns} rows={q.data?.items} rowKey={(s) => s.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
        meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        rowActions={actions} onRowClick={(s) => setEditing(s)} storageKey="staff"
        emptyTitle="No staff yet" emptyDescription="Add a teammate and pick the least access they need. You will see their access code once, to hand over."
      />

      {editing && <StaffForm key={editing === "new" ? "new" : editing.id} initial={editing === "new" ? null : editing} onClose={() => setEditing(null)} onCreated={(who) => { setEditing(null); setCode({ who, kind: "created" }); }} />}
      {code && <CodeModal who={code.who} kind={code.kind} onClose={() => setCode(null)} />}
      <ConfirmDialog open={!!rotate} onClose={() => setRotate(null)} tone="danger" title={`Rotate ${rotate?.name}'s access code?`} confirmLabel="Rotate code" description="The current code stops working immediately and any session they have open is signed out. You will see the new code once." onConfirm={() => doRotate.mutateAsync(rotate!)} />
      <ConfirmDialog open={!!toggle} onClose={() => setToggle(null)} tone="danger" title={`Deactivate ${toggle?.name}?`} confirmLabel="Deactivate" description="They are signed out right away and cannot sign in until you reactivate the account. Their audit history stays." onConfirm={() => doToggle.mutateAsync(toggle!)} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title={`Delete ${del?.name}?`} confirmLabel="Delete" requirePhrase={del?.name} description="The account and its access code are removed and any session ends at once. Their name stays on past audit log entries." onConfirm={() => doDelete.mutateAsync(del!)} />
    </>
  );
}

function StaffForm({ initial, onClose, onCreated }: { initial: StaffRow | null; onClose: () => void; onCreated: (w: StaffWithCode) => void }) {
  const [name, setName] = useState(initial?.name ?? "");
  const [role, setRole] = useState<StaffRole>(initial?.role ?? "VIEWER");
  const [note, setNote] = useState(initial?.note ?? "");
  const [touched, setTouched] = useState(false);
  const nameErr = name.trim().length < 2 ? "Enter a name (at least 2 characters)" : name.trim().length > 60 ? "At most 60 characters" : undefined;
  const save = useAdminMutation(
    () => (initial ? staffApi.update(initial.id, { name: name.trim(), role, note: note.trim() }) : staffApi.create({ name: name.trim(), role, note: note.trim() || undefined })),
    { invalidate: ["staff", "audit"], successMessage: initial ? "Saved" : undefined, onSuccess: (r) => (initial ? onClose() : onCreated(r as StaffWithCode)) },
  );
  const go = async () => {
    setTouched(true);
    if (nameErr) return;
    try { await save.mutateAsync(); } catch { /* toasted */ }
  };
  return (
    <Modal open onClose={save.loading ? () => {} : onClose} title={initial ? `Edit ${initial.name}` : "Add staff"} description={initial ? "Changing the role applies on their next click." : "You will see their access code once, right after saving."}
      footer={<><Button variant="secondary" onClick={onClose} disabled={save.loading}>Cancel</Button><Button loading={save.loading} onClick={go}>{initial ? "Save" : "Create and show code"}</Button></>}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void go(); }} className="flex flex-col gap-4">
        <FormField label="Name" required error={touched ? nameErr : undefined}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="e.g. Priya (support)" data-autofocus />}</FormField>
        <FormField label="Role" hint={ROLE_INFO[role].summary}>{({ id }) => <Select id={id} value={role} onChange={(e) => setRole(e.target.value as StaffRole)} options={ROLES} />}</FormField>
        <FormField label="Note" hint="Optional. Who this is, or why they have access.">{({ id }) => <Textarea id={id} rows={2} value={note} maxLength={300} onChange={(e) => setNote(e.target.value)} />}</FormField>
      </form>
    </Modal>
  );
}

function CodeModal({ who, kind, onClose }: { who: StaffWithCode; kind: "created" | "rotated"; onClose: () => void }) {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const copy = () => void navigator.clipboard?.writeText(who.accessCode).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
  return (
    <Modal open onClose={() => {}} dismissible={false} title={kind === "created" ? `Access code for ${who.name}` : `New access code for ${who.name}`}
      footer={<Button disabled={!saved} onClick={onClose}>Done</Button>}>
      <div className="flex items-start gap-2.5 rounded-xl bg-[#FFF4D9] px-3.5 py-3 text-[13px] leading-relaxed text-[#6B4700]" role="alert">
        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" />
        <span>This code is shown <b>only once</b>. It is stored as a hash, so nobody (including you) can look it up later. If it is lost, rotate it to get a new one.</span>
      </div>
      <div className="mt-4 flex items-center gap-2">
        <code data-testid="staff-access-code" className="min-w-0 flex-1 select-all break-all rounded-xl border border-[#DDE5E1] bg-[#F6F8F7] px-3.5 py-3 font-mono text-[13.5px] font-semibold text-[#0F1F1A]">{who.accessCode}</code>
        <Button variant="secondary" onClick={copy} leftIcon={copied ? <Check className="h-4 w-4 text-[#12865F]" /> : <Copy className="h-4 w-4" />}>{copied ? "Copied" : "Copy"}</Button>
      </div>
      <p className="mt-3 text-[13px] text-[#5B6B65]">Role: <b>{ROLE_INFO[who.role].label}</b>. Send it over a private channel; they sign in at <code>/admin/login</code> with this code only.</p>
      <label className="mt-4 flex cursor-pointer items-center gap-2.5 text-[13.5px] font-medium text-[#0F1F1A]">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="h-4 w-4 accent-[#12865F]" />
        I have copied this code and handed it over
      </label>
    </Modal>
  );
}
