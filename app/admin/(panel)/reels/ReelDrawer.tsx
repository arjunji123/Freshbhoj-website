"use client";

import { Heart, MessageCircle, MoreHorizontal, Share2 } from "lucide-react";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { contentApi, type ReelDetail, type ReelRow } from "../../../../lib/admin/api/content";
import { formatNumber } from "../../../../lib/admin/format";
import { Button, Card, DateTime, Drawer, ErrorState, KeyValueGrid, MenuList, Money, Popover, StatusBadge, type MenuItem } from "../../_ui";
import { Callout, DrawerSkeleton, MiniStat, MiniStatGrid, Section } from "../../_ui/detail";
import { EntityActivity } from "../../_ui/EntityActivity";
import { KitchenLink, MealLink } from "../../_ui/links";
import { MediaPreview } from "../../_ui/media";

export function reelStatusBadges(r: Pick<ReelRow, "status" | "hidden" | "isPaused" | "isSponsored">) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {r.hidden ? <StatusBadge status="REMOVED" label="Hidden" /> : <StatusBadge status={r.status} />}
      {r.isPaused && <StatusBadge status="PAUSED" />}
      {r.isSponsored && <StatusBadge status="FEATURED" label="Sponsored" />}
    </div>
  );
}

export function ReelDrawer({ id, onClose, menu }: { id: string | null; onClose: () => void; menu: (r: ReelRow) => MenuItem[] }) {
  const q = useAdminQuery<ReelDetail>(id ? `reels/detail/${id}` : null, (signal) => contentApi.reel(id!, signal), { staleTime: 5_000 });
  const d = q.data && q.data.id === id ? q.data : undefined;
  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="lg"
      title={d?.caption ? (d.caption.length > 48 ? `${d.caption.slice(0, 48)}…` : d.caption) : "Reel"}
      description={d?.kitchen.name}
      headerExtra={
        d && (
          <Popover
            label="Reel actions"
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
          <div className="flex items-center gap-2">{reelStatusBadges(d)}</div>
          {d.hidden && (
            <Callout tone="danger" title="Hidden by moderation">
              &ldquo;{d.moderationReason}&rdquo; <span className="opacity-80">· <DateTime value={d.moderatedAt} relative /></span>
            </Callout>
          )}
          <MediaPreview type="video" src={d.videoUrl} poster={d.thumbnailUrl} />
          <MiniStatGrid>
            <MiniStat label="Views" value={formatNumber(d.viewCount)} />
            <MiniStat label="Likes" value={<span className="inline-flex items-center gap-1.5"><Heart className="h-4 w-4 text-[#D14343]" />{formatNumber(d.likeCount)}</span>} />
            <MiniStat label="Comments" value={<span className="inline-flex items-center gap-1.5"><MessageCircle className="h-4 w-4 text-[#5B6B65]" />{formatNumber(d.commentCount)}</span>} />
            <MiniStat label="Shares" value={<span className="inline-flex items-center gap-1.5"><Share2 className="h-4 w-4 text-[#5B6B65]" />{formatNumber(d.shareCount)}</span>} />
            <MiniStat label="Saves" value={formatNumber(d.saves)} />
            <MiniStat label="Orders from reel" value={d.attributedOrders} hint={<Money value={d.attributedRevenueRs} />} />
          </MiniStatGrid>
          <Section title="Details">
            <KeyValueGrid
              items={[
                { label: "Kitchen", value: <KitchenLink id={d.kitchen.id}>{d.kitchen.name}</KitchenLink> },
                { label: "City", value: d.kitchen.city },
                { label: "Dish", value: d.meal ? <MealLink id={d.meal.id}>{d.meal.name}</MealLink> : null },
                { label: "Duration", value: d.durationSec ? `${d.durationSec}s` : null },
                { label: "Caption", value: d.caption, wide: true },
                { label: "Hashtags", value: d.hashtags.length ? <div className="flex flex-wrap gap-1.5">{d.hashtags.map((h) => <span key={h} className="rounded-full bg-[#EEF2F0] px-2 py-0.5 text-[12px] font-medium text-[#3D4D47]">#{h}</span>)}</div> : null, wide: true },
                { label: "Published", value: d.publishedAt ? <DateTime value={d.publishedAt} /> : null },
                { label: "Created", value: <DateTime value={d.createdAt} /> },
              ]}
            />
          </Section>
          {d.campaigns.length > 0 && (
            <Section title="Ad campaigns">
              <ul className="-my-2 divide-y divide-[#EEF2F0]">
                {d.campaigns.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 py-2.5 text-[13.5px]">
                    <StatusBadge status={c.status} />
                    <span className="min-w-0 flex-1 text-[#3D4D47]">
                      <Money value={c.dailyBudgetRs} />/day · {c.durationDays} days
                    </span>
                    <DateTime value={c.createdAt} relative className="text-[12px] text-[#8A9791]" />
                  </li>
                ))}
              </ul>
              {d.campaigns.some((c) => c.status === "ACTIVE" || c.status === "PAUSED") && <p className="mt-3 text-[12.5px] text-[#8A5A00]">A live campaign blocks hiding or deleting this reel. Stop it from Ads first.</p>}
            </Section>
          )}
          <Card title="Admin actions on this reel">
            <EntityActivity entityId={d.id} cacheKey="reels" />
          </Card>
        </div>
      )}
    </Drawer>
  );
}
