"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, CalendarClock, ChefHat, Send, Smartphone, Users, UsersRound } from "lucide-react";
import {
  broadcastsApi, type AudienceInput, type Broadcast, type BroadcastAudience, type BroadcastInput, type BroadcastKind, type CustomerSegment, type KitchenAccountStatus, type KitchenSegment,
} from "../../../../lib/admin/api/broadcasts";
import { formatNumber } from "../../../../lib/admin/format";
import { useAdminMutation, useAdminQuery, useDebouncedValue } from "../../../../lib/admin/useAdminQuery";
import { Button, Card, ConfirmDialog, FormField, Input, Select, Skeleton, Textarea, cn } from "../../_ui";

const AUDIENCES: { id: BroadcastAudience; title: string; desc: string; icon: React.ReactNode }[] = [
  { id: "CUSTOMERS", title: "Customers", desc: "People using the customer app and website", icon: <Users /> },
  { id: "KITCHENS", title: "Kitchens", desc: "Kitchen partners in the partner app", icon: <ChefHat /> },
  { id: "BOTH", title: "Both", desc: "Customers and kitchen partners", icon: <UsersRound /> },
];
const CUSTOMER_SEGMENTS: { value: CustomerSegment; label: string }[] = [
  { value: "ALL", label: "All active customers" },
  { value: "CITY", label: "Customers in a city" },
  { value: "ORDERED_RECENT", label: "Ordered in the last N days" },
  { value: "NEVER_ORDERED", label: "Never ordered" },
  { value: "SUBSCRIBERS", label: "Meal plan subscribers" },
];
const KITCHEN_STATUSES: { value: KitchenAccountStatus; label: string }[] = [
  { value: "ACTIVE", label: "Live" },
  { value: "UNDER_REVIEW", label: "Under review" },
  { value: "ONBOARDING", label: "Still onboarding" },
  { value: "PENDING_VERIFICATION", label: "Phone not verified" },
  { value: "REJECTED", label: "Rejected" },
  { value: "SUSPENDED", label: "Suspended" },
];
const CUSTOMER_LINKS = [
  { value: "", label: "Just open the notification list" },
  { value: "/explore", label: "Explore kitchens" },
  { value: "/orders", label: "My orders" },
  { value: "/subscriptions", label: "Meal plans" },
  { value: "/wallet", label: "Wallet" },
  { value: "/referral", label: "Refer and earn" },
  { value: "/k/", label: "A specific kitchen (enter its link name)" },
];
const KITCHEN_LINKS = [
  { value: "", label: "Just open the notification list" },
  { value: "/partner/dashboard", label: "Dashboard" },
  { value: "/partner/orders", label: "Orders" },
  { value: "/partner/menu", label: "Menu" },
  { value: "/partner/reviews", label: "Reviews" },
  { value: "/partner/payouts", label: "Payouts" },
  { value: "/partner/subscriptions", label: "Meal plans" },
];

/** `datetime-local` value (browser local time) for "now + 1 hour". */
function defaultSchedule() {
  const d = new Date(Date.now() + 3_600_000);
  d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

export default function ComposeTab() {
  const [audience, setAudience] = useState<BroadcastAudience>("CUSTOMERS");
  const [cSeg, setCSeg] = useState<CustomerSegment>("ALL");
  const [cCity, setCCity] = useState("");
  const [cDays, setCDays] = useState("30");
  const [kSeg, setKSeg] = useState<KitchenSegment>("ALL");
  const [kStatus, setKStatus] = useState<KitchenAccountStatus>("ACTIVE");
  const [kCity, setKCity] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [linkPreset, setLinkPreset] = useState("");
  const [kitchenSlug, setKitchenSlug] = useState("");
  const [kind, setKind] = useState<BroadcastKind>("PROMOTION");
  const [when, setWhen] = useState<"now" | "later">("now");
  const [sendAt, setSendAt] = useState(defaultSchedule);
  const [touched, setTouched] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<Broadcast | null>(null);
  const [testPhone, setTestPhone] = useState("");
  const [testNote, setTestNote] = useState<string | null>(null);

  const wantsC = audience !== "KITCHENS";
  const wantsK = audience !== "CUSTOMERS";
  const days = Number(cDays);

  const audienceInput = useMemo<AudienceInput>(
    () => ({
      audience,
      ...(wantsC && { customerSegment: cSeg, ...(cSeg === "CITY" && { customerCity: cCity.trim() }), ...(cSeg === "ORDERED_RECENT" && { customerDays: days }) }),
      ...(wantsK && { kitchenSegment: kSeg, ...(kSeg === "STATUS" && { kitchenStatus: kStatus }), ...(kCity.trim() && { kitchenCity: kCity.trim() }) }),
    }),
    [audience, wantsC, wantsK, cSeg, cCity, days, kSeg, kStatus, kCity],
  );
  const audienceErr =
    wantsC && cSeg === "CITY" && cCity.trim().length < 2 ? "Enter the city name" : wantsC && cSeg === "ORDERED_RECENT" && !(Number.isInteger(days) && days >= 1 && days <= 365) ? "Enter 1 to 365 days" : null;
  const debounced = useDebouncedValue(JSON.stringify(audienceInput), 350);
  const q = useAdminQuery(`broadcast-aud:${debounced}`, (s) => broadcastsApi.audience(JSON.parse(debounced) as AudienceInput, s), { enabled: !audienceErr, staleTime: 5_000, keepPreviousData: false });
  const aud = audienceErr ? undefined : q.data;
  const stale = debounced !== JSON.stringify(audienceInput);

  const deepLink = linkPreset === "/k/" ? (kitchenSlug.trim() ? `/k/${kitchenSlug.trim().toLowerCase()}` : "") : linkPreset;
  const links = audience === "KITCHENS" ? KITCHEN_LINKS : CUSTOMER_LINKS;
  const linkBlocked = audience === "BOTH";
  const when_ = when === "later" ? new Date(sendAt) : null;
  // Clock for the 'at least a minute from now' check; ticking state keeps render pure (the server re-validates anyway).
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 15_000);
    return () => clearInterval(t);
  }, []);

  const errs = {
    title: title.trim().length < 2 ? "Add a title (2-65 characters)" : null,
    body: body.trim().length < 2 ? "Write a message (2-240 characters)" : null,
    link: linkPreset === "/k/" && !/^[a-z0-9-]{2,80}$/.test(kitchenSlug.trim().toLowerCase()) ? "Enter the kitchen's link name, e.g. maa-annapurna-rasoi" : null,
    when: when === "later" && (!when_ || Number.isNaN(when_.getTime()) || when_.getTime() < nowMs + 60_000) ? "Pick a time at least a minute from now" : null,
  };
  const invalid = Boolean(audienceErr || errs.title || errs.body || errs.link || errs.when);
  const total = aud?.total ?? 0;
  const needsTyped = (aud?.requiresConfirm ?? false) && total > 0;

  const dto = (): BroadcastInput => ({
    ...audienceInput,
    title: title.trim(),
    body: body.trim(),
    kind,
    ...(!linkBlocked && deepLink && { deepLink }),
    ...(when === "later" && when_ && { sendAt: when_.toISOString() }),
    ...(needsTyped && { confirmAudience: total }),
  });

  const send = useAdminMutation(() => broadcastsApi.create(dto()), {
    successMessage: (b) => (b.status === "SCHEDULED" ? "Broadcast scheduled" : `Sent to ${formatNumber(b.stats.inApp)} ${b.stats.inApp === 1 ? "person" : "people"}`),
    invalidate: ["broadcast", "audit"],
    onSuccess: (b) => {
      setDone(b);
      setTitle("");
      setBody("");
      setTouched(false);
    },
  });
  const test = useAdminMutation(() => broadcastsApi.test({ phone: testPhone.trim(), title: title.trim(), body: body.trim(), ...(!linkBlocked && deepLink && { deepLink }) }), {
    onSuccess: (r) => {
      const push = r.customer?.push ?? r.kitchen?.push;
      setTestNote(push && push.sent > 0 ? "Test sent. Check the phone and the notification list." : r.pushEnabled ? "Added to the notification list. No push was sent because that account has no registered device (or opted out)." : "Added to the notification list. Push is not configured on this server, so no phone notification was sent.");
    },
    onError: () => setTestNote(null),
  });
  const testErr = testPhone.trim() && !/^\+?\d{10,15}$/.test(testPhone.trim()) ? "Enter a 10-15 digit phone number" : null;
  const testReady = !errs.title && !errs.body && !errs.link && /^\+?\d{10,15}$/.test(testPhone.trim());

  return (
    <>
      {done && (
        <div role="status" data-testid="broadcast-done" className="adm-pop mb-5 flex items-start gap-3 rounded-xl border border-[#BFE6D3] bg-[#E6F6EF] p-4 text-[13.5px] text-[#0C6446]">
          <Send className="mt-0.5 h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1">
            {done.status === "SCHEDULED" ? (
              <b>Scheduled for {new Date(done.scheduledAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.</b>
            ) : (
              <b>
                {done.status === "SENT" ? "Sent." : `Status: ${done.status}.`} {formatNumber(done.stats.inApp)} in-app, {formatNumber(done.stats.pushSent)} push delivered, {formatNumber(done.stats.pushFailed)} failed, {formatNumber(done.stats.pushSkipped)} not pushed (no device or opted out).
              </b>
            )}
            {done.error && <span className="mt-1 block text-[#B42323]">{done.error}</span>}
          </div>
          <button type="button" className="font-semibold underline" onClick={() => setDone(null)}>Dismiss</button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
        <div className="space-y-4 xl:col-span-3">
          <Card title="1. Choose who gets it">
            <div role="radiogroup" aria-label="Audience" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {AUDIENCES.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={audience === a.id}
                  onClick={() => {
                    setAudience(a.id);
                    setLinkPreset(""); // customer and kitchen links are different sets
                  }}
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

            {wantsC && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="Which customers">
                  {({ id }) => (
                    <Select id={id} value={cSeg} onChange={(e) => setCSeg(e.target.value as CustomerSegment)}>
                      {CUSTOMER_SEGMENTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                    </Select>
                  )}
                </FormField>
                {cSeg === "CITY" && (
                  <FormField label="City" error={audienceErr && cSeg === "CITY" ? audienceErr : null}>
                    {({ id, invalid: bad }) => <Input id={id} invalid={bad} value={cCity} placeholder="e.g. Jaipur" maxLength={60} onChange={(e) => setCCity(e.target.value)} />}
                  </FormField>
                )}
                {cSeg === "ORDERED_RECENT" && (
                  <FormField label="Days" error={audienceErr && cSeg === "ORDERED_RECENT" ? audienceErr : null}>
                    {({ id, invalid: bad }) => <Input id={id} invalid={bad} type="number" min={1} max={365} value={cDays} onChange={(e) => setCDays(e.target.value)} />}
                  </FormField>
                )}
              </div>
            )}
            {wantsK && (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField label="Which kitchens">
                  {({ id }) => (
                    <Select id={id} value={kSeg} onChange={(e) => setKSeg(e.target.value as KitchenSegment)}>
                      <option value="ALL">All live kitchens</option>
                      <option value="STATUS">Kitchens by status</option>
                    </Select>
                  )}
                </FormField>
                {kSeg === "STATUS" && (
                  <FormField label="Status">
                    {({ id }) => (
                      <Select id={id} value={kStatus} onChange={(e) => setKStatus(e.target.value as KitchenAccountStatus)}>
                        {KITCHEN_STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                      </Select>
                    )}
                  </FormField>
                )}
                <FormField label="City (optional)">
                  {({ id }) => <Input id={id} value={kCity} placeholder="Any city" maxLength={60} onChange={(e) => setKCity(e.target.value)} />}
                </FormField>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3" aria-live="polite" data-testid="audience-preview">
              <Count label="Customers" show={wantsC} loading={!audienceErr && (q.isLoading || stale)} value={aud?.customers.count} devices={aud?.customers.devices} />
              <Count label="Kitchens" show={wantsK} loading={!audienceErr && (q.isLoading || stale)} value={aud?.kitchens.count} devices={aud?.kitchens.devices} />
            </div>
            {q.error && !audienceErr && <p role="alert" className="mt-3 text-[13px] text-[#C43030]">{q.error.message}</p>}
            {aud && !aud.pushEnabled && (
              <p className="mt-3 text-[12.5px] text-[#6B4A00]">Push is not configured on this server yet: messages will appear in the in-app notification list only.</p>
            )}
          </Card>

          <Card title="2. Write the message">
            <div className="space-y-4">
              <FormField label="Title" hint={`${title.length}/65`} error={touched ? errs.title : null}>
                {({ id, invalid: bad, describedBy }) => <Input id={id} aria-describedby={describedBy} invalid={bad} value={title} maxLength={65} onChange={(e) => setTitle(e.target.value)} />}
              </FormField>
              <FormField label="Message" hint={`${body.length}/240`} error={touched ? errs.body : null}>
                {({ id, invalid: bad, describedBy }) => <Textarea id={id} aria-describedby={describedBy} invalid={bad} rows={4} value={body} maxLength={240} onChange={(e) => setBody(e.target.value)} />}
              </FormField>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField label="When tapped, open" hint={linkBlocked ? "Links need a single audience: pick customers or kitchens." : undefined}>
                  {({ id }) => (
                    <Select id={id} value={linkBlocked ? "" : linkPreset} disabled={linkBlocked} onChange={(e) => setLinkPreset(e.target.value)}>
                      {links.map((l) => <option key={l.value} value={l.value}>{l.label}</option>)}
                    </Select>
                  )}
                </FormField>
                {linkPreset === "/k/" && !linkBlocked && (
                  <FormField label="Kitchen link name" error={touched ? errs.link : null}>
                    {({ id, invalid: bad }) => <Input id={id} invalid={bad} value={kitchenSlug} placeholder="maa-annapurna-rasoi" maxLength={80} onChange={(e) => setKitchenSlug(e.target.value)} />}
                  </FormField>
                )}
                <FormField label="Type" hint={kind === "PROMOTION" ? "Customers who turned off promotions get it in the list but no phone alert." : "Important notice: phone alert goes out regardless of promotion settings."}>
                  {({ id }) => (
                    <Select id={id} value={kind} onChange={(e) => setKind(e.target.value as BroadcastKind)}>
                      <option value="PROMOTION">Promotion or offer</option>
                      <option value="SERVICE">Service notice (important)</option>
                    </Select>
                  )}
                </FormField>
              </div>
            </div>
          </Card>

          <Card title="3. When to send">
            <div role="radiogroup" aria-label="When to send" className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {([["now", "Send now", "Goes out as soon as you confirm"], ["later", "Schedule for later", "Sent automatically at the time you pick"]] as const).map(([id, t, d]) => (
                <button key={id} type="button" role="radio" aria-checked={when === id} onClick={() => setWhen(id)} className={cn("rounded-xl border p-3 text-left transition-colors", when === id ? "border-[#12865F] bg-[#F3FBF7] ring-2 ring-[#12865F]/15" : "border-[#E6ECE9] hover:border-[#C5D1CC]")}>
                  <span className="block text-[14px] font-bold text-[#0F1F1A]">{t}</span>
                  <span className="block text-[12.5px] text-[#5B6B65]">{d}</span>
                </button>
              ))}
            </div>
            {when === "later" && (
              <FormField label="Send at (your local time)" className="mt-4 max-w-[280px]" error={touched ? errs.when : null}>
                {({ id, invalid: bad }) => <Input id={id} invalid={bad} type="datetime-local" value={sendAt} onChange={(e) => setSendAt(e.target.value)} />}
              </FormField>
            )}
          </Card>
        </div>

        <div className="space-y-4 xl:col-span-2">
          <Card title="4. Preview and send">
            <div className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] p-3.5">
              <div className="mb-1.5 flex items-center gap-2 text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]"><Bell className="h-3.5 w-3.5" />Notification</div>
              <div className="text-[14px] font-bold text-[#0F1F1A] break-words">{title.trim() || "Your title appears here"}</div>
              <div className="mt-1 whitespace-pre-wrap break-words text-[13px] text-[#3D4D47]">{body.trim() || "Your message appears here."}</div>
              {!linkBlocked && deepLink && <div className="mt-2 break-all text-[12px] font-semibold text-[#12865F]">Opens {deepLink}</div>}
            </div>

            <dl className="mt-4 space-y-1.5 text-[13px] text-[#3D4D47]">
              <div className="flex justify-between gap-3"><dt>Reaches</dt><dd className="font-bold tabular-nums text-[#0F1F1A]">{aud ? formatNumber(total) : "..."}</dd></div>
              <div className="flex justify-between gap-3"><dt>With push enabled</dt><dd className="font-bold tabular-nums text-[#0F1F1A]">{aud ? formatNumber(aud.customers.devices + aud.kitchens.devices) : "..."} devices</dd></div>
              <div className="flex justify-between gap-3"><dt>Delivery</dt><dd className="font-bold text-[#0F1F1A]">{when === "now" ? "Immediately" : when_ && !Number.isNaN(when_.getTime()) ? when_.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Pick a time"}</dd></div>
            </dl>
            {aud && total === 0 && <p role="alert" className="mt-3 text-[13px] font-semibold text-[#B42323]">No one matches this audience yet.</p>}

            <div className="mt-4 flex flex-col gap-2">
              <Button
                fullWidth
                variant="primary"
                leftIcon={when === "later" ? <CalendarClock className="h-4 w-4" /> : <Send className="h-4 w-4" />}
                disabled={!aud || total === 0 || stale}
                onClick={() => {
                  setTouched(true);
                  if (!invalid) setConfirm(true);
                }}
              >
                {when === "later" ? "Schedule broadcast" : "Send broadcast"}
              </Button>
            </div>
          </Card>

          <Card title="Send a test to yourself">
            <p className="mb-3 text-[12.5px] text-[#5B6B65]">Delivers this title and message, marked [Test], to one account. It does not count toward the daily limit.</p>
            <FormField label="Phone number of your test account" error={testErr}>
              {({ id, invalid: bad }) => <Input id={id} invalid={bad} inputMode="tel" value={testPhone} placeholder="+91 98765 43210" maxLength={16} onChange={(e) => { setTestPhone(e.target.value); setTestNote(null); }} />}
            </FormField>
            <Button className="mt-3" fullWidth leftIcon={<Smartphone className="h-4 w-4" />} loading={test.loading} disabled={!testReady} onClick={() => test.mutate()}>Send test</Button>
            {!testReady && <p className="mt-2 text-[12.5px] text-[#8A9791]">Write the title and message first, then enter the phone number.</p>}
            {testNote && <p role="status" data-testid="test-note" className="mt-3 text-[12.5px] text-[#0C6446]">{testNote}</p>}
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={when === "later" ? "Schedule this broadcast?" : "Send this broadcast?"}
        description={
          <>
            {when === "later" ? <>It will go out at <b>{when_?.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</b> to </> : <>It will be delivered immediately to </>}
            <b>{formatNumber(total)}</b> {total === 1 ? "person" : "people"} and cannot be recalled once sent.
            {needsTyped && <> Because this is a large audience, type <b>{total}</b> below to confirm.</>}
          </>
        }
        requirePhrase={needsTyped ? String(total) : undefined}
        confirmLabel={when === "later" ? "Schedule" : "Send now"}
        onConfirm={() => send.mutateAsync()}
      />
    </>
  );
}

function Count({ label, show, loading, value, devices }: { label: string; show: boolean; loading: boolean; value?: number; devices?: number }) {
  return (
    <div className={cn("rounded-xl bg-[#F6F8F7] p-3", !show && "opacity-50")}>
      <div className="text-[12.5px] font-semibold text-[#5B6B65]">{label}</div>
      <div className="mt-1 text-[24px] font-bold leading-none tabular-nums text-[#0F1F1A]">{!show ? "—" : loading || value === undefined ? <Skeleton className="h-6 w-12" /> : formatNumber(value)}</div>
      <div className="mt-1 text-[12px] text-[#8A9791]">{!show ? "Not selected" : value === undefined || loading ? "Counting..." : `${formatNumber(devices ?? 0)} with push enabled`}</div>
    </div>
  );
}
