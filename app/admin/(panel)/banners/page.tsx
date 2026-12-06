"use client";

import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Ban, CheckCircle2, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { adminCache, useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { bannersApi, type Banner } from "../../../../lib/admin/api/growth";
import { formatDateTime } from "../../../../lib/admin/format";
import { ActionMenu, Button, ConfirmDialog, EmptyState, ErrorState, FilterBar, IconButton, PageHeader, Skeleton, StatusBadge, type FilterDef, Can } from "../../_ui";
import { useListQuery } from "../../_content/shared";
import BannerForm, { CTA_TYPES, PLACEMENTS } from "./BannerForm";
import { BannerThumb } from "./BannerPreview";

const placementLabel = (p: string) => PLACEMENTS.find((x) => x.value === p)?.label ?? p;
const ctaSummary = (b: Banner) => {
  if (!b.ctaType) return null;
  const label = CTA_TYPES.find((c) => c.value === b.ctaType)?.label ?? b.ctaType;
  const t = b.ctaTarget ? (b.ctaTarget.length > 24 && !b.ctaTarget.startsWith("http") ? `${b.ctaTarget.slice(0, 8)}…` : b.ctaTarget) : "";
  return t ? `${label}: ${t}` : label;
};

export default function BannersPage() {
  const { url, query } = useListQuery({ limit: 100, sort: "sortOrder", order: "asc" });
  const listQuery = { ...query, limit: 100, page: 1, sort: "sortOrder", order: "asc" };
  const key = `content/banners?${JSON.stringify(listQuery)}`;
  const q = useAdminQuery(key, (signal) => bannersApi.list(listQuery, signal));
  const all = useAdminQuery("content/banners?all", (signal) => bannersApi.list({ limit: 100, sort: "sortOrder", order: "asc" }, signal));
  const [form, setForm] = useState<{ banner: Banner | null; placement?: string } | null>(null);
  const [del, setDel] = useState<Banner | null>(null);

  const cityOptions = useMemo(() => [...new Set((all.data?.items ?? []).map((b) => b.city).filter(Boolean) as string[])].sort().map((c) => ({ value: c, label: c })), [all.data]);
  const filters = useMemo<FilterDef[]>(() => [
    { type: "select", id: "placement", label: "Placement", options: PLACEMENTS },
    { type: "select", id: "status", label: "Status", options: [{ value: "live", label: "Live" }, { value: "scheduled", label: "Scheduled" }, { value: "expired", label: "Expired" }, { value: "inactive", label: "Inactive" }] },
    ...(cityOptions.length ? [{ type: "select" as const, id: "city", label: "City", options: cityOptions }] : []),
    { type: "select", id: "active", label: "Switch", options: [{ value: "true", label: "Switched on" }, { value: "false", label: "Switched off" }] },
  ], [cityOptions]);

  const toggle = useAdminMutation((b: Banner) => bannersApi.update(b.id, { isActive: !b.isActive }), {
    successMessage: (_r, b) => (b.isActive ? "Banner switched off" : "Banner switched on"), invalidate: ["content/banners"],
  });
  const remove = useAdminMutation((b: Banner) => bannersApi.remove(b.id), { successMessage: "Banner deleted", invalidate: ["content/banners"] });
  const reorder = useAdminMutation((vars: { ids: string[]; next: Banner[] }) => bannersApi.reorder(vars.ids), {
    successMessage: "Order saved", invalidate: ["content/banners"],
    onError: () => adminCache.invalidate("content/banners"),
  });

  const items = q.data?.items;
  const canReorder = !(url.get("status") || url.get("city") || url.get("active") || url.get("q"));
  const groups = useMemo(() => {
    const m = new Map<string, Banner[]>();
    for (const b of items ?? []) m.set(b.placement, [...(m.get(b.placement) ?? []), b]);
    const order = PLACEMENTS.map((p) => p.value);
    return [...m.entries()].sort((a, b) => (order.indexOf(a[0]) + 100 * +(order.indexOf(a[0]) < 0)) - (order.indexOf(b[0]) + 100 * +(order.indexOf(b[0]) < 0)));
  }, [items]);

  const move = (group: Banner[], index: number, dir: -1 | 1) => {
    const next = [...group];
    const j = index + dir;
    if (j < 0 || j >= next.length) return;
    [next[index], next[j]] = [next[j], next[index]];
    // Optimistic: show the new order immediately, the API call then confirms it.
    const reordered = next.map((b, i) => ({ ...b, sortOrder: i * 10 }));
    const ids = new Set(reordered.map((b) => b.id));
    q.mutate((cur) => (cur ? { ...cur, items: [...cur.items.filter((b) => !ids.has(b.id)), ...reordered].sort((a, b) => a.sortOrder - b.sortOrder) } : cur));
    reorder.mutate({ ids: next.map((b) => b.id), next: reordered });
  };

  return (
    <>
      <PageHeader title="Banners" description="Promo banners on the app's Home screen. The order here is the order customers see." actions={<><Button variant="secondary" onClick={() => adminDownload("/admin/content/banners", listQuery, "banners.csv")}>Export CSV</Button><Button perm="content:write" variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ banner: null, placement: url.get("placement") || undefined })}>New banner</Button></>} />
      <FilterBar filters={filters} values={url.params} onChange={url.set} search={{ placeholder: "Search title or subtitle…" }} />
      {!canReorder && <p className="mb-3 rounded-lg bg-[#FFF4D9] px-3 py-2 text-[12.5px] text-[#8A5A00]">Reordering is paused while you filter by status, city, switch or search. Clear those filters to move banners.</p>}

      {q.error && !items ? (
        <div className="adm-card"><ErrorState message={q.error.message} onRetry={q.refetch} /></div>
      ) : !items ? (
        <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-[92px] rounded-2xl" />)}</div>
      ) : items.length === 0 ? (
        <div className="adm-card"><EmptyState title="No banners found" description="Try clearing the filters, or create the first banner." action={<Button perm="content:write" variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setForm({ banner: null })}>New banner</Button>} /></div>
      ) : (
        <div className={q.isFetching ? "opacity-80 transition-opacity" : "transition-opacity"}>
          {groups.map(([placement, group]) => (
            <section key={placement} className="mb-6">
              <h2 className="mb-2 flex items-center gap-2 text-[12px] font-bold uppercase tracking-wide text-[#8A9791]">{placementLabel(placement)}<span className="rounded-full bg-[#EEF2F0] px-1.5 py-px text-[11.5px] text-[#5B6B65]">{group.length}</span></h2>
              <ul className="flex flex-col gap-2.5">
                {group.map((b, i) => {
                  const cta = ctaSummary(b);
                  return (
                    <li key={b.id} className="adm-card flex flex-col gap-3 p-3 sm:flex-row sm:items-center sm:gap-4">
                      <div className="flex min-w-0 flex-1 items-center gap-3.5">
                        <button type="button" onClick={() => setForm({ banner: b })} aria-label={`Edit ${b.title}`} className="rounded-xl transition hover:opacity-90"><BannerThumb banner={b} /></button>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <button type="button" onClick={() => setForm({ banner: b })} className="max-w-full truncate text-left text-[14.5px] font-bold text-[#0F1F1A] hover:text-[#0C6446]">{b.title}</button>
                            <StatusBadge status={b.status} />
                          </div>
                          {b.subtitle && <p className="mt-0.5 truncate text-[12.5px] text-[#5B6B65]">{b.subtitle}</p>}
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#6B7A74]">
                            <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{b.city || "All cities"}</span>
                            {cta ? <span className="truncate">Opens: {cta}</span> : <span>No button</span>}
                            {(b.startsAt || b.endsAt) && <span>{b.startsAt ? formatDateTime(b.startsAt) : "Now"} to {b.endsAt ? formatDateTime(b.endsAt) : "no end"}</span>}
                          </div>
                        </div>
                      </div>
                      <Can perm="content:write"><div className="flex shrink-0 items-center justify-end gap-1 border-t border-[#EEF2F0] pt-2 sm:border-0 sm:pt-0">
                        <IconButton label="Move up" size="sm" variant="secondary" disabled={!canReorder || i === 0 || reorder.loading} onClick={() => move(group, i, -1)}><ArrowUp className="h-4 w-4" /></IconButton>
                        <IconButton label="Move down" size="sm" variant="secondary" disabled={!canReorder || i === group.length - 1 || reorder.loading} onClick={() => move(group, i, 1)}><ArrowDown className="h-4 w-4" /></IconButton>
                        <ActionMenu items={[
                          { label: "Edit", icon: <Pencil />, onClick: () => setForm({ banner: b }) },
                          b.isActive ? { label: "Switch off", icon: <Ban />, onClick: () => toggle.mutate(b) } : { label: "Switch on", icon: <CheckCircle2 />, onClick: () => toggle.mutate(b) },
                          { label: "Delete", icon: <Trash2 />, perm: "content:delete", tone: "danger", separator: true, onClick: () => setDel(b) },
                        ]} />
                      </div></Can>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          {q.data && q.data.meta.total > items.length && <p className="text-center text-[12.5px] text-[#6B7A74]">Showing the first {items.length} of {q.data.meta.total} banners. Use filters to narrow down.</p>}
        </div>
      )}

      <BannerForm open={!!form} banner={form?.banner ?? null} defaultPlacement={form?.placement} onClose={() => setForm(null)} />
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title={`Delete “${del?.title}”?`} confirmLabel="Delete banner" description="The banner disappears from the app right away. This cannot be undone." onConfirm={() => remove.mutateAsync(del!)} />
    </>
  );
}
