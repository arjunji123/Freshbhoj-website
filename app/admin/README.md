# Owner admin panel (`/admin`)

Light dashboard UI for the FreshBhoj owner. Private: `noindex`, disallowed in `robots.txt`, excluded from the sitemap, and the marketing
navbar, splash and Bhoju bubble are not shown here. Admin code only loads under `/admin/**`.

## Layout of the code
- `app/admin/layout.tsx` providers (auth + toasts) and `admin.css` (tokens, animations). `login/` is the only public page.
- `app/admin/(panel)/**` every authenticated page (guard `RequireAdmin` + `AdminShell` live in `(panel)/layout.tsx`).
  A section agent replaces `(panel)/<section>/page.tsx` (currently a "Coming together" placeholder). Overview is `(panel)/page.tsx`.
- `app/admin/_ui/**` UI kit (import from `"../_ui"`, barrel `index.ts`). Nav is ONE file: `_ui/adminNav.ts`.
- `lib/admin/adminApi.ts` fetch client: `adminGet/Post/Patch/Put/Delete(path, ...)`, `adminDownload(path, params, filename)` (CSV),
  `AdminApiError` (`status`, `code`, `retryAfterSeconds`), `Paged<T>`. Unwraps the `{ data }` envelope, adds the bearer token, a 401 clears the
  token and redirects to `/admin/login?next=`.
- `lib/admin/useAdminQuery.ts` `useAdminQuery(key, (signal) => fetch)` -> `{ data, error, isLoading, isFetching, isPlaceholder, refetch, mutate }`
  (cache, stale-while-revalidate, keeps previous data on key change, aborts stale requests). `useAdminMutation(fn, { successMessage, invalidate: ["kitchens"], onSuccess })`
  -> `{ mutate, mutateAsync, loading, error }` (toasts included). `useDebouncedValue`. `adminCache.invalidate(prefix)`.
- `lib/admin/useUrlState.ts` `useUrlState({ limit: 20 })` -> `{ params, get, getNumber, getList, set(patch, { push }), reset }`. Filters/page/sort live in the URL; `set` resets `page` unless you pass it.
- `lib/admin/format.ts` `formatMoney` (INR), `formatDateTime`/`formatDate`/`formatRelative` (IST), `istDateString`.
- `useAdminQuery` keys must contain every input that changes the result (use the query object).
- Pages that read the URL need no extra Suspense (the panel layout has one).

## UI kit cheat sheet
`PageHeader{title,description,actions}` `Card{title,actions,padded}` `StatCard{label,value,delta,invertDelta,spark,icon,loading}`
`DataTable{columns,rows,rowKey,loading,fetching,error,onRetry,meta,onPageChange,onPageSizeChange,sort,onSortChange,onRowClick,rowActions,selectable,selected,onSelectedChange,bulkActions,onExport,toolbar,storageKey}`
(wrap `columns` and `rowActions` in `useMemo`/`useCallback` so rows stay memoised; <768px it renders cards; `Column{id,header,cell,sortable,align,defaultHidden,mobile:"title"|"hide"}`)
`FilterBar{filters,values,onChange,search,actions}` with `FilterDef` = `select | multi | dateRange` (dates are `from`/`to`, `YYYY-MM-DD` IST)
`StatusBadge{status}` `Drawer{open,onClose,title,width}` `Modal` `BottomSheet` `ConfirmDialog{onConfirm(reason),tone,requirePhrase,reason:true|"required"}`
`FormField{label,hint,error}` + `Input` `Select` `Textarea` `Switch` `Checkbox` `Button{variant,size,loading,href}` `IconButton` `ActionMenu` `Tabs`
`KeyValueGrid` `Timeline` `EmptyState` `ErrorState` `Skeleton` `Money` `DateTime` `Toast` (`useToast()`), charts `LineChart AreaChart BarChart DonutChart Sparkline`
(rows `{ x: "1 Dec", revenue: 123 }`, `series=[{ key, label }]`).

## Example list page (copy this)
```tsx
"use client";
import { useMemo, useState } from "react";
import { Ban, Eye } from "lucide-react";
import { adminDownload, adminGet, adminPost, type Paged } from "../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../lib/admin/useUrlState";
import { ConfirmDialog, DataTable, DateTime, Drawer, FilterBar, KeyValueGrid, Money, PageHeader, StatusBadge, type Column, type FilterDef } from "../_ui";

interface Kitchen { id: string; name: string; status: string; revenue: number; createdAt: string }
const FILTERS: FilterDef[] = [
  { type: "select", id: "status", label: "Status", options: [{ value: "ACTIVE", label: "Active" }, { value: "SUSPENDED", label: "Suspended" }] },
  { type: "dateRange", label: "Created" },
];
export default function KitchensPage() {
  const url = useUrlState({ limit: 20 });
  const query = { ...url.params, page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = url.get("sort") ? { key: url.get("sort"), order: (url.get("order") || "asc") as "asc" | "desc" } : null;
  const q = useAdminQuery<Paged<Kitchen>>(`kitchens?${JSON.stringify(query)}`, (signal) => adminGet("/admin/kitchens", query, { signal }));
  const [open, setOpen] = useState<Kitchen | null>(null);
  const [ban, setBan] = useState<Kitchen | null>(null);
  const suspend = useAdminMutation((vars: { k: Kitchen; reason?: string }) => adminPost(`/admin/kitchens/${vars.k.id}/suspend`, { reason: vars.reason }), { successMessage: "Kitchen suspended", invalidate: ["kitchens"] });
  const columns = useMemo<Column<Kitchen>[]>(() => [
    { id: "name", header: "Kitchen", sortable: true, cell: (k) => <b>{k.name}</b> },
    { id: "status", header: "Status", cell: (k) => <StatusBadge status={k.status} /> },
    { id: "revenue", header: "Revenue", align: "right", cell: (k) => <Money value={k.revenue} /> },
    { id: "createdAt", header: "Created", sortable: true, cell: (k) => <DateTime value={k.createdAt} relative /> },
  ], []);
  const actions = useMemo(() => (k: Kitchen) => [{ label: "View", icon: <Eye />, onClick: () => setOpen(k) }, { label: "Suspend", icon: <Ban />, tone: "danger" as const, separator: true, onClick: () => setBan(k) }], []);
  return (<>
    <PageHeader title="Kitchens" description="Review and manage kitchen partners." />
    <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search kitchens…" }} />
    <DataTable columns={columns} rows={q.data?.items} rowKey={(k) => k.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
      meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
      sort={sort} onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })} onRowClick={setOpen} rowActions={actions}
      onExport={() => adminDownload("/admin/kitchens", query, "kitchens.csv")} storageKey="kitchens" />
    <Drawer open={!!open} onClose={() => setOpen(null)} title={open?.name}>
      {open && <KeyValueGrid items={[{ label: "Status", value: <StatusBadge status={open.status} /> }, { label: "Revenue", value: <Money value={open.revenue} /> }]} />}
    </Drawer>
    <ConfirmDialog open={!!ban} onClose={() => setBan(null)} tone="danger" title={`Suspend ${ban?.name}?`} confirmLabel="Suspend" requirePhrase="SUSPEND" reason="required"
      onConfirm={(reason) => suspend.mutateAsync({ k: ban!, reason })} />
  </>);
}
```

## Table fit and Settings tabs by role
- `DataTable` never scrolls sideways when it can avoid it: after layout it drops the least important column until the table fits (secondary columns first, right to left; the first column, `locked`/`keep` columns and meaning-carrying headers such as Status / Total / Amount are kept; mark a column `secondary` or `keep: false` to change that). Dropped columns come back in the **Columns** menu ("Some columns are hidden to fit your screen"): ticking one pins it (persisted in localStorage next to the hidden-columns choice under `fb_admin_cols_*`) and the table drops something else instead. The sticky actions column always stays. `e2e/perf/admin-tables.mjs 1280 1536` checks every table with bounding boxes.
- Settings shows only the tabs the role can WRITE (`config:write` General, `platform:write` App availability + Legal, `content:write` FAQs, `catalog:write` Categories, `ops:write` Areas + Delivery partners); System health is informational and always listed. An unknown or hidden `?tab=` falls back to the first allowed tab. A role with nothing to edit gets a plain-text read-only summary of the configuration (no disabled inputs) above System health.

## Platform controls (Settings tabs, Reports)
- Settings > **App availability**: maintenance switch + message + optional scheduled end, per-platform min/latest version, FORCE vs SOFT, store URLs (`PUT /admin/platform/app-availability`). Public status: `GET /config/app-status`. Customer and partner areas are wrapped by `lib/MaintenanceGate.tsx` (fails open; marketing site and /admin are never blocked).
- Settings > **Legal text**: markdown editor with preview, last 20 versions + restore, reset to built-in. `/terms-of-service`, `/privacy-policy`, `/refund-policy` are server-rendered (revalidate 300s) and use the edited text when present; markdown is rendered by `lib/markdown.tsx` (React elements only, no raw HTML, links limited to http(s)/mailto/tel//path).
- Settings > General: **Platform commission (%)** (0-50). Kitchen drawer > Edit: per-kitchen override. New orders only; orders keep the % they were created with.
- **Reports** (`/admin/reports`): date range + city, KPI cards, 8 reports, CSV per report (`/admin/reports/:type?format=csv`, 10k cap).
- Order drawer Refund: wallet credit or "mark refund owed" (no gateway) for manual payback.

## Roles, Staff and the new pages
- `useAdminAuth()` exposes `me` (name, role, permissions) and `can("resource:action")`. Nav items in `_ui/adminNav.ts` carry a `perm`; the shell hides what a role cannot read and shows a `NoAccess` view on direct URLs. Declare a control's permission ONCE, typed from `lib/admin/permissions.ts` (same names as the backend matrix): `<Button perm="content:write">` (hidden; `permMode="disable"` for disabled + tooltip), `<IconButton perm>`, `<Switch perm>` (disabled + tooltip), `MenuItem.perm` (ActionMenu/DataTable drop items the role cannot use and render no "⋯" at all when nothing is left; `ActionsPopover` does the same for drawer headers), `<Can perm>` for blocks, `<PermFieldset perm>` to disable a form, `<ReadOnlyNotice>` for pure composer pages. Empty drawer footers and callout action bars collapse by themselves (`empty:hidden`). `e2e/specs/admin-role-ui.spec.ts` checks every page per role. The server is the real gate: any 403 shows its message as a toast (`isForbidden` in `adminApi.ts`).
- Pages: `bhojai/` (read-only conversation viewer), `ledger/`, `security/` (OTP logs, sessions, force logout), `staff/` (owner only; the access code appears once in a modal), `account/` (My account, reached from the account menu).
- `users/UserLedger.tsx` is the paged wallet/coins ledger used in the user drawer. Customer reasons are labelled by `reasonLabel` in `lib/admin/api/ledger.ts`.
- Revenue/GMV in the UI never includes tips: Tips are a separate KPI/column labelled "Tips (pass-through to kitchens)" (dashboard, payments, reports, order drawer). See the backend admin README for the definitions.
