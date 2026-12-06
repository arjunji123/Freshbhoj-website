"use client";

import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { useCallback, useMemo, useState } from "react";
import { Eye, EyeOff, ExternalLink, Film, Trash2 } from "lucide-react";
import { adminDownload, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { contentApi, type ReelRow } from "../../../../lib/admin/api/content";
import { formatNumber } from "../../../../lib/admin/format";
import { ConfirmDialog, DataTable, DateTime, FilterBar, PageHeader, type Column, type FilterDef, type MenuItem } from "../../_ui";
import { StatTabs } from "../../_ui/StatTabs";
import { KitchenPicker, kitchenChipLabel } from "../../_ui/filters";
import { KitchenLink } from "../../_ui/links";
import { Thumb } from "../../_ui/media";
import { ReelDrawer, reelStatusBadges } from "./ReelDrawer";

const YES_NO = [
  { value: "true", label: "Yes" },
  { value: "false", label: "No" },
];
const FILTERS: FilterDef[] = [
  { type: "custom", id: "kitchenId", label: "Kitchen", chip: kitchenChipLabel, render: (p) => <KitchenPicker {...p} /> },
  { type: "select", id: "status", label: "Status", options: [{ value: "PUBLISHED", label: "Published" }, { value: "DRAFT", label: "Draft" }, { value: "ARCHIVED", label: "Archived" }] },
  { type: "select", id: "hidden", label: "Moderation", options: [{ value: "true", label: "Hidden by you" }, { value: "false", label: "Not hidden" }], allLabel: "Moderation: any" },
  { type: "select", id: "paused", label: "Paused", options: YES_NO, allLabel: "Paused: any" },
  { type: "select", id: "sponsored", label: "Sponsored", options: YES_NO, allLabel: "Sponsored: any" },
  { type: "dateRange", label: "Created" },
];

type Act = { kind: "hide" | "delete"; r: ReelRow };

export default function ReelsPage() {
  const ls = useListState(["kitchenId", "status", "hidden", "paused", "sponsored"], { limit: 20 });
  const { url, openId, setOpen } = ls;
  const list = useAdminQuery<Paged<ReelRow>>(`reels?${ls.key}`, (signal) => contentApi.reels(ls.query, signal));
  const [act, setAct] = useState<Act | null>(null);
  const { can } = useAdminAuth();
  const canHide = can("moderation:hide");
  const canDelete = can("moderation:delete");

  const hide = useAdminMutation((v: { r: ReelRow; hidden: boolean; reason?: string }) => contentApi.hideReel(v.r.id, v.hidden, v.reason), {
    successMessage: (_r, v) => (v.hidden ? "Reel hidden from customers" : "Reel is live again"),
    invalidate: ["reels"],
  });
  const del = useAdminMutation((r: ReelRow) => contentApi.deleteReel(r.id), {
    successMessage: "Reel deleted",
    invalidate: ["reels", "kitchens"],
    onSuccess: (_r, row) => openId === row.id && setOpen(null),
  });

  const menu = useCallback(
    (r: ReelRow, extra: MenuItem[] = []): MenuItem[] => [
      ...extra,
      { label: "Hide from customers…", icon: <EyeOff />, hidden: !canHide || r.hidden || r.status !== "PUBLISHED", separator: extra.length > 0, onClick: () => setAct({ kind: "hide", r }) },
      { label: "Unhide reel", icon: <Eye />, hidden: !canHide || !r.hidden, separator: extra.length > 0, onClick: () => hide.mutate({ r, hidden: false }) },
      { label: "Delete permanently…", icon: <Trash2 />, tone: "danger", hidden: !canDelete, separator: true, onClick: () => setAct({ kind: "delete", r }) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hide.mutate, canHide, canDelete],
  );

  const columns = useMemo<Column<ReelRow>[]>(
    () => [
      {
        id: "caption",
        header: "Reel",
        locked: true,
        width: "300px",
        cell: (r) => (
          <div className="flex min-w-0 items-center gap-3">
            <Thumb src={r.thumbnailUrl} size={44} fallback={<Film className="h-5 w-5" />} />
            <div className="min-w-0">
              <div className="truncate font-semibold text-[#0F1F1A]">{r.caption || <span className="font-normal text-[#8A9791]">No caption</span>}</div>
              <div className="truncate text-[12px] font-normal text-[#6B7A74]">{r.hashtags.length ? r.hashtags.slice(0, 3).map((h) => `#${h}`).join(" ") : r.durationSec ? `${r.durationSec}s` : "—"}</div>
            </div>
          </div>
        ),
      },
      { id: "kitchen", header: "Kitchen", cell: (r) => <KitchenLink id={r.kitchen.id}>{r.kitchen.name}</KitchenLink> },
      { id: "status", header: "Status", cell: (r) => reelStatusBadges(r) },
      { id: "viewCount", header: "Views", sortable: true, align: "right", cell: (r) => formatNumber(r.viewCount) },
      { id: "likeCount", header: "Likes", sortable: true, align: "right", cell: (r) => formatNumber(r.likeCount) },
      { id: "commentCount", header: "Comments", sortable: true, align: "right", defaultHidden: true, cell: (r) => formatNumber(r.commentCount) },
      { id: "shareCount", header: "Shares", sortable: true, align: "right", defaultHidden: true, cell: (r) => formatNumber(r.shareCount) },
      { id: "publishedAt", header: "Published", sortable: true, cell: (r) => (r.publishedAt ? <DateTime value={r.publishedAt} relative /> : <span className="text-[#8A9791]">—</span>) },
      { id: "createdAt", header: "Created", sortable: true, defaultHidden: true, cell: (r) => <DateTime value={r.createdAt} relative /> },
    ],
    [],
  );
  const rowActions = useCallback((r: ReelRow) => menu(r, [{ label: "Open details", icon: <ExternalLink />, onClick: () => setOpen(r.id) }]), [menu, setOpen]);

  const view = url.get("hidden") === "true" ? "hidden" : url.get("status") === "PUBLISHED" ? "live" : url.get("sponsored") === "true" ? "sponsored" : "all";
  const pick = (id: string) => url.set({ hidden: id === "hidden" ? "true" : null, status: id === "live" ? "PUBLISHED" : null, sponsored: id === "sponsored" ? "true" : null });
  const tabs = [
    { id: "all", label: "All reels" },
    { id: "live", label: "Published" },
    { id: "hidden", label: "Hidden" },
    { id: "sponsored", label: "Sponsored" },
  ];

  return (
    <>
      <PageHeader title="Reels" description="Short videos from kitchens. Hide anything that breaks the rules, delete as a last resort." />
      <StatTabs items={tabs} value={view} onChange={pick} />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search caption, #hashtag or kitchen…" }} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(r) => r.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={ls.onPageChange}
        onPageSizeChange={ls.onPageSizeChange}
        sort={ls.sort}
        onSortChange={ls.onSortChange}
        onRowClick={(r) => setOpen(r.id)}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/content/reels", ls.query, "reels.csv")}
        emptyTitle="No reels match"
        emptyDescription="Try another filter or search."
        storageKey="reels"
      />
      <ReelDrawer id={openId} onClose={() => setOpen(null)} menu={menu} />
      <ConfirmDialog
        open={act?.kind === "hide"}
        onClose={() => setAct(null)}
        tone="danger"
        title="Hide this reel?"
        description="It disappears from the app and the kitchen cannot resume it. You can unhide it later."
        confirmLabel="Hide reel"
        reason="required"
        reasonMinLength={3}
        onConfirm={(reason) => hide.mutateAsync({ r: act!.r, hidden: true, reason })}
      />
      <ConfirmDialog
        open={act?.kind === "delete"}
        onClose={() => setAct(null)}
        tone="danger"
        title="Delete this reel permanently?"
        description="The reel, its likes, comments and saves are erased. This cannot be undone. Prefer hiding it unless it must go for good."
        confirmLabel="Delete reel"
        requirePhrase="DELETE"
        onConfirm={() => del.mutateAsync(act!.r)}
      />
    </>
  );
}
