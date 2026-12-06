"use client";

import { useEffect, useMemo, useState } from "react";
import { RotateCcw, Save, Undo2 } from "lucide-react";
import { configApi, type ConfigField, type ConfigResponse } from "../../../../lib/admin/api/settings";
import { formatDateTime } from "../../../../lib/admin/format";
import { adminCache, useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { Button, Card, ErrorState, FormField, Input, Skeleton, cn } from "../../_ui";

const RESET = Symbol("reset");
type Draft = Record<string, string | typeof RESET>;

const GROUPS: Record<string, { title: string; description: string }> = {
  pricing: { title: "Pricing & ordering", description: "Delivery fee, taxes, minimums, coin redemption and the platform commission. Applies to every new cart immediately. A commission change affects new orders only; orders already placed keep the percentage they were created with." },
  support: { title: "Support contact", description: "What customers and kitchens see on the help screens." },
};

function show(v: unknown) {
  return v === null || v === undefined || v === "" ? null : String(v);
}

function validate(f: ConfigField, raw: string): string | null {
  const v = raw.trim();
  if (!v) return "Required (or use Reset to default)";
  if (f.type === "string") {
    if (f.maxLength && v.length > f.maxLength) return `Max ${f.maxLength} characters`;
    if (f.key === "support.email" && !/^\S+@\S+\.\S+$/.test(v)) return "Enter a valid email address";
    if ((f.key === "support.phone" || f.key === "support.whatsapp") && !/^\+?\d{8,15}$/.test(v.replace(/[\s-]/g, ""))) return "Use 8-15 digits, optional leading +";
    return null;
  }
  const n = Number(v);
  if (!Number.isFinite(n)) return "Enter a number";
  if (f.type === "int" && !Number.isInteger(n)) return "Whole numbers only";
  if (f.type === "number" && Math.round(n * 100) / 100 !== n) return "At most 2 decimals";
  if ((f.min !== undefined && n < f.min) || (f.max !== undefined && n > f.max)) return `Must be between ${f.min} and ${f.max}`;
  return null;
}

export default function GeneralTab() {
  const q = useAdminQuery<ConfigResponse>("config", (s) => configApi.get(s));
  const [draft, setDraft] = useState<Draft>({});
  const save = useAdminMutation((values: Record<string, number | string | null>) => configApi.update(values), {
    successMessage: "Settings saved",
    invalidate: ["config"],
  });

  const fields = q.data?.fields;
  const changes = useMemo(() => {
    const out: Record<string, number | string | null> = {};
    const errors: Record<string, string> = {};
    for (const f of fields ?? []) {
      const d = draft[f.key];
      if (d === undefined) continue;
      if (d === RESET) {
        if (f.source === "DB") out[f.key] = null;
        continue;
      }
      if (d.trim() === (show(f.value) ?? "")) continue;
      const err = validate(f, d);
      if (err) errors[f.key] = err;
      else out[f.key] = f.type === "string" ? d.trim() : Number(d);
    }
    // Fields with an error are still "dirty" (blocking save) even though they have no change value.
    return { values: out, errors, count: Object.keys(out).length + Object.keys(errors).length };
  }, [draft, fields]);

  const dirty = changes.count > 0;
  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const grouped = useMemo(() => {
    const m = new Map<string, ConfigField[]>();
    for (const f of fields ?? []) m.set(f.group, [...(m.get(f.group) ?? []), f]);
    return [...m.entries()];
  }, [fields]);

  if (q.isLoading)
    return (
      <div className="space-y-4">
        {[0, 1].map((i) => (
          <Card key={i} title={<Skeleton className="h-4 w-40" />}>
            <div className="grid gap-5 md:grid-cols-2">
              {[0, 1, 2, 3].map((j) => (
                <Skeleton key={j} className="h-[88px] w-full" />
              ))}
            </div>
          </Card>
        ))}
      </div>
    );
  if (!q.data) return <Card><ErrorState message={q.error?.message} onRetry={() => void q.refetch()} /></Card>;

  const clearField = (k: string) => setDraft((d) => Object.fromEntries(Object.entries(d).filter(([key]) => key !== k)));
  const setField = (k: string, v: string | typeof RESET) => setDraft((d) => ({ ...d, [k]: v }));
  const onSave = async () => {
    if (Object.keys(changes.errors).length) return;
    const res = await save.mutateAsync(changes.values).catch(() => null);
    if (res) {
      q.mutate(res, { revalidate: false });
      setDraft({});
      adminCache.invalidate("config");
    }
  };

  return (
    <div className="space-y-4 pb-20">
      {grouped.map(([group, list]) => (
        <Card key={group} title={GROUPS[group]?.title ?? group}>
          <p className="-mt-1 mb-5 text-[13px] text-[#5B6B65]">{GROUPS[group]?.description}</p>
          <div className="grid gap-x-6 gap-y-5 md:grid-cols-2">
            {list.map((f) => {
              const d = draft[f.key];
              const resetting = d === RESET;
              const current = resetting ? (show(f.default) ?? "") : d !== undefined ? d : (show(f.value) ?? "");
              const err = changes.errors[f.key];
              const edited = d !== undefined && (resetting ? f.source === "DB" : d.trim() !== (show(f.value) ?? ""));
              const overridden = f.source === "DB";
              const canReset = (overridden && !resetting) || (!resetting && edited);
              const def = show(f.default);
              return (
                <div key={f.key} className={cn("rounded-xl border p-3.5 transition-colors", edited ? "border-[#12865F]/40 bg-[#F3FBF7]" : "border-[#E6ECE9] bg-white")}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <label htmlFor={f.key} className="text-[13px] font-semibold text-[#2B3A35]">{f.label}</label>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold", edited ? "bg-[#E7F1FC] text-[#1A5FA8]" : overridden ? "bg-[#FFF4D9] text-[#8A5A00]" : "bg-[#EEF2F0] text-[#5B6B65]")}>
                      {edited ? (resetting ? "Will reset" : "Edited") : overridden ? "Customised" : "Default"}
                    </span>
                  </div>
                  <FormField error={err} htmlFor={f.key}>
                    {({ describedBy, invalid }) => (
                      <Input
                        id={f.key}
                        aria-describedby={describedBy}
                        invalid={invalid}
                        value={current}
                        inputMode={f.type === "string" ? undefined : f.type === "int" ? "numeric" : "decimal"}
                        placeholder={resetting ? "Built-in default" : undefined}
                        onChange={(e) => setField(f.key, e.target.value)}
                      />
                    )}
                  </FormField>
                  <div className="mt-2 flex items-center justify-between gap-2 text-[12px] text-[#8A9791]">
                    <span className="min-w-0">
                      {f.type !== "string" && f.min !== undefined ? `${f.min}–${f.max} · ` : f.format ? `${f.format} · ` : ""}
                      {def !== null ? `Default ${def}` : "Default: environment / built-in text"}
                      {overridden && f.updatedAt && !edited ? ` · changed ${formatDateTime(f.updatedAt)}` : ""}
                    </span>
                    {canReset && (
                      <button type="button" onClick={() => (overridden ? setField(f.key, RESET) : clearField(f.key))} className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#12865F] hover:underline">
                        <RotateCcw className="h-3 w-3" />
                        {overridden ? "Reset to default" : "Undo"}
                      </button>
                    )}
                    {resetting && (
                      <button type="button" onClick={() => clearField(f.key)} className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#12865F] hover:underline">
                        <Undo2 className="h-3 w-3" />Undo
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      ))}
      {q.data.readOnly.length > 0 && (
        <Card title="Fixed by the platform">
          <ul className="space-y-2 text-[13px] text-[#3D4D47]">
            {q.data.readOnly.map((r) => (
              <li key={r.key} className="flex flex-wrap items-baseline justify-between gap-2">
                <span><b>{r.key.replace("pricing.", "").replace(/([A-Z])/g, " $1").toLowerCase().replace(/^./, (c) => c.toUpperCase())}</b> <span className="text-[#8A9791]">{r.reason}</span></span>
                <span className="font-semibold tabular-nums">{typeof r.value === "number" && r.key.includes("Percent") ? `${r.value}%` : r.value}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      {q.data.notes.length > 0 && <ul className="space-y-1 px-1 text-[12.5px] text-[#8A9791]">{q.data.notes.map((n) => <li key={n}>{n}</li>)}</ul>}

      {dirty && (
        <div className="adm-pop fixed inset-x-3 bottom-3 z-[60] mx-auto flex max-w-[640px] items-center justify-between gap-3 rounded-2xl border border-[#DDE5E1] bg-white px-4 py-3 shadow-[0_12px_40px_rgba(15,31,26,.18)] lg:left-[260px]" role="region" aria-label="Unsaved changes">
          <span className="min-w-0 text-[13.5px] font-semibold text-[#0F1F1A]">
            {changes.count} unsaved change{changes.count > 1 ? "s" : ""}
            {Object.keys(changes.errors).length > 0 && <span className="ml-1 font-medium text-[#C43030]">· fix errors to save</span>}
          </span>
          <span className="flex shrink-0 gap-2">
            <Button size="sm" onClick={() => setDraft({})} disabled={save.loading}>Discard</Button>
            <Button perm="config:write" size="sm" variant="primary" leftIcon={<Save className="h-4 w-4" />} loading={save.loading} disabled={Object.keys(changes.errors).length > 0} onClick={() => void onSave()}>Save changes</Button>
          </span>
        </div>
      )}
    </div>
  );
}
