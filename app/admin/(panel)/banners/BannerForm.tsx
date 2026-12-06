"use client";

import { useMemo, useState } from "react";
import { Check } from "lucide-react";
import { adminGet } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { bannersApi, type Banner, type BannerCtaType, type BannerInput } from "../../../../lib/admin/api/growth";
import { Button, Drawer, FormField, Input, Select, Switch, Textarea, PermFieldset } from "../../_ui";
import { cn } from "../../_ui/cn";
import EntityPicker from "../../_content/EntityPicker";
import { fromIstLocal, toIstLocal } from "../../_content/shared";
import BannerPreview from "./BannerPreview";

export const PLACEMENTS = [
  { value: "HOME_TOP", label: "Home: top" },
  { value: "HOME_MID", label: "Home: middle" },
];
export const CTA_TYPES: Array<{ value: BannerCtaType; label: string }> = [
  { value: "ROUTE", label: "App screen" },
  { value: "MEAL", label: "A meal" },
  { value: "KITCHEN", label: "A kitchen" },
  { value: "CATEGORY", label: "A category" },
  { value: "URL", label: "Web link (https)" },
  { value: "BHOJ_FIT", label: "Bhoj Fit tab" },
  { value: "SUBSCRIPTIONS", label: "My subscriptions" },
];
/** Screens the app can open from a banner (see openBanner.ts in the app: parameter-less routes + tabs). */
const ROUTES = [
  { value: "Home", label: "Home tab" }, { value: "Fit", label: "Fit tab" }, { value: "FoodFeed", label: "Food feed tab" }, { value: "Profile", label: "Profile tab" },
  { value: "Cart", label: "Cart" }, { value: "Orders", label: "Orders" }, { value: "Wallet", label: "Wallet" }, { value: "Referral", label: "Refer & Earn" },
  { value: "Addresses", label: "Addresses" }, { value: "FavoritesHub", label: "Favourites" }, { value: "NotificationInbox", label: "Notifications" },
  { value: "PaymentMethods", label: "Payment methods" }, { value: "Preferences", label: "Preferences" }, { value: "Support", label: "Support" }, { value: "WhatsNew", label: "What's new" },
];
const SWATCHES: Array<[string, string, string]> = [
  ["Brand green", "#1F8A4C", "#0F5C32"], ["Forest", "#14532D", "#052E16"], ["Ocean", "#1E7BD8", "#0B3D6B"], ["Berry", "#7C54D6", "#3E1E8F"], ["Sunrise", "#F2A900", "#C2410C"], ["Slate", "#334155", "#0F172A"],
];
const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

interface FormState {
  title: string;
  subtitle: string;
  bg: "gradient" | "image";
  gradientFrom: string;
  gradientTo: string;
  imageUrl: string;
  ctaType: BannerCtaType | "";
  ctaLabel: string;
  ctaTarget: string;
  placement: string;
  city: string;
  startsAt: string;
  endsAt: string;
  isActive: boolean;
}
type Errors = Partial<Record<keyof FormState, string>>;

function initial(b: Banner | null, placement?: string): FormState {
  if (!b) return { title: "", subtitle: "", bg: "gradient", gradientFrom: "#1F8A4C", gradientTo: "#0F5C32", imageUrl: "", ctaType: "", ctaLabel: "", ctaTarget: "", placement: placement || "HOME_TOP", city: "", startsAt: "", endsAt: "", isActive: true };
  return {
    title: b.title, subtitle: b.subtitle ?? "", bg: b.imageUrl ? "image" : "gradient", gradientFrom: b.gradientFrom ?? "#1F8A4C", gradientTo: b.gradientTo ?? "#0F5C32", imageUrl: b.imageUrl ?? "",
    ctaType: b.ctaType ?? "", ctaLabel: b.ctaLabel ?? "", ctaTarget: b.ctaTarget ?? "", placement: b.placement, city: b.city ?? "", startsAt: toIstLocal(b.startsAt), endsAt: toIstLocal(b.endsAt), isActive: b.isActive,
  };
}

/** Mirrors AdminBannersService.normalise + DTO limits. (Meal/kitchen/category existence is checked by the API.) */
function validate(f: FormState): Errors {
  const e: Errors = {};
  if (!f.title.trim() || f.title.trim().length > 80) e.title = "1-80 characters";
  if (f.subtitle.trim().length > 140) e.subtitle = "At most 140 characters";
  if (f.bg === "gradient") {
    if (!HEX.test(f.gradientFrom)) e.gradientFrom = "Use a hex colour like #1F8A4C";
    if (!HEX.test(f.gradientTo)) e.gradientTo = "Use a hex colour like #0F5C32";
  } else if (!/^https?:\/\/\S+$/i.test(f.imageUrl.trim())) e.imageUrl = "Enter an http(s) image URL";
  if (f.imageUrl.length > 500) e.imageUrl = "At most 500 characters";
  if (f.city.trim().length > 60) e.city = "At most 60 characters";
  if (f.startsAt && f.endsAt && new Date(`${f.endsAt}:00+05:30`) <= new Date(`${f.startsAt}:00+05:30`)) e.endsAt = "Must be after the start";
  if (f.ctaType) {
    if (!f.ctaLabel.trim()) e.ctaLabel = "Required when the button opens something";
    if (f.ctaLabel.trim().length > 30) e.ctaLabel = "At most 30 characters";
    const t = f.ctaTarget.trim();
    if (f.ctaType === "ROUTE" && !/^[A-Za-z][A-Za-z0-9_/-]{1,59}$/.test(t)) e.ctaTarget = "Choose a screen";
    if (f.ctaType === "URL" && !/^https:\/\/\S+$/i.test(t)) e.ctaTarget = "Needs an https:// link";
    if ((f.ctaType === "MEAL" || f.ctaType === "KITCHEN") && !/^[0-9a-fA-F-]{36}$/.test(t)) e.ctaTarget = `Pick a ${f.ctaType.toLowerCase()}`;
    if (f.ctaType === "CATEGORY" && !t) e.ctaTarget = "Choose a category";
  }
  return e;
}

export default function BannerForm({ open, banner, defaultPlacement, onClose }: { open: boolean; banner: Banner | null; defaultPlacement?: string; onClose: () => void }) {
  return open ? <Body key={banner?.id ?? "new"} banner={banner} defaultPlacement={defaultPlacement} onClose={onClose} /> : null;
}

function Body({ banner, defaultPlacement, onClose }: { banner: Banner | null; defaultPlacement?: string; onClose: () => void }) {
  const [f, setF] = useState<FormState>(() => initial(banner, defaultPlacement));
  const [touched, setTouched] = useState(false);
  const [serverErr, setServerErr] = useState<string | null>(null);
  const errors = useMemo(() => validate(f), [f]);
  const cats = useAdminQuery<{ items: Array<{ slug: string; name: string }> }>(f.ctaType === "CATEGORY" ? "content/pick/categories" : null, (signal) => adminGet("/admin/catalog/categories", undefined, { signal }), { staleTime: 300_000 });
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setServerErr(null);
    setF((p) => ({ ...p, [k]: v }));
  };
  const show = (k: keyof FormState) => (touched ? errors[k] : undefined);

  const save = useAdminMutation(
    () => {
      const needsTarget = f.ctaType === "ROUTE" || f.ctaType === "MEAL" || f.ctaType === "KITCHEN" || f.ctaType === "CATEGORY" || f.ctaType === "URL";
      const body: BannerInput = {
        title: f.title.trim(), subtitle: f.subtitle.trim() || null,
        imageUrl: f.bg === "image" ? f.imageUrl.trim() : null,
        gradientFrom: f.bg === "gradient" ? f.gradientFrom : null, gradientTo: f.bg === "gradient" ? f.gradientTo : null,
        ctaType: f.ctaType || null, ctaLabel: f.ctaType ? f.ctaLabel.trim() : f.ctaLabel.trim() || null, ctaTarget: f.ctaType && needsTarget ? f.ctaTarget.trim() : null,
        placement: f.placement, city: f.city.trim() || null,
        startsAt: f.startsAt ? fromIstLocal(f.startsAt) : null, endsAt: f.endsAt ? fromIstLocal(f.endsAt) : null, isActive: f.isActive,
      };
      return banner ? bannersApi.update(banner.id, body) : bannersApi.create(body);
    },
    { successMessage: banner ? "Banner updated" : "Banner created", invalidate: ["content/banners"], errorMessage: false, onSuccess: onClose },
  );
  const submit = async () => {
    setTouched(true);
    if (Object.keys(errors).length) return;
    try {
      await save.mutateAsync();
    } catch (e) {
      setServerErr((e as Error).message);
    }
  };

  const previewBanner = { title: f.title.trim(), subtitle: f.subtitle.trim(), imageUrl: f.bg === "image" ? f.imageUrl.trim() : null, gradientFrom: f.bg === "gradient" ? f.gradientFrom : null, gradientTo: f.bg === "gradient" ? f.gradientTo : null, ctaLabel: f.ctaType ? f.ctaLabel.trim() : f.ctaLabel.trim() || null };
  const routeOptions = f.ctaType === "ROUTE" && f.ctaTarget && !ROUTES.some((r) => r.value === f.ctaTarget) ? [...ROUTES, { value: f.ctaTarget, label: f.ctaTarget }] : ROUTES;

  return (
    <Drawer
      open onClose={onClose} width="xl" title={banner ? "Edit banner" : "New banner"} description="The preview matches how the banner renders on the app's Home screen."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.loading}>Cancel</Button>
          <Button perm="content:write" variant="primary" onClick={submit} loading={save.loading} leftIcon={<Check className="h-4 w-4" />}>{banner ? "Save changes" : "Create banner"}</Button>
        </>
      }
    >
      <PermFieldset perm="content:write"><form className="flex flex-col gap-5" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        <div className="-mx-5 -mt-4 sm:sticky sm:-top-4 sm:z-10 border-b border-[#E6ECE9] bg-[#F6F8F7]/95 px-5 py-4 backdrop-blur">
          <div className="mb-2 text-[11.5px] font-bold uppercase tracking-wide text-[#8A9791]">Live preview</div>
          <div className="mx-auto max-w-[400px]"><BannerPreview banner={previewBanner} /></div>
        </div>
        {serverErr && <div role="alert" className="rounded-lg border border-[#F3C4C4] bg-[#FDECEC] px-3 py-2.5 text-[13px] text-[#B42323]">{serverErr}</div>}

        <FormField label="Title" required error={show("title")}>
          {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} value={f.title} maxLength={80} onChange={(e) => set("title", e.target.value)} placeholder="Never plan lunch again" data-autofocus />}
        </FormField>
        <FormField label="Subtitle" error={show("subtitle")} hint={`${f.subtitle.length}/140`}>
          {({ id, invalid }) => <Textarea id={id} invalid={invalid} rows={2} value={f.subtitle} maxLength={140} onChange={(e) => set("subtitle", e.target.value)} />}
        </FormField>

        <div>
          <div className="mb-1.5 text-[13px] font-semibold text-[#2B3A35]">Background</div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EEF3F1] p-1" role="radiogroup" aria-label="Background">
            {(["gradient", "image"] as const).map((m) => (
              <button key={m} type="button" role="radio" aria-checked={f.bg === m} onClick={() => set("bg", m)} className={cn("h-8 rounded-md text-[13px] font-semibold transition", f.bg === m ? "bg-white text-[#0C6446] shadow-sm" : "text-[#5B6B65] hover:text-[#0F1F1A]")}>
                {m === "gradient" ? "Gradient" : "Image"}
              </button>
            ))}
          </div>
          {f.bg === "gradient" ? (
            <div className="mt-3 flex flex-col gap-3">
              <div className="flex flex-wrap gap-2">
                {SWATCHES.map(([name, from, to]) => (
                  <button key={name} type="button" title={name} aria-label={name} onClick={() => setF((p) => ({ ...p, gradientFrom: from, gradientTo: to }))} className={cn("h-8 w-12 rounded-lg ring-offset-2 transition hover:scale-105", f.gradientFrom === from && f.gradientTo === to && "ring-2 ring-[#12865F]")} style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }} />
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3">
                {(["gradientFrom", "gradientTo"] as const).map((k) => (
                  <FormField key={k} label={k === "gradientFrom" ? "From" : "To"} error={show(k)}>
                    {({ id, invalid }) => (
                      <div className="flex items-center gap-2">
                        <input aria-label={`${k} picker`} type="color" value={HEX.test(f[k]) && f[k].length === 7 ? f[k] : "#1F8A4C"} onChange={(e) => set(k, e.target.value.toUpperCase())} className="h-9 w-10 shrink-0 cursor-pointer rounded-lg border border-[#DDE5E1] bg-white p-1" />
                        <Input id={id} invalid={invalid} value={f[k]} maxLength={7} onChange={(e) => set(k, e.target.value)} className="font-mono uppercase" />
                      </div>
                    )}
                  </FormField>
                ))}
              </div>
            </div>
          ) : (
            <FormField className="mt-3" label="Image URL" required error={show("imageUrl")} hint="Public https image. A dark scrim is added on the left so the white text stays readable.">
              {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} value={f.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} placeholder="https://…/banner.jpg" inputMode="url" />}
            </FormField>
          )}
        </div>

        <div className="rounded-xl border border-[#E6ECE9] p-4">
          <div className="mb-3 text-[13px] font-bold text-[#0F1F1A]">Button (when tapped)</div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormField label="Opens">
              {({ id }) => (
                <Select id={id} value={f.ctaType} onChange={(e) => setF((p) => ({ ...p, ctaType: e.target.value as BannerCtaType | "", ctaTarget: "" }))} placeholder="Nothing (display only)" options={CTA_TYPES} />
              )}
            </FormField>
            {f.ctaType && (
              <FormField label="Button label" required error={show("ctaLabel")} hint={`${f.ctaLabel.length}/30`}>
                {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} value={f.ctaLabel} maxLength={30} onChange={(e) => set("ctaLabel", e.target.value)} placeholder="Order now" />}
              </FormField>
            )}
            {f.ctaType === "ROUTE" && (
              <FormField label="Screen" required error={show("ctaTarget")} className="sm:col-span-2">
                {({ id, invalid }) => <Select id={id} invalid={invalid} value={f.ctaTarget} onChange={(e) => set("ctaTarget", e.target.value)} placeholder="Choose a screen" options={routeOptions} />}
              </FormField>
            )}
            {(f.ctaType === "MEAL" || f.ctaType === "KITCHEN") && (
              <FormField label={f.ctaType === "MEAL" ? "Meal" : "Kitchen"} required error={show("ctaTarget")} className="sm:col-span-2">
                <EntityPicker kind={f.ctaType === "MEAL" ? "meal" : "kitchen"} value={f.ctaTarget} onChange={(v) => set("ctaTarget", v)} invalid={!!show("ctaTarget")} />
              </FormField>
            )}
            {f.ctaType === "CATEGORY" && (
              <FormField label="Category" required error={show("ctaTarget")} className="sm:col-span-2">
                {({ id, invalid }) => <Select id={id} invalid={invalid} value={f.ctaTarget} onChange={(e) => set("ctaTarget", e.target.value)} placeholder={cats.isLoading ? "Loading…" : "Choose a category"} options={(cats.data?.items ?? []).map((c) => ({ value: c.slug, label: c.name }))} />}
              </FormField>
            )}
            {f.ctaType === "URL" && (
              <FormField label="Link" required error={show("ctaTarget")} className="sm:col-span-2" hint="Opens in the phone's browser. https only.">
                {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} value={f.ctaTarget} onChange={(e) => set("ctaTarget", e.target.value)} placeholder="https://freshbhoj.com/offers" inputMode="url" />}
              </FormField>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Placement">
            {({ id }) => <Select id={id} value={f.placement} onChange={(e) => set("placement", e.target.value)} options={PLACEMENTS} />}
          </FormField>
          <FormField label="City" error={show("city")} hint="Empty = shown in every city">
            {({ id, invalid }) => <Input id={id} invalid={invalid} value={f.city} maxLength={60} onChange={(e) => set("city", e.target.value)} placeholder="Jaipur" />}
          </FormField>
          <FormField label="Starts (IST)" hint="Empty = immediately">
            {({ id }) => <Input id={id} type="datetime-local" value={f.startsAt} onChange={(e) => set("startsAt", e.target.value)} />}
          </FormField>
          <FormField label="Ends (IST)" error={show("endsAt")} hint="Empty = runs until switched off">
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} type="datetime-local" value={f.endsAt} onChange={(e) => set("endsAt", e.target.value)} />}
          </FormField>
        </div>
        <Switch checked={f.isActive} onChange={(v) => set("isActive", v)} label="Active" description="Inactive banners are never shown, whatever their dates." />
      </form></PermFieldset>
    </Drawer>
  );
}
