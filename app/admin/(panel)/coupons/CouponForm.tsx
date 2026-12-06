"use client";

import { useMemo, useState } from "react";
import { Check, Info } from "lucide-react";
import { formatMoney } from "../../../../lib/admin/format";
import { useAdminMutation } from "../../../../lib/admin/useAdminQuery";
import { couponsApi, type Coupon, type CouponInput, type CouponType } from "../../../../lib/admin/api/growth";
import { Button, Drawer, FormField, Input, Switch, Textarea, PermFieldset } from "../../_ui";
import { cn } from "../../_ui/cn";
import { fromIstLocal, toIstLocal } from "../../_content/shared";

interface FormState {
  code: string;
  title: string;
  description: string;
  type: CouponType;
  value: string;
  minOrderValue: string;
  maxDiscount: string;
  validFrom: string;
  validTill: string;
  usageLimit: string;
  perUserLimit: string;
  isActive: boolean;
}
type Errors = Partial<Record<keyof FormState, string>>;

function initial(c: Coupon | null): FormState {
  if (!c) {
    const till = new Date(Date.now() + 30 * 86400000);
    return { code: "", title: "", description: "", type: "PERCENT", value: "", minOrderValue: "", maxDiscount: "", validFrom: "", validTill: toIstLocal(till.toISOString()), usageLimit: "", perUserLimit: "1", isActive: true };
  }
  return {
    code: c.code, title: c.title, description: c.description ?? "", type: c.type, value: String(c.value), minOrderValue: c.minOrderValue ? String(c.minOrderValue) : "",
    maxDiscount: c.maxDiscount ? String(c.maxDiscount) : "", validFrom: toIstLocal(c.validFrom), validTill: toIstLocal(c.validTill), usageLimit: c.usageLimit ? String(c.usageLimit) : "",
    perUserLimit: String(c.perUserLimit), isActive: c.isActive,
  };
}

const intOf = (s: string) => (s.trim() === "" ? null : /^-?\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);

/** Mirrors AdminCouponsService.validate + the DTO decorators. */
export function validateCoupon(f: FormState, editing: Coupon | null): Errors {
  const e: Errors = {};
  if (!editing && !/^[A-Z0-9_-]{3,20}$/.test(f.code.trim().toUpperCase())) e.code = "3-20 characters: A-Z, 0-9, _ or -";
  const t = f.title.trim();
  if (t.length < 3 || t.length > 80) e.title = "3-80 characters";
  if (f.description.trim().length > 300) e.description = "At most 300 characters";
  const value = intOf(f.value);
  if (value === null || Number.isNaN(value)) e.value = "Enter a whole number";
  else if (f.type === "PERCENT" && (value < 1 || value > 100)) e.value = "A percent coupon must be 1-100";
  else if (value < 1 || value > 100000) e.value = "Between 1 and 1,00,000";
  const min = intOf(f.minOrderValue);
  if (Number.isNaN(min)) e.minOrderValue = "Enter a whole number";
  else if (min !== null && (min < 0 || min > 100000)) e.minOrderValue = "Between 0 and 1,00,000";
  const cap = intOf(f.maxDiscount);
  if (f.type === "PERCENT") {
    if (Number.isNaN(cap)) e.maxDiscount = "Enter a whole number";
    else if (cap !== null && (cap < 1 || cap > 100000)) e.maxDiscount = "Between 1 and 1,00,000";
  }
  if (!e.value && !e.minOrderValue && f.type === "FLAT" && min && value !== null && value > min) e.value = "A flat discount cannot exceed the minimum order value";
  const from = f.validFrom ? new Date(`${f.validFrom}:00+05:30`).getTime() : editing ? new Date(editing.validFrom).getTime() : Date.now();
  const till = f.validTill ? new Date(`${f.validTill}:00+05:30`).getTime() : NaN;
  if (!f.validTill || Number.isNaN(till)) e.validTill = "Choose when the coupon expires";
  else if (!editing && till <= Date.now()) e.validTill = "Must be in the future";
  else if (till <= from) e.validTill = "Must be after the start";
  const lim = intOf(f.usageLimit);
  if (Number.isNaN(lim)) e.usageLimit = "Enter a whole number";
  else if (lim !== null && (lim < 1 || lim > 10_000_000)) e.usageLimit = "Between 1 and 1,00,00,000";
  else if (lim !== null && editing && lim < editing.usedCount) e.usageLimit = `Cannot be below the ${editing.usedCount} redemptions already used`;
  const per = intOf(f.perUserLimit);
  if (per === null || Number.isNaN(per) || per < 0 || per > 1000) e.perUserLimit = "0 (unlimited) to 1000";
  return e;
}

export function describeOffer(c: Pick<Coupon, "type" | "value" | "maxDiscount" | "minOrderValue">): string {
  const base = c.type === "PERCENT" ? `${c.value}% off${c.maxDiscount ? `, up to ${formatMoney(c.maxDiscount)}` : ""}` : `${formatMoney(c.value)} off`;
  return c.minOrderValue ? `${base} on orders above ${formatMoney(c.minOrderValue)}` : base;
}

export default function CouponForm({ open, coupon, onClose, onSaved }: { open: boolean; coupon: Coupon | null; onClose: () => void; onSaved: (c: Coupon) => void }) {
  // Remount per open so state never leaks between coupons.
  return open ? <Body key={coupon?.id ?? "new"} coupon={coupon} onClose={onClose} onSaved={onSaved} /> : null;
}

function Body({ coupon, onClose, onSaved }: { coupon: Coupon | null; onClose: () => void; onSaved: (c: Coupon) => void }) {
  const editing = coupon;
  const [f, setF] = useState<FormState>(() => initial(coupon));
  const [touched, setTouched] = useState(false);
  const [serverErr, setServerErr] = useState<string | null>(null);
  const errors = useMemo(() => validateCoupon(f, editing), [f, editing]);
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => {
    setServerErr(null);
    setF((p) => ({ ...p, [k]: v }));
  };
  const show = (k: keyof FormState) => (touched ? errors[k] : undefined);

  const save = useAdminMutation(
    async () => {
      const body: CouponInput = {
        title: f.title.trim(), description: f.description.trim() || (editing ? "" : undefined), type: f.type, value: Number(f.value),
        minOrderValue: f.minOrderValue.trim() ? Number(f.minOrderValue) : 0,
        maxDiscount: f.type === "PERCENT" && f.maxDiscount.trim() ? Number(f.maxDiscount) : null,
        usageLimit: f.usageLimit.trim() ? Number(f.usageLimit) : null,
        perUserLimit: Number(f.perUserLimit),
      };
      if (editing) {
        if (f.validFrom !== toIstLocal(editing.validFrom)) body.validFrom = fromIstLocal(f.validFrom);
        if (f.validTill !== toIstLocal(editing.validTill)) body.validTill = fromIstLocal(f.validTill);
        return couponsApi.update(editing.id, body);
      }
      if (f.validFrom) body.validFrom = fromIstLocal(f.validFrom);
      if (body.maxDiscount === null) delete body.maxDiscount;
      if (body.usageLimit === null) delete body.usageLimit;
      return couponsApi.create({ ...body, validTill: fromIstLocal(f.validTill)!, code: f.code.trim().toUpperCase(), isActive: f.isActive });
    },
    { successMessage: editing ? "Coupon updated" : "Coupon created", invalidate: ["content/coupons"], errorMessage: false, onSuccess: (c) => onSaved(c as Coupon) },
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

  const preview = (() => {
    const v = Number(f.value);
    if (!f.value || Number.isNaN(v)) return null;
    return describeOffer({ type: f.type, value: v, maxDiscount: f.maxDiscount ? Number(f.maxDiscount) : null, minOrderValue: f.minOrderValue ? Number(f.minOrderValue) : 0 });
  })();

  return (
    <Drawer
      open
      onClose={onClose}
      title={editing ? `Edit ${editing.code}` : "New coupon"}
      description={editing ? "The code cannot be changed after creation." : "Customers apply this code at checkout."}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={save.loading}>Cancel</Button>
          <Button perm="content:write" variant="primary" onClick={submit} loading={save.loading} leftIcon={<Check className="h-4 w-4" />}>{editing ? "Save changes" : "Create coupon"}</Button>
        </>
      }
    >
      <PermFieldset perm="content:write"><form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); void submit(); }} noValidate>
        {serverErr && <div role="alert" className="rounded-lg border border-[#F3C4C4] bg-[#FDECEC] px-3 py-2.5 text-[13px] text-[#B42323]">{serverErr}</div>}
        <FormField label="Code" required error={show("code")} hint={editing ? undefined : "Uppercase letters, digits, _ and -. Customers type this at checkout."}>
          {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} value={f.code} disabled={!!editing} maxLength={20} autoCapitalize="characters" onChange={(e) => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} placeholder="WELCOME50" className="font-mono tracking-wide" data-autofocus={!editing || undefined} />}
        </FormField>
        <FormField label="Title" required error={show("title")}>
          {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} value={f.title} maxLength={80} onChange={(e) => set("title", e.target.value)} placeholder="Flat ₹50 off your first order" />}
        </FormField>
        <FormField label="Description" error={show("description")}>
          {({ id, invalid }) => <Textarea id={id} invalid={invalid} value={f.description} maxLength={300} rows={2} onChange={(e) => set("description", e.target.value)} placeholder="Shown to customers under the code" />}
        </FormField>

        <div>
          <div className="mb-1.5 text-[13px] font-semibold text-[#2B3A35]">Discount type</div>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#EEF3F1] p-1" role="radiogroup" aria-label="Discount type">
            {(["PERCENT", "FLAT"] as const).map((t) => (
              <button key={t} type="button" role="radio" aria-checked={f.type === t} onClick={() => set("type", t)} className={cn("h-8 rounded-md text-[13px] font-semibold transition", f.type === t ? "bg-white text-[#0C6446] shadow-sm" : "text-[#5B6B65] hover:text-[#0F1F1A]")}>
                {t === "PERCENT" ? "Percent off" : "Flat amount off"}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label={f.type === "PERCENT" ? "Percent" : "Amount (₹)"} required error={show("value")}>
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} inputMode="numeric" value={f.value} onChange={(e) => set("value", e.target.value.replace(/[^\d]/g, ""))} placeholder={f.type === "PERCENT" ? "20" : "50"} />}
          </FormField>
          <FormField label="Minimum order (₹)" error={show("minOrderValue")} hint="0 or empty = no minimum">
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} inputMode="numeric" value={f.minOrderValue} onChange={(e) => set("minOrderValue", e.target.value.replace(/[^\d]/g, ""))} placeholder="199" />}
          </FormField>
          {f.type === "PERCENT" && (
            <FormField label="Maximum discount (₹)" error={show("maxDiscount")} hint="Optional cap for percent coupons">
              {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} inputMode="numeric" value={f.maxDiscount} onChange={(e) => set("maxDiscount", e.target.value.replace(/[^\d]/g, ""))} placeholder="100" />}
            </FormField>
          )}
        </div>
        {preview && (
          <div className="flex items-start gap-2 rounded-lg bg-[#F1FAF6] px-3 py-2.5 text-[13px] text-[#0C6446]">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Customers get <b>{preview}</b>.</span>
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="Starts (IST)" error={show("validFrom")} hint={editing ? undefined : "Empty = starts now"}>
            {({ id, invalid }) => <Input id={id} type="datetime-local" invalid={invalid} value={f.validFrom} onChange={(e) => set("validFrom", e.target.value)} />}
          </FormField>
          <FormField label="Expires (IST)" required error={show("validTill")}>
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} type="datetime-local" invalid={invalid} value={f.validTill} onChange={(e) => set("validTill", e.target.value)} />}
          </FormField>
          <FormField label="Total usage limit" error={show("usageLimit")} hint={editing && editing.usedCount ? `${editing.usedCount} used so far. Empty = unlimited` : "Empty = unlimited"}>
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} inputMode="numeric" value={f.usageLimit} onChange={(e) => set("usageLimit", e.target.value.replace(/[^\d]/g, ""))} placeholder="Unlimited" />}
          </FormField>
          <FormField label="Per-customer limit" required error={show("perUserLimit")} hint="0 = unlimited per customer">
            {({ id, describedBy, invalid }) => <Input id={id} aria-describedby={describedBy} invalid={invalid} inputMode="numeric" value={f.perUserLimit} onChange={(e) => set("perUserLimit", e.target.value.replace(/[^\d]/g, ""))} />}
          </FormField>
        </div>
        {!editing && <Switch checked={f.isActive} onChange={(v) => set("isActive", v)} label="Active immediately" description="Turn off to save it as a draft you can activate later." />}
      </form></PermFieldset>
    </Drawer>
  );
}
