"use client";

import { useState } from "react";
import { Save, Smartphone } from "lucide-react";
import { availabilityApi, type AppAvailability, type AppAvailabilityResponse, type PlatformVersions } from "../../../../lib/admin/api/platform";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { Button, Card, ErrorState, FormField, Input, Select, Skeleton, Switch, Textarea } from "../../_ui";

const VERSION_RE = /^\d{1,4}(\.\d{1,4}){0,3}$/;
const cmp = (a: string, b: string) => {
  const pa = a.split(".").map(Number);
  const pb = b.split(".").map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d < 0 ? -1 : 1;
  }
  return 0;
};
/** ISO -> value for <input type="datetime-local"> in the browser's own timezone. */
const toLocalInput = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

interface PForm { min: string; latest: string; mode: "SOFT" | "FORCE"; url: string }
interface Form { on: boolean; message: string; ends: string; android: PForm; ios: PForm }
const pForm = (p: PlatformVersions): PForm => ({ min: p.minVersion ?? "", latest: p.latestVersion ?? "", mode: p.updateMode, url: p.storeUrl ?? "" });
const toForm = (s: AppAvailability): Form => ({ on: s.maintenance.enabled, message: s.maintenance.message, ends: toLocalInput(s.maintenance.endsAt), android: pForm(s.android), ios: pForm(s.ios) });
const toPlatform = (f: PForm): PlatformVersions => ({ minVersion: f.min.trim() || null, latestVersion: f.latest.trim() || null, updateMode: f.mode, storeUrl: f.url.trim() || null });

function errorsOf(f: Form): Record<string, string> {
  const e: Record<string, string> = {};
  if (!f.message.trim()) e.message = "Add the message customers will see";
  if (f.ends && Number.isNaN(new Date(f.ends).getTime())) e.ends = "Enter a valid date and time";
  else if (f.on && f.ends && new Date(f.ends).getTime() <= Date.now()) e.ends = "The scheduled end must be in the future";
  for (const p of ["android", "ios"] as const) {
    const v = f[p];
    if (v.min && !VERSION_RE.test(v.min.trim())) e[`${p}.min`] = "Use a version like 1.2.0";
    if (v.latest && !VERSION_RE.test(v.latest.trim())) e[`${p}.latest`] = "Use a version like 1.4.0";
    if (!e[`${p}.min`] && !e[`${p}.latest`] && v.min && v.latest && cmp(v.min.trim(), v.latest.trim()) > 0) e[`${p}.min`] = "Cannot be higher than the latest version";
    if (v.url && !/^https:\/\/\S+$/.test(v.url.trim())) e[`${p}.url`] = "Must be an https:// link";
    else if ((v.min || v.latest) && !v.url.trim()) e[`${p}.url`] = "Add the store link so the app can open it";
  }
  return e;
}

export default function AvailabilityTab() {
  const q = useAdminQuery("app-availability", (s) => availabilityApi.get(s));
  if (q.isLoading)
    return (
      <div className="space-y-4">
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  if (!q.data) return <Card><ErrorState message={q.error?.message} onRetry={() => void q.refetch()} /></Card>;
  return <AvailabilityForm key={JSON.stringify(q.data.settings)} data={q.data} onSaved={(r) => q.mutate(r, { revalidate: false })} />;
}

function AvailabilityForm({ data, onSaved }: { data: AppAvailabilityResponse; onSaved: (r: AppAvailabilityResponse) => void }) {
  const q = { data };
  const [form, setForm] = useState<Form>(() => toForm(data.settings));
  const [shown, setShown] = useState(false); // show errors only after a save attempt or edit
  const save = useAdminMutation((s: AppAvailability) => availabilityApi.save(s), { successMessage: "App availability saved", invalidate: ["app-availability"] });

  const errs = errorsOf(form);
  const bad = Object.keys(errs).length > 0;
  const baseline = JSON.stringify(toForm(q.data.settings));
  const dirty = JSON.stringify(form) !== baseline;
  const set = (patch: Partial<Form>) => setForm({ ...form, ...patch });
  const setP = (p: "android" | "ios", patch: Partial<PForm>) => setForm({ ...form, [p]: { ...form[p], ...patch } });
  const onSave = async () => {
    setShown(true);
    if (bad) return;
    const next: AppAvailability = {
      maintenance: { enabled: form.on, message: form.message.trim(), endsAt: form.ends ? new Date(form.ends).toISOString() : null },
      android: toPlatform(form.android),
      ios: toPlatform(form.ios),
    };
    const res = await save.mutateAsync(next).catch(() => null);
    if (res) {
      onSaved(res);
      setForm(toForm(res.settings));
      setShown(false);
    }
  };
  const err = (k: string) => (shown ? errs[k] : undefined);

  return (
    <div className="space-y-4 pb-20">
      <Card title="Maintenance mode">
        <p className="-mt-1 mb-4 text-[13px] text-[#5B6B65]">
          While on, customers and kitchens see a friendly maintenance screen in the apps and on the website, and placing orders or changing data is paused. Browsing keeps working, and this admin panel is never blocked.
        </p>
        <div className="space-y-4">
          <Switch checked={form.on} onChange={(on) => set({ on })} label={form.on ? "Maintenance is ON" : "Maintenance is off"} description={q.data.maintenanceActive ? "Live right now for all users." : form.on ? "Saved settings are not live yet. Save to switch it on." : undefined} />
          <FormField label="Message shown to users" error={err("message")} hint={`${form.message.length}/300`}>
            {({ id, invalid }) => <Textarea id={id} rows={3} maxLength={300} value={form.message} invalid={invalid} onChange={(e) => set({ message: e.target.value })} />}
          </FormField>
          <FormField label="Scheduled end (optional)" error={err("ends")} hint="Maintenance switches itself off at this time (your local time). Leave empty to turn it off by hand.">
            {({ id, invalid }) => (
              <div className="flex flex-wrap gap-2">
                <Input id={id} type="datetime-local" className="max-w-[260px]" value={form.ends} invalid={invalid} onChange={(e) => set({ ends: e.target.value })} />
                {form.ends && <Button size="sm" variant="ghost" onClick={() => set({ ends: "" })}>Clear</Button>}
              </div>
            )}
          </FormField>
        </div>
      </Card>

      {(["android", "ios"] as const).map((p) => (
        <Card key={p} title={<span className="inline-flex items-center gap-2"><Smartphone className="h-4 w-4 text-[#12865F]" />{p === "android" ? "Android" : "iOS"} app versions</span>}>
          <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
            <FormField label="Minimum supported version" error={err(`${p}.min`)} hint="Older apps are blocked with an Update required screen. Leave empty for no minimum.">
              {({ id, invalid }) => <Input id={id} inputMode="decimal" placeholder="e.g. 1.2.0" value={form[p].min} invalid={invalid} onChange={(e) => setP(p, { min: e.target.value })} />}
            </FormField>
            <FormField label="Latest version" error={err(`${p}.latest`)} hint="Apps older than this are nudged to update.">
              {({ id, invalid }) => <Input id={id} inputMode="decimal" placeholder="e.g. 1.4.0" value={form[p].latest} invalid={invalid} onChange={(e) => setP(p, { latest: e.target.value })} />}
            </FormField>
            <FormField label="When an app is older than the latest" hint="Force update blocks the app. Soft prompt can be dismissed (shown once per version).">
              {({ id }) => (
                <Select id={id} value={form[p].mode} onChange={(e) => setP(p, { mode: e.target.value as "SOFT" | "FORCE" })} options={[{ value: "SOFT", label: "Soft prompt (can be dismissed)" }, { value: "FORCE", label: "Force update (blocking)" }]} />
              )}
            </FormField>
            <FormField label="Store link" error={err(`${p}.url`)} hint={p === "android" ? "Play Store URL" : "App Store URL"}>
              {({ id, invalid }) => <Input id={id} type="url" placeholder="https://" value={form[p].url} invalid={invalid} onChange={(e) => setP(p, { url: e.target.value })} />}
            </FormField>
          </div>
        </Card>
      ))}
      <p className="px-1 text-[12.5px] text-[#8A9791]">Apps check this on launch and when they come back to the foreground; the website checks it on every page load. Changes reach users within about a minute.</p>

      {(dirty || save.loading) && (
        <div className="adm-pop fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-[640px] items-center justify-between gap-3 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 shadow-[0_12px_40px_rgba(15,31,26,.18)] lg:left-[260px]" role="region" aria-label="Unsaved changes">
          <span className="min-w-0 text-[13.5px] font-semibold text-[#0F1F1A]">
            Unsaved changes{shown && bad && <span className="ml-1 font-medium text-[#C43030]">· fix errors to save</span>}
          </span>
          <span className="flex shrink-0 gap-2">
            <Button size="sm" onClick={() => { setForm(toForm(q.data.settings)); setShown(false); }} disabled={save.loading}>Discard</Button>
            <Button perm="platform:write" size="sm" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} onClick={() => void onSave()}>Save changes</Button>
          </span>
        </div>
      )}
    </div>
  );
}
