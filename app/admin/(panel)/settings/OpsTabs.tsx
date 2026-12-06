"use client";

import { useMemo, useState } from "react";
import { EyeOff, Eye, Pencil, Plus, Trash2 } from "lucide-react";
import { adminDownload, type Paged } from "../../../../lib/admin/adminApi";
import { areasApi, partnersApi, type AreaList, type DeliveryPartner, type ServiceArea } from "../../../../lib/admin/api/ops";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { Button, ConfirmDialog, DataTable, DateTime, FilterBar, FormField, Input, Modal, StatusBadge, Switch, type Column, type FilterDef, type MenuItem } from "../../_ui";
import OptimizedImage from "../../../Components/OptimizedImage";

const ACTIVE_FILTER: FilterDef = { type: "select", id: "isActive", label: "Status", options: [{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }], allLabel: "Status: any" };

// ───────────────────────── Service areas ─────────────────────────
function AreaForm({ item, onClose }: { item: ServiceArea | null; onClose: () => void }) {
  const [v, setV] = useState({ city: item?.city ?? "", state: item?.state ?? "Rajasthan", locality: item?.locality ?? "", pincode: item?.pincode ?? "", lat: item?.latitude != null ? String(item.latitude) : "", lng: item?.longitude != null ? String(item.longitude) : "", sortOrder: String(item?.sortOrder ?? 0), isActive: item?.isActive ?? true });
  const [touched, setTouched] = useState(false);
  const save = useAdminMutation((dto: Record<string, unknown>) => (item ? areasApi.update(item.id, dto) : areasApi.create(dto)), { successMessage: item ? "Area saved" : "Area added", invalidate: ["areas"], onSuccess: onClose });
  const num = (s: string, min: number, max: number) => s === "" || (Number.isFinite(Number(s)) && Number(s) >= min && Number(s) <= max);
  const errs = {
    city: v.city.trim().length < 2 ? "At least 2 characters" : null,
    locality: v.locality.trim().length < 2 ? "At least 2 characters" : null,
    pincode: /^[1-9]\d{5}$/.test(v.pincode) ? null : "6-digit PIN code",
    lat: num(v.lat, -90, 90) ? null : "Between -90 and 90",
    lng: num(v.lng, -180, 180) ? null : "Between -180 and 180",
    sortOrder: /^\d+$/.test(v.sortOrder) && Number(v.sortOrder) <= 100000 ? null : "Whole number 0-100000",
  };
  const bad = Object.values(errs).some(Boolean);
  const submit = () => {
    setTouched(true);
    if (bad) return;
    const dto: Record<string, unknown> = { city: v.city.trim(), state: v.state.trim() || undefined, locality: v.locality.trim(), pincode: v.pincode, sortOrder: Number(v.sortOrder), isActive: v.isActive };
    if (item) { dto.latitude = v.lat === "" ? null : Number(v.lat); dto.longitude = v.lng === "" ? null : Number(v.lng); }
    else { if (v.lat !== "") dto.latitude = Number(v.lat); if (v.lng !== "") dto.longitude = Number(v.lng); }
    save.mutate(dto);
  };
  const e = (k: keyof typeof errs) => (touched ? errs[k] : null);
  return (
    <Modal open onClose={onClose} title={item ? "Edit service area" : "New service area"} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={save.loading} onClick={submit}>{item ? "Save changes" : "Add area"}</Button></>}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField label="City" error={e("city")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.city} maxLength={80} autoFocus onChange={(x) => setV({ ...v, city: x.target.value })} />}</FormField>
          <FormField label="State">{({ id }) => <Input id={id} value={v.state} maxLength={80} onChange={(x) => setV({ ...v, state: x.target.value })} />}</FormField>
        </div>
        <FormField label="Locality" error={e("locality")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.locality} maxLength={120} placeholder="e.g. Malviya Nagar" onChange={(x) => setV({ ...v, locality: x.target.value })} />}</FormField>
        <FormField label="PIN code" error={e("pincode")}>{({ id, invalid }) => <Input id={id} invalid={invalid} inputMode="numeric" maxLength={6} value={v.pincode} onChange={(x) => setV({ ...v, pincode: x.target.value.replace(/\D/g, "") })} />}</FormField>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Latitude" hint="Optional" error={e("lat")}>{({ id, invalid }) => <Input id={id} invalid={invalid} inputMode="decimal" value={v.lat} onChange={(x) => setV({ ...v, lat: x.target.value.trim() })} />}</FormField>
          <FormField label="Longitude" hint="Optional" error={e("lng")}>{({ id, invalid }) => <Input id={id} invalid={invalid} inputMode="decimal" value={v.lng} onChange={(x) => setV({ ...v, lng: x.target.value.trim() })} />}</FormField>
        </div>
        <FormField label="Sort order" hint="Lower numbers appear first." error={e("sortOrder")}>{({ id, invalid }) => <Input id={id} invalid={invalid} inputMode="numeric" value={v.sortOrder} onChange={(x) => setV({ ...v, sortOrder: x.target.value })} />}</FormField>
        <Switch checked={v.isActive} onChange={(isActive) => setV({ ...v, isActive })} label="We deliver here" description="Turn off to stop offering this locality without deleting it." />
      </div>
    </Modal>
  );
}

export function AreasTab() {
  const ls = useListState(["isActive", "city"], { limit: 20, defaultSort: { key: "sortOrder", order: "asc" } });
  const { url } = ls;
  const list = useAdminQuery<AreaList>(`areas?${ls.key}`, (s) => areasApi.list(ls.query, s));
  const [editing, setEditing] = useState<ServiceArea | "new" | null>(null);
  const [del, setDel] = useState<ServiceArea | null>(null);
  const toggle = useAdminMutation((a: ServiceArea) => areasApi.update(a.id, { isActive: !a.isActive }), { invalidate: ["areas"], successMessage: (_r, a) => (a.isActive ? "Area deactivated" : "Area activated") });
  const remove = useAdminMutation((a: ServiceArea) => areasApi.remove(a.id), { invalidate: ["areas"], successMessage: "Area deleted" });

  const filters = useMemo<FilterDef[]>(
    () => [{ type: "select", id: "city", label: "City", options: (list.data?.cities ?? []).map((c) => ({ value: c.city, label: `${c.city} (${c.count})` })), allLabel: "All cities" }, ACTIVE_FILTER],
    [list.data?.cities],
  );
  const columns = useMemo<Column<ServiceArea>[]>(
    () => [
      { id: "locality", header: "Locality", sortable: true, locked: true, mobile: "title", cell: (a) => <b className="font-semibold">{a.locality}</b> },
      { id: "city", header: "City", sortable: true, cell: (a) => <span>{a.city}<span className="text-[#8A9791]">, {a.state}</span></span> },
      { id: "pincode", header: "PIN", sortable: true, cell: (a) => <span className="tabular-nums">{a.pincode}</span> },
      { id: "status", header: "Status", cell: (a) => <StatusBadge status={a.isActive ? "ACTIVE" : "INACTIVE"} /> },
      { id: "sortOrder", header: "Order", sortable: true, align: "right", cell: (a) => <span className="tabular-nums">{a.sortOrder}</span> },
      { id: "createdAt", header: "Added", sortable: true, defaultHidden: true, cell: (a) => <DateTime value={a.createdAt} relative /> },
    ],
    [],
  );
  const rowActions = (a: ServiceArea): MenuItem[] => [
    { label: "Edit", icon: <Pencil />, perm: "ops:write", onClick: () => setEditing(a) },
    { label: a.isActive ? "Deactivate" : "Activate", icon: a.isActive ? <EyeOff /> : <Eye />, perm: "ops:write", onClick: () => void toggle.mutate(a) },
    { label: "Delete…", icon: <Trash2 />, perm: "ops:delete", tone: "danger", separator: true, onClick: () => setDel(a) },
  ];
  return (
    <div className="space-y-4">
      <FilterBar filters={filters} values={url.params} onChange={url.set} search={{ placeholder: "Search locality, city or PIN…" }} actions={<Button perm="ops:write" variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>New area</Button>} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(a) => a.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={ls.onPageChange}
        onPageSizeChange={ls.onPageSizeChange}
        sort={ls.sort}
        onSortChange={ls.onSortChange}
        onRowClick={setEditing}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/ops/areas", { ...ls.query, page: undefined, limit: undefined }, "service-areas.csv")}
        storageKey="areas"
        emptyTitle="No service areas match"
        emptyDescription="Customers can only order from localities listed here."
      />
      {editing && <AreaForm key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog open={!!del} onClose={() => setDel(null)} tone="danger" title={`Delete “${del?.locality}”?`} description="Customers in this locality will no longer be told we deliver there. Deactivate instead if you may re-enable it later." confirmLabel="Delete area" onConfirm={() => remove.mutateAsync(del!)} />
    </div>
  );
}

// ───────────────────────── Delivery partners ─────────────────────────
function PartnerForm({ item, onClose }: { item: DeliveryPartner | null; onClose: () => void }) {
  const [v, setV] = useState({ name: item?.name ?? "", phone: item?.phone ?? "", vehicle: item?.vehicleNumber ?? "", photo: item?.photoUrl ?? "", isActive: item?.isActive ?? true });
  const [touched, setTouched] = useState(false);
  const save = useAdminMutation((dto: Record<string, unknown>) => (item ? partnersApi.update(item.id, dto) : partnersApi.create(dto)), { successMessage: item ? "Saved" : "Delivery partner added", invalidate: ["partners"], onSuccess: onClose });
  const errs = {
    name: v.name.trim().length < 2 ? "At least 2 characters" : null,
    phone: /^[6-9]\d{9}$/.test(v.phone) ? null : "10-digit mobile number",
    photo: v.photo && !/^https?:\/\/\S+$/i.test(v.photo) ? "Must be an http(s) link" : null,
  };
  const bad = Object.values(errs).some(Boolean);
  const submit = () => {
    setTouched(true);
    if (bad) return;
    const dto: Record<string, unknown> = { name: v.name.trim(), phone: v.phone, isActive: v.isActive };
    if (item) { dto.vehicleNumber = v.vehicle.trim() || null; dto.photoUrl = v.photo || null; }
    else { if (v.vehicle.trim()) dto.vehicleNumber = v.vehicle.trim(); if (v.photo) dto.photoUrl = v.photo; }
    save.mutate(dto);
  };
  const e = (k: keyof typeof errs) => (touched ? errs[k] : null);
  return (
    <Modal open onClose={onClose} title={item ? "Edit delivery partner" : "New delivery partner"} footer={<><Button onClick={onClose}>Cancel</Button><Button variant="primary" loading={save.loading} onClick={submit}>{item ? "Save changes" : "Add partner"}</Button></>}>
      <div className="space-y-4">
        <FormField label="Name" error={e("name")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.name} maxLength={80} autoFocus onChange={(x) => setV({ ...v, name: x.target.value })} />}</FormField>
        <FormField label="Mobile number" error={e("phone")}>{({ id, invalid }) => <Input id={id} invalid={invalid} inputMode="numeric" maxLength={10} value={v.phone} onChange={(x) => setV({ ...v, phone: x.target.value.replace(/\D/g, "") })} />}</FormField>
        <FormField label="Vehicle number" hint="Optional">{({ id }) => <Input id={id} value={v.vehicle} maxLength={20} onChange={(x) => setV({ ...v, vehicle: x.target.value.toUpperCase() })} />}</FormField>
        <FormField label="Photo URL" hint="Optional" error={e("photo")}>{({ id, invalid }) => <Input id={id} invalid={invalid} value={v.photo} placeholder="https://…" onChange={(x) => setV({ ...v, photo: x.target.value.trim() })} />}</FormField>
        <Switch checked={v.isActive} onChange={(isActive) => setV({ ...v, isActive })} label="Available for assignment" description="Inactive partners cannot be assigned to new orders." />
      </div>
    </Modal>
  );
}

export function PartnersTab() {
  const ls = useListState(["isActive"], { limit: 20, defaultSort: { key: "createdAt", order: "desc" } });
  const { url } = ls;
  const list = useAdminQuery<Paged<DeliveryPartner>>(`partners?${ls.key}`, (s) => partnersApi.list(ls.query, s));
  const [editing, setEditing] = useState<DeliveryPartner | "new" | null>(null);
  const [del, setDel] = useState<DeliveryPartner | null>(null);
  const toggle = useAdminMutation((p: DeliveryPartner) => partnersApi.update(p.id, { isActive: !p.isActive }), { invalidate: ["partners"], successMessage: (_r, p) => (p.isActive ? "Partner deactivated" : "Partner activated") });
  const remove = useAdminMutation((p: DeliveryPartner) => partnersApi.remove(p.id), { invalidate: ["partners"], successMessage: "Partner deleted" });

  const columns = useMemo<Column<DeliveryPartner>[]>(
    () => [
      {
        id: "name", header: "Partner", sortable: true, locked: true, mobile: "title",
        cell: (p) => (
          <span className="flex items-center gap-3">
            {p.photoUrl ? <OptimizedImage src={p.photoUrl} alt="" className="h-8 w-8 shrink-0 rounded-full bg-[#EEF2F0] object-cover" loading="lazy" /> : <span className="h-8 w-8 shrink-0 rounded-full bg-[#EEF2F0]" />}
            <b className="font-semibold">{p.name}</b>
          </span>
        ),
      },
      { id: "phone", header: "Phone", cell: (p) => <a href={`tel:${p.phone}`} onClick={(e) => e.stopPropagation()} className="tabular-nums hover:text-[#12865F]">{p.phone}</a> },
      { id: "vehicle", header: "Vehicle", cell: (p) => p.vehicleNumber || <span className="text-[#8A9791]">—</span> },
      { id: "orders", header: "Orders", align: "right", cell: (p) => <span className="tabular-nums">{p.ordersCount}</span> },
      { id: "status", header: "Status", cell: (p) => <StatusBadge status={p.isActive ? "ACTIVE" : "INACTIVE"} /> },
      { id: "createdAt", header: "Added", sortable: true, cell: (p) => <DateTime value={p.createdAt} relative /> },
    ],
    [],
  );
  const rowActions = (p: DeliveryPartner): MenuItem[] => [
    { label: "Edit", icon: <Pencil />, perm: "ops:write", onClick: () => setEditing(p) },
    { label: p.isActive ? "Deactivate" : "Activate", icon: p.isActive ? <EyeOff /> : <Eye />, perm: "ops:write", onClick: () => void toggle.mutate(p) },
    { label: "Delete…", icon: <Trash2 />, perm: "ops:delete", tone: "danger", separator: true, onClick: () => setDel(p) },
  ];
  const inUse = (del?.ordersCount ?? 0) > 0;
  return (
    <div className="space-y-4">
      <FilterBar filters={[ACTIVE_FILTER]} values={url.params} onChange={url.set} search={{ placeholder: "Search name, phone or vehicle…" }} actions={<Button perm="ops:write" variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setEditing("new")}>New partner</Button>} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(p) => p.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={ls.onPageChange}
        onPageSizeChange={ls.onPageSizeChange}
        sort={ls.sort}
        onSortChange={ls.onSortChange}
        onRowClick={setEditing}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/ops/delivery-partners", { ...ls.query, page: undefined, limit: undefined }, "delivery-partners.csv")}
        storageKey="partners"
        emptyTitle="No delivery partners yet"
        emptyDescription="Add riders here, then assign them from an order."
      />
      {editing && <PartnerForm key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      <ConfirmDialog
        open={!!del}
        onClose={() => setDel(null)}
        tone={inUse ? "default" : "danger"}
        title={inUse ? `${del?.name} has order history` : `Delete ${del?.name}?`}
        description={inUse ? `Linked to ${del?.ordersCount} order${del?.ordersCount === 1 ? "" : "s"}, so it cannot be deleted. Deactivate instead.` : "This partner has no orders and will be removed permanently."}
        confirmLabel={inUse ? "Deactivate instead" : "Delete partner"}
        onConfirm={() => (inUse ? toggle.mutateAsync(del!) : remove.mutateAsync(del!))}
      />
    </div>
  );
}
