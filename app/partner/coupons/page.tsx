"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, TicketPercent, Trash2 } from "lucide-react";
import { ApiError, kitchenCouponsApi } from "../../../lib/kitchenApi";
import type { KitchenCoupon, KitchenCouponInput, KitchenCouponLimits } from "../../../lib/types";
import { Badge, BottomSheet, Button, Card, ConfirmDialog, EmptyState, Field, PageHeader, Spinner, TextInput, Toggle } from "../components/ui";

const STATUS_TONE = { ACTIVE: "success", INACTIVE: "neutral", EXPIRED: "danger", SCHEDULED: "warning", EXHAUSTED: "warning" } as const;
const STATUS_LABEL = { ACTIVE: "Live", INACTIVE: "Paused", EXPIRED: "Expired", SCHEDULED: "Starts later", EXHAUSTED: "Used up" } as const;
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
const toInputDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const errText = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

export default function KitchenCouponsPage() {
  const [items, setItems] = useState<KitchenCoupon[]>([]);
  const [limits, setLimits] = useState<KitchenCouponLimits | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<KitchenCoupon | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<KitchenCoupon | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const r = await kitchenCouponsApi.list();
      setItems(r.items);
      setLimits(r.limits);
      setError(null);
    } catch (e) {
      setError(errText(e, "Could not load your coupons, please try again"));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);

  const toggle = async (c: KitchenCoupon) => {
    setBusyId(c.id);
    setError(null);
    try {
      await kitchenCouponsApi.setActive(c.id, !c.isActive);
      await load();
    } catch (e) {
      setError(errText(e, "Could not update this coupon"));
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await kitchenCouponsApi.remove(deleting.id);
      setDeleting(null);
      await load();
    } catch (e) {
      setError(errText(e, "Could not delete this coupon. If customers already used it, pause it instead."));
      setDeleting(null);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Coupons"
        subtitle="Offers customers can apply on your kitchen's dishes only"
        action={
          <Button onClick={() => { setEditing(null); setShowForm(true); }}>
            <Plus size={15} /> New coupon
          </Button>
        }
      />
      <p className="text-xs text-slate-500 mb-4 max-w-2xl">
        The discount comes out of your payout: you receive the dish price after the discount (less the usual commission on that amount). Tips are never reduced.
        {limits ? ` Percent offers go up to ${limits.maxPercent}% and flat offers up to ₹${limits.maxFlatRs}.` : ""}
      </p>
      {error && items.length > 0 ? <p className="text-xs font-semibold text-red-600 mb-4" role="alert">{error}</p> : null}

      {loading ? (
        <div className="flex items-center justify-center py-24"><Spinner className="w-8 h-8 text-[#12865F]" /></div>
      ) : items.length === 0 ? (
        <Card>
          {error ? (
            <EmptyState title="Couldn't load coupons" description={error} action={<Button onClick={() => void load()}>Retry</Button>} />
          ) : (
            <EmptyState
              icon={<TicketPercent />}
              title="No coupons yet"
              description="Create a code like WELCOME10 to bring first-time customers to your kitchen."
              action={<Button onClick={() => { setEditing(null); setShowForm(true); }}><Plus size={15} /> New coupon</Button>}
            />
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.map((c) => (
            <Card key={c.id} className="!p-4 flex flex-col gap-2.5" data-testid="kitchen-coupon-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold tracking-wide text-slate-900 truncate">{c.code}</p>
                  <p className="text-xs text-slate-500 truncate">{c.title}</p>
                </div>
                <Badge tone={STATUS_TONE[c.status]}>{STATUS_LABEL[c.status]}</Badge>
              </div>
              <p className="text-lg font-extrabold text-slate-900">
                {c.type === "PERCENT" ? `${c.value}% off` : `₹${c.value} off`}
                {c.type === "PERCENT" && c.maxDiscount ? <span className="text-xs font-semibold text-slate-400"> up to ₹{c.maxDiscount}</span> : null}
              </p>
              <p className="text-xs text-slate-500">
                {c.minOrderValue ? `Min order ₹${c.minOrderValue} · ` : ""}
                {fmtDate(c.validFrom)} to {fmtDate(c.validTill)}
              </p>
              <p className="text-xs text-slate-500">
                Used {c.usedCount}{c.usageLimit ? ` of ${c.usageLimit}` : ""} · {c.perUserLimit} per customer
              </p>
              <div className="flex items-center justify-between pt-3 mt-auto border-t border-slate-50">
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => { setEditing(c); setShowForm(true); }} aria-label={`Edit ${c.code}`} className="w-8 h-8 rounded-lg bg-slate-100 text-slate-400 hover:bg-[#12865F]/10 hover:text-[#12865F] flex items-center justify-center">
                    <Pencil size={13} />
                  </button>
                  {c.redemptions === 0 ? (
                    <button type="button" onClick={() => setDeleting(c)} aria-label={`Delete ${c.code}`} className="w-8 h-8 rounded-lg bg-slate-100 text-slate-400 hover:bg-red-50 hover:text-red-600 flex items-center justify-center">
                      <Trash2 size={13} />
                    </button>
                  ) : null}
                </div>
                <Toggle checked={c.isActive} onChange={() => void toggle(c)} onLabel="Live" offLabel="Paused" disabled={busyId === c.id} tone="light" className="text-slate-500" />
              </div>
            </Card>
          ))}
        </div>
      )}

      <CouponSheet isOpen={showForm} coupon={editing} limits={limits} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); void load(); }} />

      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Delete ${deleting?.code ?? "coupon"}?`}
        description="It has never been used, so nothing is lost. This cannot be undone."
        confirmLabel="Delete"
        destructive
        isLoading={Boolean(deleting) && busyId === deleting?.id}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </div>
  );
}

interface FormState {
  code: string; title: string; type: "PERCENT" | "FLAT"; value: string; minOrderValue: string; maxDiscount: string;
  validFrom: string; validTill: string; usageLimit: string; perUserLimit: string;
}
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const plusDays = (n: number) => new Date(Date.now() + n * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
const blank = (): FormState => ({ code: "", title: "", type: "PERCENT", value: "10", minOrderValue: "0", maxDiscount: "100", validFrom: today(), validTill: plusDays(30), usageLimit: "", perUserLimit: "1" });

function CouponSheet({ isOpen, coupon, limits, onClose, onSaved }: { isOpen: boolean; coupon: KitchenCoupon | null; limits: KitchenCouponLimits | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<FormState>(blank());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setF(
      coupon
        ? { code: coupon.code, title: coupon.title, type: coupon.type, value: String(coupon.value), minOrderValue: String(coupon.minOrderValue), maxDiscount: coupon.maxDiscount ? String(coupon.maxDiscount) : "", validFrom: toInputDate(coupon.validFrom), validTill: toInputDate(coupon.validTill), usageLimit: coupon.usageLimit ? String(coupon.usageLimit) : "", perUserLimit: String(coupon.perUserLimit) }
        : blank(),
    );
  }, [isOpen, coupon]);

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) => setF((s) => ({ ...s, [k]: e.target.value }));
  const int = (v: string) => (v.trim() === "" ? null : Number(v));

  const validate = (): string | null => {
    if (!coupon && !/^[A-Z0-9]{4,16}$/.test(f.code)) return "Code must be 4 to 16 letters or digits.";
    if (f.title.trim().length < 3) return "Give the offer a short title (at least 3 characters).";
    const value = int(f.value);
    if (value == null || !Number.isInteger(value) || value < 1) return "Enter the discount as a whole number.";
    if (limits) {
      if (f.type === "PERCENT" && value > limits.maxPercent) return `A percent coupon can be at most ${limits.maxPercent}%.`;
      if (f.type === "FLAT" && value > limits.maxFlatRs) return `A flat coupon can be at most ₹${limits.maxFlatRs}.`;
    }
    const min = int(f.minOrderValue) ?? 0;
    if (!Number.isInteger(min) || min < 0 || (limits && min > limits.maxMinOrderRs)) return `Minimum order must be between ₹0 and ₹${limits?.maxMinOrderRs ?? 5000}.`;
    if (f.type === "FLAT" && min < value * 2) return `For a flat coupon, set a minimum order of at least ₹${value * 2} (twice the discount).`;
    if (f.type === "PERCENT") {
      const cap = int(f.maxDiscount);
      if (cap == null || !Number.isInteger(cap) || cap < 1 || (limits && cap > limits.maxFlatRs)) return `Set a maximum discount between ₹1 and ₹${limits?.maxFlatRs ?? 200}.`;
    }
    if (!f.validTill || f.validTill < f.validFrom) return "The end date must be after the start date.";
    const lim = int(f.usageLimit);
    if (lim != null && (!Number.isInteger(lim) || lim < 1)) return "Total uses must be a whole number, or leave it empty for no limit.";
    const per = int(f.perUserLimit);
    if (per == null || !Number.isInteger(per) || per < 1 || per > 10) return "Uses per customer must be between 1 and 10.";
    return null;
  };

  const submit = async () => {
    const v = validate();
    if (v) return setError(v);
    setSaving(true);
    setError(null);
    const body: KitchenCouponInput = {
      title: f.title.trim(),
      value: Number(f.value),
      minOrderValue: int(f.minOrderValue) ?? 0,
      maxDiscount: f.type === "PERCENT" ? int(f.maxDiscount) : coupon ? null : undefined,
      validFrom: new Date(`${f.validFrom}T00:00:00+05:30`).toISOString(),
      validTill: new Date(`${f.validTill}T23:59:59+05:30`).toISOString(),
      usageLimit: int(f.usageLimit),
      perUserLimit: int(f.perUserLimit) ?? 1,
    };
    try {
      if (coupon) await kitchenCouponsApi.update(coupon.id, body);
      else await kitchenCouponsApi.create({ ...body, code: f.code, type: f.type, usageLimit: body.usageLimit ?? undefined });
      onSaved();
    } catch (e) {
      setError(errText(e, "Could not save this coupon, please try again"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <BottomSheet isOpen={isOpen} onClose={onClose} title={coupon ? `Edit ${coupon.code}` : "New coupon"}>
      <div className="space-y-4">
        <Field label="Code"><TextInput value={f.code} onChange={(e) => setF((s) => ({ ...s, code: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") }))} disabled={Boolean(coupon)} maxLength={16} placeholder="WELCOME10" aria-label="Coupon code" /></Field>
        <Field label="Title"><TextInput value={f.title} onChange={set("title")} maxLength={60} placeholder="10% off your first order" aria-label="Coupon title" /></Field>
        <div className="flex gap-2" role="group" aria-label="Discount type">
          {(["PERCENT", "FLAT"] as const).map((t) => (
            <button key={t} type="button" disabled={Boolean(coupon)} onClick={() => setF((s) => ({ ...s, type: t }))} className={`px-4 py-2 rounded-full text-xs font-bold disabled:opacity-60 ${f.type === t ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}>
              {t === "PERCENT" ? "Percent off" : "Flat amount off"}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label={f.type === "PERCENT" ? "Percent" : "Amount (₹)"}><TextInput inputMode="numeric" value={f.value} onChange={set("value")} aria-label="Discount value" /></Field>
          {f.type === "PERCENT" ? <Field label="Max discount (₹)"><TextInput inputMode="numeric" value={f.maxDiscount} onChange={set("maxDiscount")} aria-label="Maximum discount" /></Field> : null}
          <Field label="Min order (₹)"><TextInput inputMode="numeric" value={f.minOrderValue} onChange={set("minOrderValue")} aria-label="Minimum order" /></Field>
          <Field label="Total uses (optional)"><TextInput inputMode="numeric" value={f.usageLimit} onChange={set("usageLimit")} placeholder="No limit" aria-label="Total uses" /></Field>
          <Field label="Uses per customer"><TextInput inputMode="numeric" value={f.perUserLimit} onChange={set("perUserLimit")} aria-label="Uses per customer" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Starts"><TextInput type="date" value={f.validFrom} onChange={set("validFrom")} aria-label="Start date" /></Field>
          <Field label="Ends"><TextInput type="date" value={f.validTill} onChange={set("validTill")} aria-label="End date" /></Field>
        </div>
        {limits ? <p className="text-[11px] text-slate-400">Valid for up to {limits.maxValidityDays} days. You can have {limits.maxActive} live coupons at a time.</p> : null}
        {error ? <p className="text-xs font-semibold text-red-600" role="alert">{error}</p> : null}
        <Button className="w-full justify-center" onClick={() => void submit()} loading={saving}>{coupon ? "Save changes" : "Create coupon"}</Button>
      </div>
    </BottomSheet>
  );
}
