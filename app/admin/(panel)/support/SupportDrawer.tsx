"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ExternalLink, RotateCcw, Send, UserCheck } from "lucide-react";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { ISSUE_LABEL, supportApi, type EscalationDetail } from "../../../../lib/admin/api/support";
import { formatDateTime, formatMoney } from "../../../../lib/admin/format";
import { Button, ConfirmDialog, DateTime, Drawer, ErrorState, FormField, Input, KeyValueGrid, Modal, Skeleton, StatusBadge, Textarea, Can } from "../../_ui";
import { cn } from "../../_ui/cn";
import { EntityLink, SectionTitle } from "../../_content/shared";

export function EscalationBadge({ e }: { e: { status: string; assignedTo: string | null } }) {
  if (e.status === "OPEN" && e.assignedTo) return <StatusBadge status="ASSIGNED" label="Assigned" />;
  return <StatusBadge status={e.status} label={e.status === "OPEN" ? "Open" : undefined} tone={e.status === "OPEN" ? "amber" : undefined} />;
}

function Conversation({ d }: { d: EscalationDetail }) {
  const box = useRef<HTMLDivElement>(null);
  const n = d.conversation.messages.length;
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [n, d.id]);
  if (!d.conversation.id) return <p className="rounded-xl border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#6B7A74]">No BhojAI conversation is attached to this request.</p>;
  if (n === 0) return <p className="rounded-xl border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#6B7A74]">The conversation has no readable messages.</p>;
  const partner = d.account?.kitchen?.name || d.account?.ownerName || "Partner";
  return (
    <div ref={box} className="adm-scroll flex max-h-[420px] flex-col gap-3 overflow-y-auto rounded-xl border border-[#E6ECE9] bg-[#F6F8F7] p-3 sm:p-4" role="log" aria-label="BhojAI conversation">
      {d.conversation.messages.map((m) => {
        const user = m.role === "USER";
        return (
          <div key={m.id} className={cn("flex flex-col gap-1", user ? "items-end" : "items-start")}>
            <span className="px-1 text-[11.5px] font-semibold text-[#8A9791]">{user ? partner : "BhojAI"}</span>
            <div className={cn("max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed", user ? "rounded-br-md bg-[#12865F] text-white" : "rounded-bl-md border border-[#E6ECE9] bg-white text-[#1F2E29]")}>{m.text}</div>
            <DateTime value={m.createdAt} className="px-1 text-[11px] text-[#8A9791]" />
          </div>
        );
      })}
    </div>
  );
}

export default function SupportDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useAdminQuery<EscalationDetail>(id ? `content/support/${id}` : null, (signal) => supportApi.detail(id!, signal), { staleTime: 15_000 });
  const [dlg, setDlg] = useState<null | "assign" | "resolve" | "reopen">(null);
  const d = q.data && q.data.id === id ? q.data : undefined;
  const afterOk = { invalidate: ["content/support"] };
  const assign = useAdminMutation((v: string) => supportApi.assign(id!, v), { ...afterOk, successMessage: "Assigned" });
  const resolve = useAdminMutation((note: string) => supportApi.resolve(id!, note), { ...afterOk, successMessage: "Resolved. The partner was notified." });
  const reply = useAdminMutation((t: string) => supportApi.reply(id!, t), { ...afterOk, successMessage: "Reply sent. The customer sees it on their order." });
  const reopen = useAdminMutation(() => supportApi.reopen(id!), { ...afterOk, successMessage: "Reopened" });

  return (
    <Drawer
      open={!!id} onClose={onClose} width="lg" title={d ? (d.order ? `Order #${d.order.orderNumber}` : d.account?.kitchen?.name ?? "Support request") : "Support request"} description={d ? (d.account ? `${d.account.ownerName || "Partner"} · ${d.account.phone}` : `${d.user?.fullName || "Customer"} · ${d.user?.phone ?? ""}${d.issueType ? ` · ${ISSUE_LABEL[d.issueType]}` : ""}`) : undefined}
      headerExtra={d && <EscalationBadge e={d} />}
      footer={d && (d.status === "RESOLVED" ? (
        <Button perm="support:write" variant="secondary" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => setDlg("reopen")}>Reopen</Button>
      ) : (
        <>
          <Button perm="support:write" variant="secondary" leftIcon={<UserCheck className="h-4 w-4" />} onClick={() => setDlg("assign")}>{d.assignedTo ? "Reassign" : "Assign"}</Button>
          <Button perm="support:write" variant="primary" leftIcon={<CheckCircle2 className="h-4 w-4" />} onClick={() => setDlg("resolve")}>Resolve</Button>
        </>
      ))}
    >
      {q.error && !d ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !d ? (
        <div className="flex flex-col gap-3"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>
      ) : (
        <>
          <div className="rounded-xl bg-[#FFF9E8] px-4 py-3 text-[13.5px] leading-relaxed text-[#5C4300]"><div className="mb-0.5 text-[11.5px] font-bold uppercase tracking-wide text-[#8A5A00]">{d.source === "ORDER_HELP" ? "What the customer reported" : "Why BhojAI escalated"}</div>{d.reason}</div>
          {d.order && <OrderContext d={d} />}
          <SectionTitle>Details</SectionTitle>
          <KeyValueGrid items={[
            { label: "Kitchen", value: d.account?.kitchen ? <EntityLink kind="kitchens" id={d.account.kitchen.id}>{d.account.kitchen.name}</EntityLink> : null },
            { label: "Phone", value: d.account?.phone ?? d.user?.phone },
            { label: "Raised", value: formatDateTime(d.createdAt) },
            { label: "Assigned to", value: d.assignedTo ? `${d.assignedTo}${d.assignedAt ? ` · ${formatDateTime(d.assignedAt)}` : ""}` : null },
            ...(d.status === "RESOLVED" ? [{ label: "Resolved", value: formatDateTime(d.resolvedAt) }, { label: "Resolution note", value: d.resolutionNote, wide: true }] : []),
          ]} />
          {d.source === "ORDER_HELP" ? (
            <>
              <SectionTitle>Conversation with the customer</SectionTitle>
              <Thread d={d} />
              {d.status !== "OPEN" ? <p className="mt-2 text-[12.5px] text-[#6B7A74]">Resolved. Reopen the request to reply.</p> : <Can perm="support:write"><ReplyBox busy={reply.loading} onSend={(t) => reply.mutateAsync(t)} /></Can>}
            </>
          ) : (
            <>
              <SectionTitle>Conversation</SectionTitle>
              <Conversation d={d} />
            </>
          )}
          {d.conversation.messages.length >= 200 && <p className="mt-2 text-[12px] text-[#8A9791]">Showing the latest 200 messages.</p>}
        </>
      )}

      {dlg === "assign" && d && <AssignModal initial={d.assignedTo ?? ""} busy={assign.loading} onClose={() => setDlg(null)} onSubmit={(v) => assign.mutateAsync(v).then(() => setDlg(null))} />}
      {dlg === "resolve" && <ResolveModal busy={resolve.loading} onClose={() => setDlg(null)} onSubmit={(n) => resolve.mutateAsync(n).then(() => setDlg(null))} />}
      <ConfirmDialog open={dlg === "reopen"} onClose={() => setDlg(null)} title="Reopen this request?" confirmLabel="Reopen" description="It returns to the open queue. The partner is not notified." onConfirm={() => reopen.mutateAsync()} />
    </Drawer>
  );
}

function AssignModal({ initial, onClose, onSubmit, busy }: { initial: string; onClose: () => void; onSubmit: (v: string) => Promise<unknown>; busy: boolean }) {
  const [v, setV] = useState(initial);
  const [touched, setTouched] = useState(false);
  const err = v.trim().length < 2 ? "Enter a name (2-80 characters)" : v.trim().length > 80 ? "At most 80 characters" : undefined;
  const go = async () => {
    setTouched(true);
    if (err) return;
    try { await onSubmit(v.trim()); } catch { /* toasted */ }
  };
  return (
    <Modal open onClose={busy ? () => {} : onClose} size="sm" title="Assign request" footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" loading={busy} onClick={go}>Assign</Button></>}>
      <form noValidate onSubmit={(e) => { e.preventDefault(); void go(); }}>
        <FormField label="Who is handling it?" required error={touched ? err : undefined} hint="A name or initials, shown in the list.">{({ id, invalid }) => <Input id={id} invalid={invalid} value={v} maxLength={80} onChange={(e) => setV(e.target.value)} placeholder="e.g. Owner" data-autofocus />}</FormField>
      </form>
    </Modal>
  );
}
function ResolveModal({ onClose, onSubmit, busy }: { onClose: () => void; onSubmit: (v: string) => Promise<unknown>; busy: boolean }) {
  const [v, setV] = useState("");
  const [touched, setTouched] = useState(false);
  const err = v.trim().length < 3 ? "Write at least 3 characters" : v.trim().length > 1000 ? "At most 1000 characters" : undefined;
  const go = async () => {
    setTouched(true);
    if (err) return;
    try { await onSubmit(v.trim()); } catch { /* toasted */ }
  };
  return (
    <Modal open onClose={busy ? () => {} : onClose} title="Resolve request" description="This note is sent to the partner as a notification." footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" loading={busy} onClick={go} leftIcon={<CheckCircle2 className="h-4 w-4" />}>Resolve</Button></>}>
      <FormField label="Resolution note" required error={touched ? err : undefined} hint={`${v.length}/1000`}>{({ id, invalid }) => <Textarea id={id} invalid={invalid} rows={5} value={v} maxLength={1000} onChange={(e) => setV(e.target.value)} placeholder="What was done, or what the partner should do next" data-autofocus />}</FormField>
    </Modal>
  );
}

function OrderContext({ d }: { d: EscalationDetail }) {
  const o = d.order!;
  return (
    <>
      <SectionTitle>Order</SectionTitle>
      <div className="rounded-xl border border-[#E6ECE9] bg-white p-3.5 text-[13px]" data-testid="support-order-context">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono font-bold">#{o.orderNumber}</span>
          <StatusBadge status={o.status} />
        </div>
        <ul className="mt-2 grid gap-0.5 text-[#3D4D47]">
          {o.items.map((i, n) => <li key={n}>{i.quantity} x {i.name}</li>)}
        </ul>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-[#6B7A74]">
          <span>Total {formatMoney(o.totalAmount)}{o.tipAmount ? ` (incl. ${formatMoney(o.tipAmount)} tip)` : ""}</span>
          <span>{o.paymentMethod} · {o.paymentStatus}</span>
          <span>Kitchen: {o.kitchen.name}{o.kitchen.contactPhone ? ` · ${o.kitchen.contactPhone}` : ""}</span>
        </div>
        {d.adminOrderPath && (
          <Link href={d.adminOrderPath} className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#0C6446] hover:underline">
            Open order to refund or cancel <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        )}
      </div>
    </>
  );
}

function Thread({ d }: { d: EscalationDetail }) {
  const box = useRef<HTMLDivElement>(null);
  const n = d.thread?.length ?? 0;
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [n, d.id]);
  if (!n) return <p className="rounded-xl border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#6B7A74]">No messages yet.</p>;
  return (
    <div ref={box} className="adm-scroll flex max-h-[360px] flex-col gap-3 overflow-y-auto rounded-xl border border-[#E6ECE9] bg-[#F6F8F7] p-3 sm:p-4" role="log" aria-label="Customer conversation">
      {d.thread!.map((m) => {
        const mine = m.sender === "SUPPORT";
        return (
          <div key={m.id} className={cn("flex flex-col gap-1", mine ? "items-end" : "items-start")}>
            <span className="px-1 text-[11.5px] font-semibold text-[#8A9791]">{mine ? "FreshBhoj support" : d.user?.fullName || "Customer"}</span>
            <div className={cn("max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed", mine ? "rounded-br-md bg-[#12865F] text-white" : "rounded-bl-md border border-[#E6ECE9] bg-white text-[#1F2E29]")}>{m.body}</div>
            <DateTime value={m.createdAt} className="px-1 text-[11px] text-[#8A9791]" />
          </div>
        );
      })}
    </div>
  );
}

function ReplyBox({ onSend, busy }: { onSend: (t: string) => Promise<unknown>; busy: boolean }) {
  const [v, setV] = useState("");
  const send = async () => {
    const t = v.trim();
    if (!t) return;
    try {
      await onSend(t);
      setV("");
    } catch { /* toasted */ }
  };
  return (
    <form className="mt-3 flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); void send(); }}>
      <Textarea rows={3} value={v} maxLength={1000} onChange={(e) => setV(e.target.value)} placeholder="Write a reply the customer will see on their order" aria-label="Reply to customer" />
      <div className="flex items-center justify-between">
        <span className="text-[12px] text-[#8A9791]">{v.length}/1000</span>
        <Button variant="primary" type="submit" loading={busy} disabled={!v.trim()} leftIcon={<Send className="h-4 w-4" />}>Send reply</Button>
      </div>
    </form>
  );
}
