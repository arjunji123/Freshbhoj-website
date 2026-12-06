"use client";

import { useState } from "react";
import { BadgeCheck, ExternalLink, FileText, Gavel, Send, XCircle } from "lucide-react";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { fssaiApi, type FssaiDetail, type FssaiDocument, type FssaiStatusInput, type FssaiTarget } from "../../../../lib/admin/api/support";
import { formatDate, formatDateTime, formatMoney } from "../../../../lib/admin/format";
import { Button, Card, ConfirmDialog, Drawer, ErrorState, FormField, Input, KeyValueGrid, Modal, Skeleton, StatusBadge, Timeline, type TimelineItem } from "../../_ui";
import { EntityLink, SectionTitle } from "../../_content/shared";
import OptimizedImage from "../../../Components/OptimizedImage";

/** Same table as the API (FSSAI_FROM): which targets are reachable from a status. */
const FROM: Record<FssaiTarget, string[]> = {
  APPLICATION_FILED: ["DOCUMENTS_SUBMITTED"],
  GOVT_REVIEW_IN_PROGRESS: ["APPLICATION_FILED"],
  APPROVED: ["DOCUMENTS_SUBMITTED", "APPLICATION_FILED", "GOVT_REVIEW_IN_PROGRESS"],
  REJECTED: ["PENDING_PAYMENT", "DOCUMENTS_SUBMITTED", "APPLICATION_FILED", "GOVT_REVIEW_IN_PROGRESS"],
};
export const FSSAI_STATUS_LABEL: Record<string, string> = {
  PENDING_PAYMENT: "Awaiting payment", DOCUMENTS_SUBMITTED: "Documents submitted", APPLICATION_FILED: "Application filed", GOVT_REVIEW_IN_PROGRESS: "Govt review", APPROVED: "Approved", REJECTED: "Rejected", CANCELLED: "Cancelled",
};
export function FssaiBadge({ status }: { status: string }) {
  const tone = status === "DOCUMENTS_SUBMITTED" ? "amber" : status === "APPLICATION_FILED" || status === "GOVT_REVIEW_IN_PROGRESS" ? "blue" : undefined;
  return <StatusBadge status={status} label={FSSAI_STATUS_LABEL[status]} tone={tone} />;
}
const DOC_LABEL = (t: string) => t.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const isImage = (url: string) => /\.(png|jpe?g|webp|gif|avif)$/i.test(url.split("?")[0]);
const isPdf = (url: string) => /\.pdf$/i.test(url.split("?")[0]);

function DocCard({ d }: { d: FssaiDocument }) {
  const [broken, setBroken] = useState(false);
  const url = d.fileUrl;
  return (
    <li className="flex gap-3 rounded-xl border border-[#E6ECE9] bg-white p-3">
      <div className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-lg bg-[#F1F5F3] text-[#8A9791]">
        {url && isImage(url) && !broken ? (
          <OptimizedImage src={url} alt={DOC_LABEL(d.type)} className="h-full w-full object-cover" onError={() => setBroken(true)} />
        ) : <FileText className="h-6 w-6" />}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2"><span className="truncate text-[13.5px] font-semibold text-[#0F1F1A]">{DOC_LABEL(d.type)}</span><StatusBadge status={d.status} /></div>
        {d.remarks && <p className="mt-0.5 text-[12.5px] text-[#5B6B65]">{d.remarks}</p>}
        <div className="mt-1.5 flex items-center gap-3 text-[12.5px]">
          {url ? <a href={url} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-semibold text-[#12865F] hover:underline"><ExternalLink className="h-3.5 w-3.5" />{isPdf(url) ? "Open PDF" : "Open file"}</a> : <span className="text-[#B42323]">File unavailable</span>}
          <span className="text-[#8A9791]">{formatDate(d.createdAt)}</span>
        </div>
      </div>
    </li>
  );
}

type Action = null | FssaiTarget;

export default function FssaiDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useAdminQuery<FssaiDetail>(id ? `content/fssai/${id}` : null, (signal) => fssaiApi.detail(id!, signal), { staleTime: 20_000 });
  const [action, setAction] = useState<Action>(null);
  const move = useAdminMutation((b: FssaiStatusInput) => fssaiApi.setStatus(id!, b), {
    successMessage: (_r, b) => ({ APPLICATION_FILED: "Marked as filed. The partner was notified.", GOVT_REVIEW_IN_PROGRESS: "Moved to government review", APPROVED: "Approved. Licence saved on the kitchen profile.", REJECTED: "Rejected. The partner sees your reason." })[b.status],
    invalidate: ["content/fssai"],
  });
  const d = q.data && q.data.id === id ? q.data : undefined;
  const reachable = (t: FssaiTarget) => !!d && FROM[t].includes(d.status);

  const timeline: TimelineItem[] = d ? ([
    { title: "Request created", time: d.createdAt, tone: "gray" as const },
    d.paymentStatus === "PAID" ? { title: "Fee paid", description: formatMoney(d.totalFee), tone: "green" as const } : null,
    d.submittedAt ? { title: "Documents submitted", time: d.submittedAt, tone: "amber" as const } : null,
    d.filedAt ? { title: "Application filed", time: d.filedAt, tone: "blue" as const } : null,
    d.approvedAt ? { title: "Approved", time: d.approvedAt, tone: "green" as const } : null,
    d.status === "REJECTED" ? { title: "Rejected", description: d.rejectionReason ?? undefined, time: d.updatedAt, tone: "red" as const } : null,
  ] as Array<TimelineItem | null>).filter((x): x is TimelineItem => !!x) : [];

  return (
    <Drawer
      open={!!id} onClose={onClose} width="lg" title={d?.account.kitchen?.name ?? "FSSAI request"} description={d ? `${d.account.ownerName || "Owner"} · ${d.account.phone}` : undefined}
      headerExtra={d && <FssaiBadge status={d.status} />}
      footer={d && (reachable("REJECTED") || reachable("APPROVED") || reachable("APPLICATION_FILED") || reachable("GOVT_REVIEW_IN_PROGRESS")) && (
        <>
          {reachable("REJECTED") && <Button perm="support:write" variant="dangerSoft" leftIcon={<XCircle className="h-4 w-4" />} className="mr-auto" onClick={() => setAction("REJECTED")}>Reject</Button>}
          {reachable("APPLICATION_FILED") && <Button perm="support:write" variant="secondary" leftIcon={<Send className="h-4 w-4" />} onClick={() => setAction("APPLICATION_FILED")}>Mark as filed</Button>}
          {reachable("GOVT_REVIEW_IN_PROGRESS") && <Button perm="support:write" variant="secondary" leftIcon={<Gavel className="h-4 w-4" />} onClick={() => setAction("GOVT_REVIEW_IN_PROGRESS")}>Govt review started</Button>}
          {reachable("APPROVED") && <Button perm="support:write" variant="primary" leftIcon={<BadgeCheck className="h-4 w-4" />} onClick={() => setAction("APPROVED")}>Approve</Button>}
        </>
      )}
    >
      {q.error && !d ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !d ? (
        <div className="flex flex-col gap-3"><Skeleton className="h-24" /><Skeleton className="h-40" /><Skeleton className="h-32" /></div>
      ) : (
        <>
          <KeyValueGrid items={[
            { label: "Kitchen", value: d.account.kitchen ? <EntityLink kind="kitchens" id={d.account.kitchen.id}>{d.account.kitchen.name}</EntityLink> : null },
            { label: "City", value: d.account.kitchen?.city },
            { label: "Owner", value: d.account.ownerName },
            { label: "Phone", value: d.account.phone },
            { label: "Email", value: d.account.email },
            { label: "Fee", value: <>{formatMoney(d.totalFee)} <StatusBadge status={d.paymentStatus} /></> },
          ]} />
          {(d.licenseNumber || d.status === "APPROVED") && (
            <>
              <SectionTitle>Licence</SectionTitle>
              <KeyValueGrid items={[
                { label: "Licence number", value: <span className="font-mono">{d.licenseNumber}</span> },
                { label: "Valid", value: d.validFrom && d.validTill ? `${formatDate(d.validFrom)} to ${formatDate(d.validTill)}` : null },
                { label: "Certificate", wide: true, value: d.certificateUrl && /^https?:\/\//i.test(d.certificateUrl) ? <a className="inline-flex items-center gap-1 font-semibold text-[#12865F] hover:underline" href={d.certificateUrl} target="_blank" rel="noreferrer noopener"><ExternalLink className="h-3.5 w-3.5" />Open certificate</a> : d.certificateUrl },
              ]} />
            </>
          )}
          {d.status === "REJECTED" && d.rejectionReason && <div className="mt-4 rounded-xl bg-[#FDECEC] px-4 py-3 text-[13px] text-[#B42323]"><b>Rejected:</b> {d.rejectionReason}</div>}
          <SectionTitle>Documents ({d.documents.length})</SectionTitle>
          {d.documents.length === 0 ? <p className="rounded-xl border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#6B7A74]">The partner has not uploaded any documents yet.</p> : <ul className="grid grid-cols-1 gap-2.5">{d.documents.map((x) => <DocCard key={x.id} d={x} />)}</ul>}
          <SectionTitle>Progress</SectionTitle>
          <Card><Timeline items={timeline} /></Card>
          <p className="mt-3 text-[12px] text-[#8A9791]">Last updated {formatDateTime(d.updatedAt)}. Document links expire after a short time; reopen this panel for fresh ones.</p>
        </>
      )}

      <ApproveModal open={action === "APPROVED"} onClose={() => setAction(null)} busy={move.loading} onSubmit={(b) => move.mutateAsync({ status: "APPROVED", ...b }).then(() => setAction(null))} />
      <ConfirmDialog open={action === "REJECTED"} onClose={() => setAction(null)} tone="danger" title="Reject this request?" confirmLabel="Reject request" reason="required" reasonLabel="Reason shown to the partner"
        description="The partner sees this reason and will have to start a new request. A rejected request cannot be reopened." onConfirm={(note) => move.mutateAsync({ status: "REJECTED", note })} />
      <ConfirmDialog open={action === "APPLICATION_FILED"} onClose={() => setAction(null)} title="Mark as filed?" confirmLabel="Mark as filed" description="Use this once the application has been submitted on the FSSAI portal. The partner is notified." onConfirm={() => move.mutateAsync({ status: "APPLICATION_FILED" })} />
      <ConfirmDialog open={action === "GOVT_REVIEW_IN_PROGRESS"} onClose={() => setAction(null)} title="Government review started?" confirmLabel="Confirm" reason reasonLabel="Message to the partner (optional)" description="Moves the request to Govt review and notifies the partner." onConfirm={(note) => move.mutateAsync({ status: "GOVT_REVIEW_IN_PROGRESS", note })} />
    </Drawer>
  );
}

function ApproveModal({ open, onClose, onSubmit, busy }: { open: boolean; onClose: () => void; onSubmit: (b: { licenseNumber: string; validFrom: string; validTill: string; certificateUrl?: string }) => Promise<unknown>; busy: boolean }) {
  return open ? <ApproveBody onClose={onClose} onSubmit={onSubmit} busy={busy} /> : null;
}
function ApproveBody({ onClose, onSubmit, busy }: { onClose: () => void; onSubmit: (b: { licenseNumber: string; validFrom: string; validTill: string; certificateUrl?: string }) => Promise<unknown>; busy: boolean }) {
  const [lic, setLic] = useState("");
  const [from, setFrom] = useState("");
  const [till, setTill] = useState("");
  const [cert, setCert] = useState("");
  const [touched, setTouched] = useState(false);
  const e = {
    lic: !lic.trim() ? "Required" : lic.trim().length > 40 ? "At most 40 characters" : undefined,
    from: !from ? "Required" : undefined,
    till: !till ? "Required" : from && till <= from ? "Must be after the start date" : undefined,
    cert: cert.trim() && (!/^https?:\/\/\S+$/i.test(cert.trim()) || cert.length > 500) ? "Enter an http(s) link (max 500 characters)" : undefined,
  };
  const submit = async () => {
    setTouched(true);
    if (e.lic || e.from || e.till || e.cert) return;
    try {
      await onSubmit({ licenseNumber: lic.trim(), validFrom: from, validTill: till, certificateUrl: cert.trim() || undefined });
    } catch { /* toasted */ }
  };
  return (
    <Modal open onClose={busy ? () => {} : onClose} title="Approve FSSAI request" description="The licence number is saved on the kitchen's public profile and the partner is notified."
      footer={<><Button variant="secondary" onClick={onClose} disabled={busy}>Cancel</Button><Button perm="support:write" variant="primary" loading={busy} onClick={submit} leftIcon={<BadgeCheck className="h-4 w-4" />}>Approve</Button></>}>
      <form className="flex flex-col gap-4" noValidate onSubmit={(ev) => { ev.preventDefault(); void submit(); }}>
        <FormField label="Licence number" required error={touched ? e.lic : undefined}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={lic} maxLength={40} onChange={(x) => setLic(x.target.value)} className="font-mono" placeholder="14-digit FSSAI number" data-autofocus />}</FormField>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Valid from" required error={touched ? e.from : undefined}>{({ id, invalid }) => <Input id={id} invalid={invalid} type="date" value={from} onChange={(x) => setFrom(x.target.value)} />}</FormField>
          <FormField label="Valid till" required error={touched ? e.till : undefined}>{({ id, invalid }) => <Input id={id} invalid={invalid} type="date" value={till} min={from || undefined} onChange={(x) => setTill(x.target.value)} />}</FormField>
        </div>
        <FormField label="Certificate link" error={touched ? e.cert : undefined} hint="Optional. Link to the issued certificate (PDF or image).">{({ id, invalid }) => <Input id={id} invalid={invalid} value={cert} onChange={(x) => setCert(x.target.value)} placeholder="https://…" inputMode="url" />}</FormField>
      </form>
    </Modal>
  );
}
