"use client";
// Helpers shared by the Orders / Payments / Payouts / Withdrawals / Subscriptions sections.
import { useMemo, useState, type ReactNode } from "react";
import { ChefHat, Search, SlidersHorizontal, User, X } from "lucide-react";
import { adminGet, type Paged, type QueryParams } from "../../../lib/admin/adminApi";
import { useAdminQuery, useDebouncedValue } from "../../../lib/admin/useAdminQuery";
import { KitchenLink, UserLink } from "../_ui/links";
import { Button, Checkbox, FormField, Input, Modal, Skeleton, cn } from "../_ui";

/** URL params that only drive the UI (never sent to the API). */
const LOCAL_KEYS = new Set(["open", "tab", "kitchenName", "userName", "planName", "view"]);

/** Query for the API from the URL params + paging. Empty values dropped. */
export function apiQuery(params: Record<string, string>, extra: QueryParams = {}): QueryParams {
  const out: QueryParams = {};
  for (const [k, v] of Object.entries(params)) if (v !== "" && !LOCAL_KEYS.has(k)) out[k] = v;
  return { ...out, ...extra };
}

export const pretty = (s: string | null | undefined) => (s ? s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase()) : "—");

export function sortFromUrl(get: (k: string) => string, fallback: { key: string; order: "asc" | "desc" } | null = null) {
  const key = get("sort");
  return key ? { key, order: (get("order") || "asc") as "asc" | "desc" } : fallback;
}

// ── Links to the kitchens / users sections ─────────────────────────────────
export function KLink({ id, name, className }: { id?: string | null; name: ReactNode; className?: string }) {
  return <KitchenLink id={id} className={className}>{name}</KitchenLink>;
}
export function ULink({ id, name, className }: { id?: string | null; name: ReactNode; className?: string }) {
  return <UserLink id={id} className={className}>{name}</UserLink>;
}

/** Name over phone, used for people in tables. */
export function Person({ id, name, phone, link = true }: { id?: string; name: string | null | undefined; phone?: string | null; link?: boolean }) {
  return (
    <div className="min-w-0">
      <div className="truncate font-semibold text-[#0F1F1A]">{link ? <ULink id={id} name={name || "Unnamed"} /> : name || "Unnamed"}</div>
      {phone && <div className="truncate text-[12px] text-[#6B7A74]">{phone}</div>}
    </div>
  );
}

// ── Status tabs with counts ────────────────────────────────────────────────
/** One tiny request per status (limit=1) just for the `meta.total`. Key must start with the cache prefix. */
export function useStatusCounts(prefix: string, path: string, statuses: string[], extra: QueryParams = {}) {
  const key = `${prefix}/counts?${JSON.stringify(extra)}`;
  return useAdminQuery<Record<string, number>>(key, async (signal) => {
    const res = await Promise.all(statuses.map((s) => adminGet<Paged<unknown>>(path, { ...extra, status: s, limit: 1 }, { signal })));
    return Object.fromEntries(statuses.map((s, i) => [s, res[i].meta.total]));
  });
}

// ── Detail drawer bits ─────────────────────────────────────────────────────
export function DrawerSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}
export function Block({ title, children, className, right }: { title?: ReactNode; children: ReactNode; className?: string; right?: ReactNode }) {
  return (
    <section className={cn("rounded-xl border border-[#E6ECE9] bg-white", className)}>
      {title && (
        <header className="flex items-center justify-between gap-2 border-b border-[#EEF2F0] px-4 py-2.5">
          <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#6B7A74]">{title}</h3>
          {right}
        </header>
      )}
      <div className="p-4">{children}</div>
    </section>
  );
}
/** Label left, value right (bills, ledgers). */
export function Line({ label, value, strong, tone, hint }: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: "neg" | "pos" | "muted"; hint?: ReactNode }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-4 py-1.5 text-[13.5px]", strong && "border-t border-[#E6ECE9] pt-2.5 text-[14.5px] font-bold")}>
      <span className={cn("min-w-0", tone === "muted" ? "text-[#8A9791]" : "text-[#4A5A54]", strong && "text-[#0F1F1A]")}>
        {label}
        {hint && <span className="block text-[12px] font-normal text-[#8A9791]">{hint}</span>}
      </span>
      <span className={cn("shrink-0 tabular-nums", tone === "neg" && "text-[#B42323]", tone === "pos" && "text-[#0C6446]")}>{value}</span>
    </div>
  );
}
export function Note({ tone = "info", children, className }: { tone?: "info" | "warn" | "danger"; children: ReactNode; className?: string }) {
  const t = { info: "border-[#D6E6F7] bg-[#F1F7FD] text-[#1A4F86]", warn: "border-[#F3E0B0] bg-[#FFF8E6] text-[#7A5200]", danger: "border-[#F3CACA] bg-[#FDF3F3] text-[#9B2222]" }[tone];
  return <div className={cn("rounded-lg border px-3 py-2.5 text-[13px] leading-relaxed", t, className)}>{children}</div>;
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="rounded-lg border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#8A9791]">{children}</p>;
}

// ── Entity picker (kitchen / customer search) ──────────────────────────────
export interface Picked {
  id: string;
  name: string;
}
interface KitchenHit {
  id: string;
  name: string;
  city?: string | null;
  locality?: string | null;
}
interface UserHit {
  id: string;
  name: string | null;
  phone: string;
}
export function EntityPicker({ kind, value, onChange }: { kind: "kitchen" | "customer"; value: Picked | null; onChange: (v: Picked | null) => void }) {
  const [text, setText] = useState("");
  const q = useDebouncedValue(text.trim(), 250);
  const path = kind === "kitchen" ? "/admin/kitchens" : "/admin/users";
  const res = useAdminQuery<Paged<KitchenHit | UserHit>>(`picker/${kind}?${q}`, (signal) => adminGet(path, { q, limit: 6, ...(kind === "customer" ? { sort: "createdAt", order: "desc" } : {}) }, { signal }), { staleTime: 60_000 });
  const Icon = kind === "kitchen" ? ChefHat : User;
  if (value)
    return (
      <div className="flex items-center gap-2 rounded-lg border border-[#CDEBDD] bg-[#F1FAF6] px-3 py-2">
        <Icon className="h-4 w-4 shrink-0 text-[#12865F]" />
        <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold text-[#0C6446]">{value.name}</span>
        <button type="button" aria-label="Clear selection" onClick={() => onChange(null)} className="rounded-md p-1 text-[#0C6446] hover:bg-[#D6F0E5]">
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  return (
    <div>
      <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={kind === "kitchen" ? "Search kitchens by name…" : "Search customers by name or phone…"} leftIcon={<Search />} aria-label={`Search ${kind}`} />
      <ul className="mt-1.5 max-h-[188px] overflow-y-auto rounded-lg border border-[#E6ECE9] bg-white" aria-label="Matches">
        {res.isLoading && <li className="p-2"><Skeleton className="h-8 w-full" /></li>}
        {!res.isLoading && res.data?.items.length === 0 && <li className="px-3 py-3 text-[13px] text-[#8A9791]">No matches</li>}
        {res.data?.items.map((it) => {
          const k = it as KitchenHit & UserHit;
          const name = kind === "kitchen" ? k.name : k.name || k.phone;
          const sub = kind === "kitchen" ? [k.locality, k.city].filter(Boolean).join(", ") : k.name ? k.phone : "";
          return (
            <li key={it.id}>
              <button type="button" onClick={() => onChange({ id: it.id, name })} className="flex w-full items-center gap-2 px-3 py-2 text-left hover:bg-[#F1F5F3]">
                <Icon className="h-4 w-4 shrink-0 text-[#8A9791]" />
                <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-[#0F1F1A]">{name}</span>
                {sub && <span className="shrink-0 truncate text-[12px] text-[#8A9791]">{sub}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── "More filters": pickers, text and amount ranges in a modal ──────────────
export type AdvField =
  | { type: "kitchen"; idKey: string; nameKey: string; label: string }
  | { type: "customer"; idKey: string; nameKey: string; label: string }
  | { type: "text"; key: string; label: string; placeholder?: string }
  | { type: "range"; minKey: string; maxKey: string; label: string; prefix?: string }
  | { type: "select"; key: string; label: string; options: Array<{ value: string; label: string }> };

const advKeys = (f: AdvField): string[] => (f.type === "kitchen" || f.type === "customer" ? [f.idKey, f.nameKey] : f.type === "range" ? [f.minKey, f.maxKey] : [f.key]);

export function useAdvChips(fields: AdvField[], values: Record<string, string | undefined>, onChange: (patch: Record<string, string | null>) => void) {
  return useMemo(() => {
    const chips: Array<{ key: string; label: string; clear: () => void }> = [];
    for (const f of fields) {
      const clear = () => onChange(Object.fromEntries(advKeys(f).map((k) => [k, null])));
      if (f.type === "kitchen" || f.type === "customer") {
        if (values[f.idKey]) chips.push({ key: f.idKey, label: `${f.label}: ${values[f.nameKey] || values[f.idKey]}`, clear });
      } else if (f.type === "range") {
        const a = values[f.minKey];
        const b = values[f.maxKey];
        if (a || b) chips.push({ key: f.minKey, label: `${f.label}: ${a ? `${f.prefix ?? "₹"}${a}` : "any"} – ${b ? `${f.prefix ?? "₹"}${b}` : "any"}`, clear });
      } else if (f.type === "select") {
        if (values[f.key]) chips.push({ key: f.key, label: `${f.label}: ${f.options.find((o) => o.value === values[f.key])?.label ?? values[f.key]}`, clear });
      } else if (values[f.key]) chips.push({ key: f.key, label: `${f.label}: ${values[f.key]}`, clear });
    }
    return chips;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fields, values]);
}

export function AdvChips({ chips }: { chips: ReturnType<typeof useAdvChips> }) {
  if (!chips.length) return null;
  return (
    <div className="-mt-2 mb-4 flex flex-wrap items-center gap-1.5" aria-label="Active extra filters">
      {chips.map((c) => (
        <span key={c.key} className="adm-fade inline-flex items-center gap-1 rounded-full border border-[#CDEBDD] bg-[#F1FAF6] py-1 pl-2.5 pr-1 text-[12.5px] font-semibold text-[#0C6446]">
          {c.label}
          <button type="button" aria-label={`Remove filter ${c.label}`} onClick={c.clear} className="rounded-full p-0.5 hover:bg-[#D6F0E5]">
            <X className="h-3 w-3" />
          </button>
        </span>
      ))}
    </div>
  );
}

export function MoreFilters({ fields, values, onChange, count }: { fields: AdvField[]; values: Record<string, string | undefined>; onChange: (patch: Record<string, string | null>) => void; count: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} leftIcon={<SlidersHorizontal className="h-4 w-4 text-[#8A9791]" />} className={cn(count > 0 && "!border-[#12865F]/50 !bg-[#F1FAF6]")}>
        More filters
        {count > 0 && <span className="rounded-full bg-[#12865F] px-1.5 text-[11.5px] text-white">{count}</span>}
      </Button>
      {open && <MoreFiltersModal fields={fields} values={values} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

function MoreFiltersModal({ fields, values, onChange, onClose }: { fields: AdvField[]; values: Record<string, string | undefined>; onChange: (patch: Record<string, string | null>) => void; onClose: () => void }) {
  const [draft, setDraft] = useState<Record<string, string>>(() => {
    const d: Record<string, string> = {};
    for (const f of fields) for (const k of advKeys(f)) d[k] = values[k] ?? "";
    return d;
  });
  const set = (patch: Record<string, string>) => setDraft((d) => ({ ...d, ...patch }));
  const rangeBad = fields.some((f) => f.type === "range" && draft[f.minKey] && draft[f.maxKey] && Number(draft[f.minKey]) > Number(draft[f.maxKey]));
  const apply = () => {
    const patch: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(draft)) patch[k] = v.trim() || null;
    onChange(patch);
    onClose();
  };
  const clearAll = () => setDraft(Object.fromEntries(Object.keys(draft).map((k) => [k, ""])));
  return (
    <Modal
      open
      onClose={onClose}
      title="More filters"
      footer={
        <>
          <Button variant="ghost" onClick={clearAll} className="mr-auto">
            Clear all
          </Button>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={apply} disabled={rangeBad}>
            Apply filters
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {fields.map((f) => {
          if (f.type === "kitchen" || f.type === "customer")
            return (
              <FormField key={f.idKey} label={f.label}>
                <EntityPicker kind={f.type} value={draft[f.idKey] ? { id: draft[f.idKey], name: draft[f.nameKey] || draft[f.idKey] } : null} onChange={(v) => set({ [f.idKey]: v?.id ?? "", [f.nameKey]: v?.name ?? "" })} />
              </FormField>
            );
          if (f.type === "range")
            return (
              <FormField key={f.minKey} label={f.label} error={rangeBad ? "Minimum must not exceed maximum" : null}>
                <div className="grid grid-cols-2 gap-2">
                  <Input type="number" inputMode="numeric" min={0} placeholder="Min" aria-label={`${f.label} minimum`} value={draft[f.minKey]} onChange={(e) => set({ [f.minKey]: e.target.value.replace(/\D/g, "") })} />
                  <Input type="number" inputMode="numeric" min={0} placeholder="Max" aria-label={`${f.label} maximum`} value={draft[f.maxKey]} onChange={(e) => set({ [f.maxKey]: e.target.value.replace(/\D/g, "") })} />
                </div>
              </FormField>
            );
          if (f.type === "select")
            return (
              <FormField key={f.key} label={f.label}>
                {({ id }) => (
                  <select id={id} value={draft[f.key]} onChange={(e) => set({ [f.key]: e.target.value })} className="h-9 w-full rounded-lg border border-[#DDE5E1] bg-white px-3 text-[13.5px]">
                    <option value="">Any</option>
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                )}
              </FormField>
            );
          return (
            <FormField key={f.key} label={f.label}>
              {({ id }) => <Input id={id} value={draft[f.key]} onChange={(e) => set({ [f.key]: e.target.value })} placeholder={f.placeholder} maxLength={40} />}
            </FormField>
          );
        })}
      </div>
    </Modal>
  );
}

// ── Money / reason dialogs ─────────────────────────────────────────────────
/** UTR (+ optional note) capture for "mark as paid". */
export function UtrDialog({ open, onClose, title, description, onSubmit, withNote }: { open: boolean; onClose: () => void; title: string; description?: ReactNode; onSubmit: (utr: string, note?: string) => Promise<unknown>; withNote?: boolean }) {
  return open ? <UtrBody onClose={onClose} title={title} description={description} onSubmit={onSubmit} withNote={withNote} /> : null;
}
function UtrBody({ onClose, title, description, onSubmit, withNote }: { onClose: () => void; title: string; description?: ReactNode; onSubmit: (utr: string, note?: string) => Promise<unknown>; withNote?: boolean }) {
  const [utr, setUtr] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const ok = utr.trim().length >= 6;
  const go = async () => {
    if (!ok || busy) return;
    setBusy(true);
    try {
      await onSubmit(utr.trim(), note.trim() || undefined);
      onClose();
    } catch {
      /* toasted */
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open
      size="sm"
      onClose={busy ? () => {} : onClose}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="primary" onClick={go} loading={busy} disabled={!ok}>
            Mark as paid
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {description && <div className="text-[13.5px] leading-relaxed text-[#3D4D47]">{description}</div>}
        <FormField label="UTR / bank reference" required hint="From your bank transfer receipt (at least 6 characters).">
          {({ id }) => <Input id={id} value={utr} onChange={(e) => setUtr(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void go()} placeholder="e.g. UTR2026120612345" maxLength={80} autoComplete="off" spellCheck={false} data-autofocus />}
        </FormField>
        {withNote && (
          <FormField label="Note (optional)">
            <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="Visible in the audit log" />
          </FormField>
        )}
      </div>
    </Modal>
  );
}

export function CheckRow({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: ReactNode; disabled?: boolean }) {
  return (
    <div className="rounded-lg border border-[#E6ECE9] bg-[#FAFCFB] p-3">
      <Checkbox checked={checked && !disabled} onChange={onChange} label={label} disabled={disabled} className={disabled ? "opacity-60" : undefined} />
      {hint && <div className="mt-1.5 pl-[26px] text-[12.5px] leading-relaxed text-[#5B6B65]">{hint}</div>}
    </div>
  );
}
