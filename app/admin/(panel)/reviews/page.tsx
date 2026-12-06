"use client";

import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { useCallback, useMemo, useState } from "react";
import { BadgeCheck, Eye, EyeOff, ExternalLink, MoreHorizontal, ThumbsUp, Trash2, X } from "lucide-react";
import { adminDownload, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useListState } from "../../../../lib/admin/useListState";
import { contentApi, type KitchenRating, type ReviewDetail, type ReviewRow } from "../../../../lib/admin/api/content";
import { prettyPhone } from "../../../../lib/admin/text";
import { Button, Card, ConfirmDialog, DataTable, DateTime, Drawer, ErrorState, FilterBar, KeyValueGrid, MenuList, Money, PageHeader, Popover, StatusBadge, type Column, type FilterDef, type MenuItem } from "../../_ui";
import { Callout, DrawerSkeleton, Section } from "../../_ui/detail";
import { EntityActivity } from "../../_ui/EntityActivity";
import { StatTabs } from "../../_ui/StatTabs";
import { KitchenPicker, kitchenChipLabel } from "../../_ui/filters";
import { KitchenLink, MealLink, UserLink } from "../../_ui/links";
import { Rating } from "../../_ui/media";

const FILTERS: FilterDef[] = [
  { type: "custom", id: "kitchenId", label: "Kitchen", chip: kitchenChipLabel, render: (p) => <KitchenPicker {...p} /> },
  { type: "select", id: "rating", label: "Rating", options: [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n > 1 ? "s" : ""}` })), allLabel: "Any rating" },
  { type: "select", id: "hidden", label: "Visibility", options: [{ value: "false", label: "Visible" }, { value: "true", label: "Hidden" }], allLabel: "Visibility: any" },
  { type: "dateRange", label: "Posted" },
];

type Act = { kind: "hide" | "delete"; r: ReviewRow };
const ratingNote = (name: string, kr: KitchenRating | null | undefined) => (kr ? ` ${name} is now rated ${kr.ratingCount ? kr.rating.toFixed(1) : "–"} from ${kr.ratingCount} rating${kr.ratingCount === 1 ? "" : "s"}.` : "");

export default function ReviewsPage() {
  const ls = useListState(["kitchenId", "rating", "hidden", "mealId", "userId"], { limit: 20 });
  const { url, openId, setOpen } = ls;
  const list = useAdminQuery<Paged<ReviewRow>>(`reviews?${ls.key}`, (signal) => contentApi.reviews(ls.query, signal));
  const [act, setAct] = useState<Act | null>(null);
  const { can } = useAdminAuth();
  const canHide = can("moderation:hide");
  const canDelete = can("moderation:delete");

  const hide = useAdminMutation((v: { r: ReviewRow; hidden: boolean; reason?: string }) => contentApi.hideReview(v.r.id, v.hidden, v.reason), {
    successMessage: (res, v) => `${v.hidden ? "Review hidden." : "Review visible again."}${ratingNote(v.r.kitchen.name, res.kitchenRating)}`,
    invalidate: ["reviews", "kitchens", "meals"],
  });
  const del = useAdminMutation((v: { r: ReviewRow; reason?: string }) => contentApi.deleteReview(v.r.id, v.reason), {
    successMessage: (res, v) => `Review deleted.${ratingNote(v.r.kitchen.name, res.kitchenRating)}`,
    invalidate: ["reviews", "kitchens", "meals"],
    onSuccess: (_r, v) => openId === v.r.id && setOpen(null),
  });

  const menu = useCallback(
    (r: ReviewRow, extra: MenuItem[] = []): MenuItem[] => [
      ...extra,
      { label: "Hide review…", icon: <EyeOff />, hidden: !canHide || r.isHidden, separator: extra.length > 0, onClick: () => setAct({ kind: "hide", r }) },
      { label: "Unhide review", icon: <Eye />, hidden: !canHide || !r.isHidden, separator: extra.length > 0, onClick: () => hide.mutate({ r, hidden: false }) },
      { label: "Delete permanently…", icon: <Trash2 />, tone: "danger", hidden: !canDelete, separator: true, onClick: () => setAct({ kind: "delete", r }) },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [hide.mutate, canHide, canDelete],
  );

  const columns = useMemo<Column<ReviewRow>[]>(
    () => [
      {
        id: "rating",
        header: "Review",
        sortable: true,
        locked: true,
        width: "340px",
        cell: (r) => (
          <div className="min-w-0 max-w-[360px]">
            <div className="flex items-center gap-2">
              <Rating stars value={r.rating} />
              {r.isVerified && <BadgeCheck className="h-4 w-4 text-[#12865F]" aria-label="Verified purchase" />}
            </div>
            <p className="mt-0.5 line-clamp-2 whitespace-normal text-[13px] font-normal text-[#3D4D47]">{r.comment || <span className="text-[#8A9791]">No comment</span>}</p>
          </div>
        ),
      },
      { id: "customer", header: "Customer", cell: (r) => (<div className="min-w-0"><UserLink id={r.user.id}>{r.user.fullName || "Unnamed"}</UserLink><div className="text-[12px] text-[#6B7A74]">{prettyPhone(r.user.phone)}</div></div>) },
      { id: "kitchen", header: "Kitchen", cell: (r) => <KitchenLink id={r.kitchen.id}>{r.kitchen.name}</KitchenLink> },
      { id: "meal", header: "Dish", cell: (r) => (r.meal ? <MealLink id={r.meal.id}>{r.meal.name}</MealLink> : <span className="text-[#8A9791]">Kitchen review</span>) },
      { id: "status", header: "Visibility", cell: (r) => (r.isHidden ? <StatusBadge status="REMOVED" label="Hidden" /> : <StatusBadge status="ACTIVE" label="Visible" />) },
      { id: "likeCount", header: "Likes", sortable: true, align: "right", cell: (r) => r.likeCount },
      { id: "createdAt", header: "Posted", sortable: true, cell: (r) => <DateTime value={r.createdAt} relative /> },
    ],
    [],
  );
  const rowActions = useCallback((r: ReviewRow) => menu(r, [{ label: "Open details", icon: <ExternalLink />, onClick: () => setOpen(r.id) }]), [menu, setOpen]);

  const view = url.get("hidden") === "true" ? "hidden" : url.get("hidden") === "false" ? "visible" : "all";
  const tabs = [
    { id: "all", label: "All reviews" },
    { id: "visible", label: "Visible" },
    { id: "hidden", label: "Hidden" },
  ];
  const pick = (id: string) => url.set({ hidden: id === "hidden" ? "true" : id === "visible" ? "false" : null });
  const scoped = [url.get("mealId") && { key: "mealId", label: "One dish" }, url.get("userId") && { key: "userId", label: "One customer" }].filter(Boolean) as Array<{ key: string; label: string }>;

  return (
    <>
      <PageHeader title="Reviews" description="Customer ratings and comments. Hiding a review also recalculates the kitchen and dish rating." />
      <StatTabs items={tabs} value={view} onChange={pick} />
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search review text…" }} />
      {scoped.length > 0 && (
        <div className="-mt-1 mb-3 flex flex-wrap gap-2">
          {scoped.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1 rounded-full border border-[#CDEBDD] bg-[#F1FAF6] py-1 pl-2.5 pr-1 text-[12.5px] font-semibold text-[#0C6446]">
              Filtered to: {s.label}
              <button type="button" aria-label={`Remove ${s.label} filter`} onClick={() => url.set({ [s.key]: null })} className="rounded-full p-0.5 hover:bg-[#D6F0E5]">
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}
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
        onExport={() => adminDownload("/admin/content/reviews", ls.query, "reviews.csv")}
        emptyTitle="No reviews match"
        emptyDescription="Try another filter or search."
        storageKey="reviews"
      />
      <ReviewDrawer id={openId} onClose={() => setOpen(null)} menu={menu} />
      <ConfirmDialog
        open={act?.kind === "hide"}
        onClose={() => setAct(null)}
        tone="danger"
        title="Hide this review?"
        description="Customers no longer see it and it stops counting towards the kitchen and dish rating."
        confirmLabel="Hide review"
        reason="required"
        reasonMinLength={3}
        onConfirm={(reason) => hide.mutateAsync({ r: act!.r, hidden: true, reason })}
      />
      <ConfirmDialog
        open={act?.kind === "delete"}
        onClose={() => setAct(null)}
        tone="danger"
        title="Delete this review permanently?"
        description="The review is erased and ratings are recalculated. This cannot be undone; hiding keeps a record."
        confirmLabel="Delete review"
        reason
        reasonLabel="Reason (kept in the audit log)"
        requirePhrase="DELETE"
        onConfirm={(reason) => del.mutateAsync({ r: act!.r, reason })}
      />
    </>
  );
}

function ReviewDrawer({ id, onClose, menu }: { id: string | null; onClose: () => void; menu: (r: ReviewRow) => MenuItem[] }) {
  const q = useAdminQuery<ReviewDetail>(id ? `reviews/detail/${id}` : null, (signal) => contentApi.review(id!, signal), { staleTime: 5_000 });
  const d = q.data && q.data.id === id ? q.data : undefined;
  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="lg"
      title="Review"
      description={d ? `${d.user.fullName || "Customer"} on ${d.kitchen.name}` : undefined}
      headerExtra={
        d && (
          <Popover
            label="Review actions"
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
          <div className="flex flex-wrap items-center gap-2">
            <Rating stars value={d.rating} />
            <span className="text-[15px] font-bold tabular-nums">{d.rating}.0</span>
            {d.isHidden ? <StatusBadge status="REMOVED" label="Hidden" /> : <StatusBadge status="ACTIVE" label="Visible" />}
            {d.isVerified && <StatusBadge status="VERIFIED" label="Verified purchase" />}
          </div>
          {d.isHidden && (
            <Callout tone="danger" title="Hidden by moderation">
              &ldquo;{d.hiddenReason}&rdquo; <span className="opacity-80">· <DateTime value={d.hiddenAt} relative /></span>
            </Callout>
          )}
          <Section>
            <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#1F2E29]">{d.comment || <span className="text-[#8A9791]">No comment left.</span>}</p>
            {d.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {d.tags.map((t) => (
                  <span key={t} className="rounded-full bg-[#EEF2F0] px-2 py-0.5 text-[12px] font-medium text-[#3D4D47]">
                    {t}
                  </span>
                ))}
              </div>
            )}
            {d.photos.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {d.photos.map((u) => (
                  <a key={u} href={u} target="_blank" rel="noreferrer">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={u} alt="Review photo" className="h-24 w-24 rounded-lg border border-[#E6ECE9] object-cover" />
                  </a>
                ))}
              </div>
            )}
            <div className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-[#6B7A74]">
              <ThumbsUp className="h-3.5 w-3.5" /> {d.likeCount} like{d.likeCount === 1 ? "" : "s"}
            </div>
          </Section>
          {d.replyText ? (
            <Section title="Kitchen reply">
              <p data-testid="admin-review-reply" className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#1F2E29]">{d.replyText}</p>
              <p className="mt-2 text-[12.5px] text-[#6B7A74]">
                Posted <DateTime value={d.replyAt ?? null} relative />
                {d.isHidden ? " · hidden from customers along with this review" : ""}
              </p>
            </Section>
          ) : null}
          <Section title="Details">
            <KeyValueGrid
              items={[
                { label: "Customer", value: <UserLink id={d.user.id}>{d.user.fullName || "Unnamed"}</UserLink> },
                { label: "Phone", value: prettyPhone(d.user.phone) },
                { label: "Kitchen", value: <KitchenLink id={d.kitchen.id}>{d.kitchen.name}</KitchenLink> },
                { label: "Dish", value: d.meal ? <MealLink id={d.meal.id}>{d.meal.name}</MealLink> : "Kitchen review" },
                { label: "Order", value: d.order ? <span>{d.order.orderNumber} · <StatusBadge status={d.order.status} /> · <Money value={d.order.totalAmount} /></span> : "Not linked to an order", wide: true },
                { label: "Posted", value: <DateTime value={d.createdAt} /> },
                { label: "Edited", value: <DateTime value={d.updatedAt} relative /> },
              ]}
            />
          </Section>
          <Card title="Admin actions on this review">
            <EntityActivity entityId={d.id} cacheKey="reviews" />
          </Card>
        </div>
      )}
    </Drawer>
  );
}
