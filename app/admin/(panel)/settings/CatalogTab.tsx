"use client";

import { useMemo, useState } from "react";
import { EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { taxonomyApi, type Category, type Cuisine, type TaxonomyKind } from "../../../../lib/admin/api/settings";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { Button, ConfirmDialog, DataTable, FormField, Input, Modal, Select, StatusBadge, Switch, Tabs, type Column, type MenuItem } from "../../_ui";
import OptimizedImage from "../../../Components/OptimizedImage";

type Item = Category & Partial<Pick<Cuisine, "imageUrl">>;
const SLOTS = ["BREAKFAST", "LUNCH", "DINNER", "SNACKS"];
const SINGULAR: Record<TaxonomyKind, string> = { categories: "category", cuisines: "cuisine" };
const URL_RE = /^https?:\/\/\S+$/i;

function TaxForm({ kind, item, onClose }: { kind: TaxonomyKind; item: Item | null; onClose: () => void }) {
  const [v, setV] = useState({ name: item?.name ?? "", slug: item?.slug ?? "", iconUrl: item?.iconUrl ?? "", imageUrl: item?.imageUrl ?? "", slot: item?.slot ?? "", sortOrder: String(item?.sortOrder ?? 0), isActive: item?.isActive ?? true });
  const [touched, setTouched] = useState(false);
  const save = useAdminMutation(
    (dto: Record<string, unknown>) => (item ? taxonomyApi.update(kind, item.id, dto) : taxonomyApi.create(kind, dto)),
    { successMessage: item ? "Saved" : `${SINGULAR[kind].replace(/^./, (c) => c.toUpperCase())} added`, invalidate: ["taxonomy"], onSuccess: onClose },
  );
  const errs = {
    name: v.name.trim().length < 2 ? "At least 2 characters" : null,
    slug: v.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(v.slug) ? "Lowercase letters, digits and hyphens" : null,
    iconUrl: v.iconUrl && !URL_RE.test(v.iconUrl) ? "Must be an http(s) link" : null,
    imageUrl: v.imageUrl && !URL_RE.test(v.imageUrl) ? "Must be an http(s) link" : null,
    sortOrder: !/^\d+$/.test(v.sortOrder) || Number(v.sortOrder) > 10000 ? "Whole number 0-10000" : null,
  };
  const bad = Object.values(errs).some(Boolean);
  const submit = () => {
    setTouched(true);
    if (bad) return;
    const dto: Record<string, unknown> = { name: v.name.trim(), sortOrder: Number(v.sortOrder), isActive: v.isActive };
    if (item) {
      dto.slug = v.slug || undefined;
      dto.iconUrl = v.iconUrl || null;
      if (kind === "categories") dto.slot = v.slot || null;
      else dto.imageUrl = v.imageUrl || null;
    } else {
      if (v.slug) dto.slug = v.slug;
      if (v.iconUrl) dto.iconUrl = v.iconUrl;
      if (kind === "categories" && v.slot) dto.slot = v.slot;
      if (kind === "cuisines" && v.imageUrl) dto.imageUrl = v.imageUrl;
    }
    save.mutate(dto);
  };
  const e = (k: keyof typeof errs) => (touched ? errs[k] : null);
  return (
    <Modal open onClose={onClose} title={`${item ? "Edit" : "New"} ${SINGULAR[kind]}`} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={save.loading} onClick={submit}>{item ? "Save changes" : "Add"}</Button></>}>
      <div className="space-y-4">
        <FormField label="Name" error={e("name")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.name} maxLength={60} autoFocus onChange={(x) => setV({ ...v, name: x.target.value })} />}</FormField>
        <FormField label="Slug" hint={item ? "Changing the slug changes the link used in the app." : "Optional. Created from the name when left empty."} error={e("slug")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.slug} maxLength={60} placeholder="e.g. north-indian" onChange={(x) => setV({ ...v, slug: x.target.value.toLowerCase() })} />}</FormField>
        {kind === "categories" && <FormField label="Meal slot" hint="Optional: ties the category to a time of day.">{({ id }) => <Select id={id} value={v.slot} placeholder="No slot" onChange={(x) => setV({ ...v, slot: x.target.value })} options={SLOTS.map((s) => ({ value: s, label: s.charAt(0) + s.slice(1).toLowerCase() }))} />}</FormField>}
        <FormField label="Icon URL" error={e("iconUrl")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.iconUrl} placeholder="https://…" onChange={(x) => setV({ ...v, iconUrl: x.target.value.trim() })} />}</FormField>
        {kind === "cuisines" && <FormField label="Image URL" error={e("imageUrl")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.imageUrl} placeholder="https://…" onChange={(x) => setV({ ...v, imageUrl: x.target.value.trim() })} />}</FormField>}
        <FormField label="Sort order" hint="Lower numbers appear first." error={e("sortOrder")}>{({ id, invalid }) => <Input id={id} invalid={invalid} inputMode="numeric" value={v.sortOrder} onChange={(x) => setV({ ...v, sortOrder: x.target.value })} />}</FormField>
        <Switch checked={v.isActive} onChange={(isActive) => setV({ ...v, isActive })} label="Active" description="Inactive items are hidden from customers and kitchens." />
      </div>
    </Modal>
  );
}

function Taxonomy({ kind }: { kind: TaxonomyKind }) {
  const q = useAdminQuery<{ items: Item[] }>(`taxonomy:${kind}`, (s) => taxonomyApi.list<Item>(kind, s));
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [del, setDel] = useState<Item | null>(null);
  const word = SINGULAR[kind];
  const remove = useAdminMutation((i: Item) => taxonomyApi.remove(kind, i.id), { successMessage: `Deleted`, invalidate: ["taxonomy"] });
  const deactivate = useAdminMutation((i: Item) => taxonomyApi.update(kind, i.id, { isActive: false }), { successMessage: "Deactivated", invalidate: ["taxonomy"] });

  const columns = useMemo<Column<Item>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        cell: (i) => (
          <span className="flex items-center gap-3">
            {i.iconUrl ? <OptimizedImage src={i.iconUrl} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-[#EEF2F0] object-cover" loading="lazy" /> : <span className="h-8 w-8 shrink-0 rounded-lg bg-[#EEF2F0]" />}
            <b className="font-semibold">{i.name}</b>
          </span>
        ),
      },
      { id: "slug", header: "Slug", cell: (i) => <span className="text-[#5B6B65]">{i.slug}</span> },
      ...(kind === "categories" ? [{ id: "slot", header: "Slot", cell: (i: Item) => (i.slot ? <StatusBadge status={i.slot} tone="blue" dot={false} /> : <span className="text-[#8A9791]">—</span>) }] : []),
      { id: "meals", header: "Dishes", align: "right" as const, cell: (i: Item) => <span className="tabular-nums">{i.mealsCount}</span> },
      { id: "sort", header: "Order", align: "right" as const, cell: (i: Item) => <span className="tabular-nums">{i.sortOrder}</span> },
      { id: "status", header: "Status", cell: (i: Item) => <StatusBadge status={i.isActive ? "ACTIVE" : "INACTIVE"} /> },
    ],
    [kind],
  );
  const actions = useMemo(
    () => (i: Item): MenuItem[] => [
      { label: "Edit", icon: <Pencil />, perm: "catalog:write", onClick: () => setEditing(i) },
      { label: "Deactivate", icon: <EyeOff />, perm: "catalog:write", hidden: !i.isActive, onClick: () => void deactivate.mutate(i) },
      { label: "Delete", icon: <Trash2 />, perm: "catalog:delete", tone: "danger" as const, separator: true, onClick: () => setDel(i) },
    ],
    [deactivate],
  );
  const inUse = (del?.mealsCount ?? 0) > 0;
  return (
    <>
      <DataTable
        columns={columns}
        rows={q.data?.items}
        rowKey={(i) => i.id}
        loading={q.isLoading}
        fetching={q.isFetching}
        error={q.error}
        onRetry={q.refetch}
        onRowClick={setEditing}
        rowActions={actions}
        emptyTitle={`No ${kind} yet`}
        toolbar={<Button perm="catalog:write" variant="primary" size="sm" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>New {word}</Button>}
      />
      {editing && <TaxForm key={editing === "new" ? "new" : editing.id} kind={kind} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        tone={inUse ? "default" : "danger"}
        title={inUse ? `“${del?.name}” is in use` : `Delete “${del?.name}”?`}
        description={inUse ? `Used by ${del?.mealsCount} dish${del?.mealsCount === 1 ? "" : "es"}, so it cannot be deleted. Deactivate it instead to hide it from customers and kitchens, or reassign those dishes first.` : `This ${word} is not used by any dish and will be removed permanently.`}
        confirmLabel={inUse ? "Deactivate instead" : `Delete ${word}`}
        onConfirm={() => (inUse ? deactivate.mutateAsync(del!) : remove.mutateAsync(del!))}
      />
    </>
  );
}

export default function CatalogTab() {
  const [kind, setKind] = useState<TaxonomyKind>("categories");
  return (
    <div className="space-y-4">
      <Tabs items={[{ id: "categories", label: "Categories" }, { id: "cuisines", label: "Cuisines" }]} value={kind} onChange={(k) => setKind(k as TaxonomyKind)} ariaLabel="Taxonomy" />
      <Taxonomy key={kind} kind={kind} />
    </div>
  );
}
