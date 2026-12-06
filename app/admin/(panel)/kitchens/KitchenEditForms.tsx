"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { useAdminMutation } from "../../../../lib/admin/useAdminQuery";
import { kitchensApi, type KitchenDetail, type KitchenType, type UpdateKitchenBody } from "../../../../lib/admin/api/kitchens";
import { KITCHEN_TYPE_LABEL } from "../../../../lib/admin/text";
import { Button, FormField, Input, Select, Textarea, Can } from "../../_ui";
import { Callout, Section } from "../../_ui/detail";

type KForm = {
  name: string; username: string; tagline: string; description: string; contactPhone: string; addressLine: string; locality: string; city: string; state: string; pincode: string;
  kitchenType: KitchenType; prepTimeMins: string; opensAt: string; closesAt: string; serviceRadiusKm: string; fssaiLicense: string; hygieneScore: string;
};

function initial(d: KitchenDetail): KForm {
  const k = d.kitchen;
  return {
    name: k.name ?? "", username: k.username ?? "", tagline: k.tagline ?? "", description: k.description ?? "", contactPhone: k.contactPhone ?? "", addressLine: k.addressLine ?? "",
    locality: k.locality ?? "", city: k.city ?? "", state: k.state ?? "", pincode: k.pincode ?? "", kitchenType: k.kitchenType, prepTimeMins: k.prepTimeMins?.toString() ?? "",
    opensAt: k.opensAt ?? "", closesAt: k.closesAt ?? "", serviceRadiusKm: k.serviceRadiusKm?.toString() ?? "", fssaiLicense: d.fssai.licenseNumber ?? "", hygieneScore: d.fssai.hygieneScore?.toString() ?? "",
  };
}

const NUMERIC: Array<keyof KForm> = ["prepTimeMins", "serviceRadiusKm", "hygieneScore"];

/** Edit forms for the kitchen record and the owner (remount via `key` when the server copy changes). */
export function KitchenEditForms({ d }: { d: KitchenDetail }) {
  return (
    <div className="space-y-4">
      <Can perm="kitchens:write">
        <KitchenForm key={`k-${d.kitchen.updatedAt}-${d.fssai.licenseNumber}-${d.fssai.hygieneScore}`} d={d} />
        <OwnerForm key={`o-${d.account?.ownerName}-${d.account?.email}`} d={d} />
      </Can>
      <Can perm="config:write">
        <CommissionForm key={`c-${d.kitchen.commissionPercentOverride ?? "none"}-${d.kitchen.effectiveCommissionPercent ?? ""}`} d={d} />
      </Can>
    </div>
  );
}

function KitchenForm({ d }: { d: KitchenDetail }) {
  const [f, setF] = useState<KForm>(() => initial(d));
  const [err, setErr] = useState<string | null>(null);
  const base = initial(d);
  const set = (k: keyof KForm) => (e: { target: { value: string } }) => setF((s) => ({ ...s, [k]: e.target.value }));

  const save = useAdminMutation((body: UpdateKitchenBody) => kitchensApi.update(d.kitchen.id, body), {
    successMessage: "Kitchen details saved",
    invalidate: ["kitchens"],
    errorMessage: false,
    onError: (e) => setErr(e.message),
    onSuccess: () => setErr(null),
  });

  const body: UpdateKitchenBody = {};
  for (const k of Object.keys(f) as Array<keyof KForm>) {
    if (f[k] === base[k]) continue;
    const v = f[k].trim();
    if (NUMERIC.includes(k)) {
      if (v !== "") (body as Record<string, unknown>)[k] = Number(v);
    } else if (v !== "" || k === "tagline" || k === "description") (body as Record<string, unknown>)[k] = v;
  }
  const dirty = Object.keys(body).length > 0;
  const usernameBad = !!err && /username/i.test(err);
  const localErr = (() => {
    if (f.username && !/^[a-z0-9._]{3,30}$/.test(f.username)) return 'Username: 3-30 characters, lowercase letters, digits, "." or "_".';
    if (f.pincode && !/^\d{6}$/.test(f.pincode)) return "Pincode must be 6 digits.";
    if (f.fssaiLicense && !/^\d{14}$/.test(f.fssaiLicense)) return "FSSAI licence must be 14 digits.";
    if (f.opensAt && f.closesAt && f.opensAt === f.closesAt) return "Opening and closing time cannot be the same.";
    return null;
  })();

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || localErr) return;
        setErr(null);
        save.mutate(body);
      }}
    >
      <Section
        title="Kitchen details"
        actions={
          <Button type="submit" size="sm" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} disabled={!dirty || !!localErr}>
            Save changes
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Kitchen name">{({ id }) => <Input id={id} value={f.name} onChange={set("name")} maxLength={80} />}</FormField>
          <FormField label="Username" hint="Public handle, must be unique." error={usernameBad ? err : f.username && !/^[a-z0-9._]{3,30}$/.test(f.username) ? 'Use 3-30 lowercase letters, digits, "." or "_".' : null}>
            {({ id, invalid }) => <Input id={id} value={f.username} onChange={set("username")} invalid={invalid} autoCapitalize="off" spellCheck={false} leftIcon={<span className="text-[13px]">@</span>} />}
          </FormField>
          <FormField label="Tagline" className="sm:col-span-2">{({ id }) => <Input id={id} value={f.tagline} onChange={set("tagline")} maxLength={120} />}</FormField>
          <FormField label="Description" className="sm:col-span-2">{({ id }) => <Textarea id={id} value={f.description} onChange={set("description")} maxLength={2000} rows={4} />}</FormField>
          <FormField label="Kitchen type">
            {({ id }) => (
              <Select id={id} value={f.kitchenType} onChange={set("kitchenType")}>
                {Object.entries(KITCHEN_TYPE_LABEL).map(([v, l]) => (
                  <option key={v} value={v}>
                    {l}
                  </option>
                ))}
              </Select>
            )}
          </FormField>
          <FormField label="Contact phone">{({ id }) => <Input id={id} value={f.contactPhone} onChange={set("contactPhone")} inputMode="tel" />}</FormField>
          <FormField label="Address" className="sm:col-span-2">{({ id }) => <Input id={id} value={f.addressLine} onChange={set("addressLine")} maxLength={200} />}</FormField>
          <FormField label="Locality">{({ id }) => <Input id={id} value={f.locality} onChange={set("locality")} maxLength={100} />}</FormField>
          <FormField label="City">{({ id }) => <Input id={id} value={f.city} onChange={set("city")} maxLength={80} />}</FormField>
          <FormField label="State">{({ id }) => <Input id={id} value={f.state} onChange={set("state")} maxLength={80} />}</FormField>
          <FormField label="Pincode">{({ id }) => <Input id={id} value={f.pincode} onChange={set("pincode")} inputMode="numeric" maxLength={6} />}</FormField>
          <FormField label="Opens at">{({ id }) => <Input id={id} type="time" value={f.opensAt} onChange={set("opensAt")} />}</FormField>
          <FormField label="Closes at">{({ id }) => <Input id={id} type="time" value={f.closesAt} onChange={set("closesAt")} />}</FormField>
          <FormField label="Prep time (minutes)" hint="5 to 240">{({ id }) => <Input id={id} type="number" min={5} max={240} value={f.prepTimeMins} onChange={set("prepTimeMins")} />}</FormField>
          <FormField label="Service radius (km)" hint="0.5 to 50">{({ id }) => <Input id={id} type="number" step="0.5" min={0.5} max={50} value={f.serviceRadiusKm} onChange={set("serviceRadiusKm")} />}</FormField>
          <FormField label="FSSAI licence number" hint="14 digits">{({ id }) => <Input id={id} value={f.fssaiLicense} onChange={set("fssaiLicense")} inputMode="numeric" maxLength={14} />}</FormField>
          <FormField label="Hygiene score" hint="0 to 10">{({ id }) => <Input id={id} type="number" step="0.1" min={0} max={10} value={f.hygieneScore} onChange={set("hygieneScore")} />}</FormField>
        </div>
        {(err && !usernameBad) || localErr ? (
          <div className="mt-4">
            <Callout tone="danger">{localErr ?? err}</Callout>
          </div>
        ) : null}
      </Section>
    </form>
  );
}

function OwnerForm({ d }: { d: KitchenDetail }) {
  const a = d.account;
  const [name, setName] = useState(a?.ownerName ?? "");
  const [email, setEmail] = useState(a?.email ?? "");
  const [err, setErr] = useState<string | null>(null);
  const save = useAdminMutation((body: { ownerName?: string; email?: string }) => kitchensApi.updateOwner(d.kitchen.id, body), {
    successMessage: "Owner details saved",
    invalidate: ["kitchens"],
    errorMessage: false,
    onError: (e) => setErr(e.message),
    onSuccess: () => setErr(null),
  });
  if (!a) {
    return (
      <Section title="Owner">
        <p className="text-[13.5px] text-[#6B7A74]">Legacy listing: there is no partner account to edit.</p>
      </Section>
    );
  }
  const body: { ownerName?: string; email?: string } = {};
  if (name.trim() !== (a.ownerName ?? "")) body.ownerName = name.trim();
  if (email.trim() !== (a.email ?? "") && email.trim()) body.email = email.trim();
  const dirty = Object.keys(body).length > 0;
  const nameBad = body.ownerName !== undefined && body.ownerName.length < 2;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!dirty || nameBad) return;
        setErr(null);
        save.mutate(body);
      }}
    >
      <Section
        title="Owner"
        actions={
          <Button type="submit" size="sm" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} disabled={!dirty || nameBad}>
            Save owner
          </Button>
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label="Owner name" error={nameBad ? "At least 2 characters." : null}>{({ id, invalid }) => <Input id={id} value={name} onChange={(e) => setName(e.target.value)} invalid={invalid} maxLength={80} />}</FormField>
          <FormField label="Email" error={err && /email/i.test(err) ? err : null}>{({ id, invalid }) => <Input id={id} type="email" value={email} onChange={(e) => setEmail(e.target.value)} invalid={invalid} />}</FormField>
          <FormField label="Phone (login)" hint="The partner logs in with this number. It cannot be changed here.">{({ id }) => <Input id={id} value={a.phone} disabled />}</FormField>
        </div>
        {err && !/email/i.test(err) && (
          <div className="mt-4">
            <Callout tone="danger">{err}</Callout>
          </div>
        )}
      </Section>
    </form>
  );
}

/** Per-kitchen commission override (0-50%). Empty = follow the platform-wide value. Only NEW orders use it. */
function CommissionForm({ d }: { d: KitchenDetail }) {
  const current = d.kitchen.commissionPercentOverride ?? null;
  const [v, setV] = useState(current === null ? "" : String(current));
  const save = useAdminMutation((percent: number | null) => kitchensApi.setCommission(d.kitchen.id, percent), {
    successMessage: "Commission saved",
    invalidate: ["kitchens"],
  });
  const trimmed = v.trim();
  const n = trimmed === "" ? null : Number(trimmed);
  const bad = n !== null && (!Number.isFinite(n) || n < 0 || n > 50 || Math.round(n * 100) / 100 !== n);
  const dirty = n !== current && !(n === null && current === null);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (dirty && !bad) save.mutate(n);
      }}
    >
      <Section
        title="Commission"
        actions={
          <Button type="submit" size="sm" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} disabled={!dirty || bad}>
            Save commission
          </Button>
        }
      >
        <FormField
          label="Commission override (%)"
          error={bad ? "Enter 0 to 50 with at most 2 decimals, or leave empty." : null}
          hint={`Leave empty to use the platform value (${d.kitchen.effectiveCommissionPercent ?? "default"}% right now). Applies to new orders only: orders already placed keep the percentage they were created with.`}
        >
          {({ id, invalid }) => <Input id={id} inputMode="decimal" value={v} onChange={(e) => setV(e.target.value)} invalid={invalid} placeholder="Platform value" />}
        </FormField>
      </Section>
    </form>
  );
}
