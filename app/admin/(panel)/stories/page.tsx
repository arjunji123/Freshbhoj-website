"use client";

import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { useCallback, useMemo, useState } from "react";
import { ExternalLink, Image as ImageIcon, MoreHorizontal, Trash2, Video, XCircle } from "lucide-react";
import { adminDownload, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { contentApi, type StoryDetail, type StoryRow } from "../../../../lib/admin/api/content";
import { formatNumber } from "../../../../lib/admin/format";
import { Button, Card, ConfirmDialog, DataTable, DateTime, Drawer, ErrorState, FilterBar, KeyValueGrid, MenuList, PageHeader, Popover, StatusBadge, type Column, type FilterDef, type MenuItem } from "../../_ui";
import { Callout, DrawerSkeleton, MiniStat, MiniStatGrid, Section } from "../../_ui/detail";
import { EntityActivity } from "../../_ui/EntityActivity";
import { StatTabs } from "../../_ui/StatTabs";
import { KitchenPicker, TextFilter, kitchenChipLabel } from "../../_ui/filters";
import { KitchenLink, MealLink } from "../../_ui/links";
import { MediaPreview, Thumb } from "../../_ui/media";

const STATE_BADGE = {
  active: <StatusBadge status="ACTIVE" label="Live" />,
  expired: <StatusBadge status="EXPIRED" />,
  removed: <StatusBadge status="REMOVED" />,
} as const;

const FILTERS: FilterDef[] = [
  { type: "custom", id: "kitchenId", label: "Kitchen", chip: kitchenChipLabel, render: (p) => <KitchenPicker {...p} /> },
  { type: "select", id: "state", label: "State", options: [{ value: "active", label: "Live" }, { value: "expired", label: "Expired" }, { value: "removed", label: "Removed" }] },
  { type: "custom", id: "city", label: "City", render: (p) => <TextFilter {...p} placeholder="City" /> },
  { type: "dateRange", label: "Created" },
];

type Act = { kind: "remove" | "delete"; s: StoryRow };

export default function StoriesPage() {
  const ls = useListState(["kitchenId", "state", "city"], { limit: 20 });
  const { url, openId, setOpen } = ls;
  const list = useAdminQuery<Paged<StoryRow>>(`stories?${ls.key}`, (signal) => contentApi.stories(ls.query, signal));
  const [act, setAct] = useState<Act | null>(null);
  const { can } = useAdminAuth();
  const canHide = can("moderation:hide");
  const canDelete = can("moderation:delete");

  const remove = useAdminMutation((v: { s: StoryRow; reason: string }) => contentApi.removeStory(v.s.id, v.reason), { successMessage: "Story taken down", invalidate: ["stories"] });
  const del = useAdminMutation((s: StoryRow) => contentApi.deleteStory(s.id), {
    successMessage: "Story deleted",
    invalidate: ["stories", "kitchens"],
    onSuccess: (_r, row) => openId === row.id && setOpen(null),
  });

  const menu = useCallback(
    (s: StoryRow, extra: MenuItem[] = []): MenuItem[] => [
      ...extra,
      { label: "Take down…", icon: <XCircle />, hidden: !canHide || !s.isActive, separator: extra.length > 0, onClick: () => setAct({ kind: "remove", s }) },
      { label: "Delete permanently…", icon: <Trash2 />, tone: "danger", hidden: !canDelete, separator: true, onClick: () => setAct({ kind: "delete", s }) },
    ],
    [canHide, canDelete],
  );

  const columns = useMemo<Column<StoryRow>[]>(
    () => [
      {
        id: "caption",
        header: "Story",
        locked: true,
        width: "280px",
        cell: (s) => (
          <div className="flex min-w-0 items-center gap-3">
            <Thumb src={s.thumbnailUrl ?? (s.mediaType === "IMAGE" ? s.mediaUrl : null)} size={44} fallback={s.mediaType === "VIDEO" ? <Video className="h-5 w-5" /> : <ImageIcon className="h-5 w-5" />} />
            <div className="min-w-0">
              <div className="truncate font-semibold text-[#0F1F1A]">{s.caption || <span className="font-normal text-[#8A9791]">No caption</span>}</div>
              <div className="text-[12px] font-normal text-[#6B7A74]">{s.mediaType === "VIDEO" ? "Video" : "Photo"}{s.durationSec ? ` · ${s.durationSec}s` : ""}</div>
            </div>
          </div>
        ),
      },
      { id: "kitchen", header: "Kitchen", cell: (s) => <KitchenLink id={s.kitchen.id}>{s.kitchen.name}</KitchenLink> },
      { id: "city", header: "City", cell: (s) => s.city ?? <span className="text-[#8A9791]">—</span> },
      { id: "state", header: "State", cell: (s) => STATE_BADGE[s.state] },
      { id: "viewCount", header: "Views", sortable: true, align: "right", cell: (s) => formatNumber(s.viewCount) },
      { id: "likeCount", header: "Likes", sortable: true, align: "right", cell: (s) => formatNumber(s.likeCount) },
      { id: "expiresAt", header: "Expires", sortable: true, cell: (s) => <DateTime value={s.expiresAt} relative /> },
      { id: "createdAt", header: "Posted", sortable: true, cell: (s) => <DateTime value={s.createdAt} relative /> },
    ],
    [],
  );
  const rowActions = useCallback((s: StoryRow) => menu(s, [{ label: "Open details", icon: <ExternalLink />, onClick: () => setOpen(s.id) }]), [menu, setOpen]);

  const view = url.get("state") || "all";
  const tabs = [
    { id: "all", label: "All stories" },
    { id: "active", label: "Live" },
    { id: "expired", label: "Expired" },
    { id: "removed", label: "Removed" },
  ];

  return (
    <>
      <PageHeader title="Stories" description="24-hour stories from kitchens. Take down anything that should not be live." />
      <StatTabs items={tabs} value={view} onChange={(id) => url.set({ state: id === "all" ? null : id })} />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search caption or kitchen…" }} />
      <DataTable
        columns={columns}
        rows={list.data?.items}
        rowKey={(s) => s.id}
        loading={list.isLoading}
        fetching={list.isFetching}
        error={list.error}
        onRetry={list.refetch}
        meta={list.data?.meta}
        onPageChange={ls.onPageChange}
        onPageSizeChange={ls.onPageSizeChange}
        sort={ls.sort}
        onSortChange={ls.onSortChange}
        onRowClick={(s) => setOpen(s.id)}
        rowActions={rowActions}
        onExport={() => adminDownload("/admin/content/stories", ls.query, "stories.csv")}
        emptyTitle="No stories match"
        emptyDescription="Try another filter or search."
        storageKey="stories"
      />
      <StoryDrawer id={openId} onClose={() => setOpen(null)} menu={menu} />
      <ConfirmDialog
        open={act?.kind === "remove"}
        onClose={() => setAct(null)}
        tone="danger"
        title="Take this story down?"
        description="It disappears from the app straight away. The record is kept."
        confirmLabel="Take down"
        reason="required"
        reasonMinLength={3}
        onConfirm={(reason) => remove.mutateAsync({ s: act!.s, reason: reason ?? "" })}
      />
      <ConfirmDialog
        open={act?.kind === "delete"}
        onClose={() => setAct(null)}
        tone="danger"
        title="Delete this story permanently?"
        description="The story with its views and likes is erased. This cannot be undone. Taking it down is usually enough."
        confirmLabel="Delete story"
        requirePhrase="DELETE"
        onConfirm={() => del.mutateAsync(act!.s)}
      />
    </>
  );
}

function StoryDrawer({ id, onClose, menu }: { id: string | null; onClose: () => void; menu: (s: StoryRow) => MenuItem[] }) {
  const q = useAdminQuery<StoryDetail>(id ? `stories/detail/${id}` : null, (signal) => contentApi.story(id!, signal), { staleTime: 5_000 });
  const d = q.data && q.data.id === id ? q.data : undefined;
  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="lg"
      title={d?.caption ? (d.caption.length > 48 ? `${d.caption.slice(0, 48)}…` : d.caption) : "Story"}
      description={d?.kitchen.name}
      headerExtra={
        d && (
          <Popover
            label="Story actions"
            width={230}
            trigger={({ toggle, ref, props }) => (
              <Button ref={ref} size="sm" variant="secondary" onClick={toggle} rightIcon={<MoreHorizontal className="h-4 w-4" />} {...props}>
                Actions
              </Button>
            )}
          >
            {(close) => <MenuList close={close} items={menu(d)} />}
          </Popover>
        )
      }
    >
      {q.error && !d ? (
        <ErrorState message={q.error.message} onRetry={q.refetch} />
      ) : !d ? (
        <DrawerSkeleton />
      ) : (
        <div className="space-y-4">
          <div>{STATE_BADGE[d.state]}</div>
          {d.state === "removed" && <Callout tone="danger" title="This story was taken down">It is no longer visible in the app.</Callout>}
          <MediaPreview type={d.mediaType === "VIDEO" ? "video" : "image"} src={d.mediaUrl} poster={d.thumbnailUrl} />
          <MiniStatGrid>
            <MiniStat label="Views" value={formatNumber(d.viewCount)} />
            <MiniStat label="Likes" value={formatNumber(d.likeCount)} />
            <MiniStat label="Shares" value={formatNumber(d.shareCount)} />
            <MiniStat label="Orders from story" value={d.attributedOrders} />
          </MiniStatGrid>
          <Section title="Details">
            <KeyValueGrid
              items={[
                { label: "Kitchen", value: <KitchenLink id={d.kitchen.id}>{d.kitchen.name}</KitchenLink> },
                { label: "City", value: d.city },
                { label: "Dish", value: d.meal ? <MealLink id={d.meal.id}>{d.meal.name}</MealLink> : null },
                { label: "Duration", value: d.durationSec ? `${d.durationSec}s` : null },
                { label: "Caption", value: d.caption, wide: true },
                { label: "Posted", value: <DateTime value={d.createdAt} /> },
                { label: "Expires", value: <DateTime value={d.expiresAt} /> },
              ]}
            />
          </Section>
          <Card title="Admin actions on this story">
            <EntityActivity entityId={d.id} cacheKey="stories" />
          </Card>
        </div>
      )}
    </Drawer>
  );
}
