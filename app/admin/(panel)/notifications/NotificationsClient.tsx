"use client";

import { useState } from "react";
import { AlertTriangle, Bell, CheckCircle2, ChefHat, MapPin, Send, Users } from "lucide-react";
import { notificationsApi, type BroadcastAudience, type BroadcastResult } from "../../../../lib/admin/api/notifications";
import { formatNumber } from "../../../../lib/admin/format";
import { useAdminMutation, useAdminQuery, useDebouncedValue } from "../../../../lib/admin/useAdminQuery";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { Button, Card, ConfirmDialog, FormField, Input, PageHeader, Skeleton, Textarea, cn, ReadOnlyNotice } from "../../_ui";

const AUDIENCES: { id: BroadcastAudience; title: string; desc: string; icon: React.ReactNode }[] = [
  { id: "ALL_KITCHENS", title: "All kitchens", desc: "Every active kitchen partner", icon: <ChefHat /> },
  { id: "CITY", title: "A city", desc: "Kitchens (and customers) in one city", icon: <MapPin /> },
  { id: "ALL_USERS", title: "All customers", desc: "Cannot be delivered yet", icon: <Users /> },
];

export default function NotificationsClient() {
  const { can } = useAdminAuth();
  const [audience, setAudience] = useState<BroadcastAudience>("ALL_KITCHENS");
  const [city, setCity] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [touched, setTouched] = useState(false);
  /** The dry-run result, valid only for the exact inputs it was made with. */
  const [preview, setPreview] = useState<{ key: string; result: BroadcastResult } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [sent, setSent] = useState<BroadcastResult | null>(null);

  const cityTrim = useDebouncedValue(city.trim(), 400);
  const needCity = audience === "CITY";
  const q = useAdminQuery(`notif-aud:${audience}:${needCity ? cityTrim : ""}`, (s) => notificationsApi.audience(audience, needCity ? cityTrim : undefined, s), { enabled: !needCity || cityTrim.length >= 2, staleTime: 5_000 });

  const key = JSON.stringify([audience, needCity ? city.trim() : "", title.trim(), body.trim()]);
  const errs = {
    city: needCity && city.trim().length < 2 ? "Enter the city name" : null,
    title: title.trim().length < 2 ? "Add a title (2-80 characters)" : null,
    body: body.trim().length < 2 ? "Write a message (2-500 characters)" : null,
  };
  const invalid = Object.values(errs).some(Boolean);
  const dto = { audience, city: needCity ? city.trim() : undefined, title: title.trim(), body: body.trim() };

  const dry = useAdminMutation(() => notificationsApi.broadcast(dto, false), {
    onSuccess: (result) => setPreview({ key, result }),
  });
  const send = useAdminMutation(() => notificationsApi.broadcast(dto, true), {
    successMessage: (r) => `Sent to ${r.deliveredToKitchens ?? 0} kitchens`,
    invalidate: ["audit"],
    onSuccess: (r) => {
      setSent(r);
      setPreview(null);
      setTitle("");
      setBody("");
      setTouched(false);
    },
  });

  const valid = preview?.key === key ? preview.result : null;
  const kitchens = valid?.kitchens.count ?? q.data?.kitchens.count ?? 0;
  const customers = valid?.customers.count ?? q.data?.customers.count ?? 0;
  const canSend = !!valid && valid.kitchens.count > 0;

  if (!can("content:write")) {
    return (
      <>
        <PageHeader title="Notifications" description="Quick in-app message to kitchen partners. Always preview first, then confirm." />
        <ReadOnlyNotice>Sending a notification to kitchen partners needs permission to edit content.</ReadOnlyNotice>
      </>
    );
  }
  return (
    <>
      <PageHeader title="Notifications" description="Quick in-app message to kitchen partners. Always preview first, then confirm." />
      <div className="mb-5 flex gap-3 rounded-xl border border-[#F2D68A] bg-[#FFF8E5] p-4 text-[13.5px] text-[#6B4A00]">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
        <p>
          <b>This quick tool only reaches kitchen partners.</b> To message customers (with push, segments and scheduling) use <a href="/admin/broadcasts" className="font-semibold underline">Broadcasts</a>.
        </p>
      </div>

      {sent && (
        <div className="adm-pop mb-5 flex items-start gap-3 rounded-xl border border-[#BFE6D3] bg-[#E6F6EF] p-4 text-[13.5px] text-[#0C6446]">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <b>Delivered to {formatNumber(sent.deliveredToKitchens ?? 0)} kitchen{sent.deliveredToKitchens === 1 ? "" : "s"}.</b>
            {sent.customersNotReached ? <> {formatNumber(sent.customersNotReached)} customer{sent.customersNotReached === 1 ? "" : "s"} in this audience were not notified.</> : null}
          </div>
          <button type="button" className="font-semibold underline" onClick={() => setSent(null)}>Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          <Card title="1. Choose the audience">
            <div role="radiogroup" aria-label="Audience" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {AUDIENCES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={audience === a.id}
                  onClick={() => setAudience(a.id)}
                  className={cn("flex items-start gap-3 rounded-xl border p-3 text-left transition-colors sm:flex-col", audience === a.id ? "border-[#12865F] bg-[#F3FBF7] ring-2 ring-[#12865F]/15" : "border-[#E6ECE9] hover:border-[#C5D1CC]")}
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#E6F6EF] text-[#12865F] [&>svg]:h-4 [&>svg]:w-4">{a.icon}</span>
                  <span>
                    <span className="block text-[14px] font-bold text-[#0F1F1A]">{a.title}</span>
                    <span className="block text-[12.5px] text-[#5B6B65]">{a.desc}</span>
                  </span>
                </button>
              ))}
            </div>
            {needCity && (
              <FormField label="City" className="mt-4" error={touched ? errs.city : null}>
                {({ id, invalid: bad }) => <Input id={id} invalid={bad} value={city} placeholder="e.g. Jaipur" maxLength={60} onChange={(e) => setCity(e.target.value)} />}
              </FormField>
            )}
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-[#F6F8F7] p-3">
                <div className="text-[12.5px] font-semibold text-[#5B6B65]">Kitchens (deliverable)</div>
                <div className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#0F1F1A]">
                  {q.isLoading && (!needCity || cityTrim.length >= 2) ? <Skeleton className="h-6 w-12" /> : needCity && cityTrim.length < 2 && !valid ? "—" : formatNumber(kitchens)}
                </div>
                <div className="mt-1 text-[12px] text-[#8A9791]">In-app feed of the partner app</div>
              </div>
              <div className="rounded-xl bg-[#F6F8F7] p-3">
                <div className="text-[12.5px] font-semibold text-[#5B6B65]">Customers (not reachable)</div>
                <div className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#8A9791]">
                  {q.isLoading && (!needCity || cityTrim.length >= 2) ? <Skeleton className="h-6 w-12" /> : needCity && cityTrim.length < 2 && !valid ? "—" : formatNumber(customers)}
                </div>
                <div className="mt-1 text-[12px] text-[#8A9791]">No delivery channel yet</div>
              </div>
            </div>
            {q.error && <p className="mt-3 text-[13px] text-[#C43030]">{q.error.message}</p>}
          </Card>

          <Card title="2. Write the message">
            <div className="space-y-4">
              <FormField label="Title" hint={`${title.length}/80`} error={touched ? errs.title : null}>
                {({ id, invalid: bad }) => <Input id={id} invalid={bad} value={title} maxLength={80} onChange={(e) => setTitle(e.target.value)} />}
              </FormField>
              <FormField label="Message" hint={`${body.length}/500`} error={touched ? errs.body : null}>
                {({ id, invalid: bad }) => <Textarea id={id} invalid={bad} rows={5} value={body} maxLength={500} onChange={(e) => setBody(e.target.value)} />}
              </FormField>
            </div>
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-2">
          <Card title="3. Preview and send">
            <div className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] p-3.5">
              <div className="mb-1.5 flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]"><Bell className="h-3.5 w-3.5" />Partner app notification</div>
              <div className="text-[14px] font-bold text-[#0F1F1A]">{title.trim() || "Your title appears here"}</div>
              <div className="mt-1 whitespace-pre-wrap break-words text-[13px] text-[#3D4D47]">{body.trim() || "Your message appears here."}</div>
            </div>

            {valid ? (
              <div className="adm-fade mt-4 rounded-xl border border-[#BFE6D3] bg-[#F3FBF7] p-3.5 text-[13px] text-[#0C6446]">
                <b>Dry run complete.</b> Nothing has been sent. This would reach <b>{formatNumber(valid.kitchens.count)}</b> kitchen{valid.kitchens.count === 1 ? "" : "s"}
                {valid.customers.count > 0 && <>, and would <b>not</b> reach {formatNumber(valid.customers.count)} customer{valid.customers.count === 1 ? "" : "s"}</>}.
                {valid.kitchens.count === 0 && <span className="mt-1 block font-semibold text-[#B42323]">No active kitchen matches this audience, so there is nobody to send to.</span>}
              </div>
            ) : (
              preview && <p className="mt-4 text-[12.5px] text-[#8A9791]">You changed the message or audience. Run the preview again.</p>
            )}

            <div className="mt-4 flex flex-col gap-2">
              <Button
                fullWidth
                loading={dry.loading}
                onClick={() => {
                  setTouched(true);
                  if (!invalid) dry.mutate();
                }}
              >
                Preview (dry run)
              </Button>
              <Button fullWidth variant="primary" leftIcon={<Send className="h-4 w-4" />} disabled={!canSend} onClick={() => setConfirm(true)}>
                {canSend ? `Send to ${formatNumber(valid!.kitchens.count)} kitchens` : "Send"}
              </Button>
            </div>
            {!valid && <p className="mt-2 text-[12.5px] text-[#8A9791]">Sending unlocks after a successful preview of this exact message.</p>}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title="Send this notification?"
        description={valid && <>It will be delivered immediately to <b>{formatNumber(valid.kitchens.count)}</b> kitchen partner{valid.kitchens.count === 1 ? "" : "s"} and cannot be recalled.{valid.customers.count > 0 && <> {formatNumber(valid.customers.count)} customers in this audience will not be notified.</>}</>}
        confirmLabel="Send now"
        onConfirm={() => send.mutateAsync()}
      />
    </>
  );
}
