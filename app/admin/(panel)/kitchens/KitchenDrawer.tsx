"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { BadgeCheck, CheckCircle2, ExternalLink, FileText, ImageIcon, XCircle } from "lucide-react";
import { adminGet, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { kitchensApi, type DocumentStatus, type KitchenDetail, type KitchenDocument } from "../../../../lib/admin/api/kitchens";
import type { MealRow } from "../../../../lib/admin/api/catalog";
import { DAY_LABEL, DOC_TYPE_LABEL, KITCHEN_TYPE_LABEL, humanize, prettyPhone, time12 } from "../../../../lib/admin/text";
import { formatMoney } from "../../../../lib/admin/format";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { Button, Card, ConfirmDialog, DateTime, Drawer, EmptyState, ErrorState, KeyValueGrid, Money, StatusBadge, Tabs, type TabItem, ActionsPopover } from "../../_ui";
import { Callout, DrawerSkeleton, MiniStat, MiniStatGrid, Section } from "../../_ui/detail";
import { EntityActivity } from "../../_ui/EntityActivity";
import { FoodMark, Rating, Thumb, initials } from "../../_ui/media";
import { UserLink } from "../../_ui/links";
import { KitchenEditForms } from "./KitchenEditForms";
import type { KitchenLite, useKitchenActions } from "./kitchenActions";

type Actions = ReturnType<typeof useKitchenActions>;

const TABS: TabItem[] = [
  { id: "overview", label: "Overview" },
  { id: "orders", label: "Orders & revenue" },
  { id: "documents", label: "Documents" },
  { id: "bank", label: "Bank" },
  { id: "menu", label: "Menu" },
  { id: "hours", label: "Operations" },
  { id: "fssai", label: "FSSAI" },
  { id: "activity", label: "Activity" },
  { id: "edit", label: "Edit" },
];

/** Account / onboarding label shown beside the kitchen status. */
export function accountBadge(accountStatus: string | null, step: string | null, rejection: string | null): ReactNode {
  if (!accountStatus) return <StatusBadge status="LEGACY" label="Legacy listing" tone="gray" />;
  if (accountStatus === "ONBOARDING" && rejection) return <StatusBadge status="REJECTED" label="Sent back" />;
  if (accountStatus === "ONBOARDING") return <StatusBadge status="ONBOARDING" label={`Onboarding${step ? `: ${humanize(step)}` : ""}`} tone="blue" />;
  if (accountStatus === "UNDER_REVIEW") return <StatusBadge status="UNDER_REVIEW" label="Under review" />;
  return <StatusBadge status={accountStatus} />;
}

export function toLite(d: KitchenDetail): KitchenLite {
  return { id: d.kitchen.id, name: d.kitchen.name, slug: d.kitchen.slug, status: d.kitchen.status, accountStatus: d.account?.status ?? null, isVerified: d.kitchen.isVerified };
}

export function KitchenDrawer({ id, onClose, actions }: { id: string | null; onClose: () => void; actions: Actions }) {
  const [tab, setTab] = useState("overview");
  const q = useAdminQuery<KitchenDetail>(id ? `kitchens/detail/${id}` : null, (signal) => kitchensApi.detail(id!, signal), { staleTime: 5_000 });
  const d = q.data && q.data.kitchen.id === id ? q.data : undefined;
  const lite = d ? toLite(d) : null;
  const { can } = useAdminAuth();
  // Edit tab: kitchen + owner forms need kitchens:write, the commission form config:write.
  const tabs = TABS.filter((t) => t.id !== "edit" || can("kitchens:write") || can("config:write")).map((t) => (t.id === "documents" && d ? { ...t, count: d.documents.length } : t));

  return (
    <Drawer
      open={!!id}
      onClose={onClose}
      width="xl"
      title={d?.kitchen.name ?? "Kitchen"}
      description={d ? `@${d.kitchen.username ?? "—"} · ${d.kitchen.city ?? "No city"}` : undefined}
      headerExtra={
        lite && (
          <ActionsPopover label="Kitchen actions" width={240} items={actions.menu(lite)} />
        )
      }
    >
      {q.error && !d ? (
        <ErrorState message={q.error.message} onRetry={q.refetch} />
      ) : !d ? (
        <DrawerSkeleton />
      ) : (
        <div className="space-y-4">
          <Summary d={d} actions={actions} />
          <Tabs items={tabs} value={tab} onChange={setTab} ariaLabel="Kitchen sections" />
          <div key={tab} className="adm-fade pb-2">
            {tab === "overview" && <OverviewTab d={d} />}
            {tab === "orders" && <OrdersTab d={d} />}
            {tab === "documents" && <DocumentsTab d={d} />}
            {tab === "bank" && <BankTab d={d} />}
            {tab === "menu" && <MenuTab d={d} />}
            {tab === "hours" && <HoursTab d={d} />}
            {tab === "fssai" && <FssaiTab d={d} />}
            {tab === "activity" && <ActivityTab d={d} />}
            {tab === "edit" && <KitchenEditForms d={d} />}
          </div>
        </div>
      )}
    </Drawer>
  );
}

function Summary({ d, actions }: { d: KitchenDetail; actions: Actions }) {
  const k = d.kitchen;
  const lite = toLite(d);
  const under = d.account?.status === "UNDER_REVIEW";
  const rejected = d.account?.status === "ONBOARDING" && !!d.account.rejectionReason;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3.5">
        <Thumb src={k.logoUrl} size={56} fallback={initials(k.name)} className="!rounded-2xl !text-[16px]" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <StatusBadge status={k.status} />
            {d.account?.status !== k.status && accountBadge(d.account?.status ?? null, d.account?.onboardingStep ?? null, d.account?.rejectionReason ?? null)}
            {k.isVerified && (
              <span className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#0C6446]">
                <BadgeCheck className="h-4 w-4" /> Verified
              </span>
            )}
          </div>
          <div className="mt-1 text-[13px] text-[#5B6B65]">
            {KITCHEN_TYPE_LABEL[k.kitchenType] ?? k.kitchenType} · {d.account?.ownerName ?? d.legacyOwner?.fullName ?? "Unknown owner"} · {prettyPhone(d.account?.phone ?? d.legacyOwner?.phone)}
          </div>
        </div>
      </div>

      {under && (
        <Callout
          tone="warn"
          title="Application waiting for your review"
          actions={
            <>
              <Button perm="kitchens:write" variant="secondary" size="sm" onClick={() => actions.request("reject", lite)}>
                Reject…
              </Button>
              <Button perm="kitchens:write" variant="primary" size="sm" leftIcon={<CheckCircle2 className="h-4 w-4" />} onClick={() => actions.request("approve", lite)}>
                Approve
              </Button>
            </>
          }
        >
          Submitted <DateTime value={d.account?.submittedAt} relative />. Check the documents tab, then approve to take the kitchen live.
        </Callout>
      )}
      {rejected && (
        <Callout tone="danger" title="Application was sent back">
          &ldquo;{d.account!.rejectionReason}&rdquo; The partner is fixing this in onboarding.
        </Callout>
      )}
      {k.status === "SUSPENDED" && (
        <Callout
          tone="danger"
          title="This kitchen is suspended"
          actions={
            <Button perm="kitchens:write" size="sm" variant="secondary" onClick={() => actions.request("unsuspend", lite)}>
              Lift suspension
            </Button>
          }
        >
          {d.lastModeration?.action === "kitchen.suspend" && d.lastModeration.reason ? <>Reason: &ldquo;{d.lastModeration.reason}&rdquo;</> : "Hidden from customers; the partner is blocked."}
        </Callout>
      )}
      {k.status === "PAUSED" && (
        <Callout
          tone="warn"
          title="This kitchen is paused"
          actions={
            <Button perm="kitchens:write" size="sm" variant="secondary" onClick={() => actions.request("activate", lite)}>
              Activate
            </Button>
          }
        >
          {d.lastModeration?.action === "kitchen.deactivate" && d.lastModeration.reason ? <>Reason: &ldquo;{d.lastModeration.reason}&rdquo;</> : "Hidden from customers and not accepting orders."}
        </Callout>
      )}
    </div>
  );
}

function OverviewTab({ d }: { d: KitchenDetail }) {
  const k = d.kitchen;
  const addr = [k.addressLine, k.locality, k.city, k.state, k.pincode].filter(Boolean).join(", ");
  return (
    <div className="space-y-4">
      <MiniStatGrid>
        <MiniStat label="Rating" value={<Rating value={d.ratingSummary.rating} count={d.ratingSummary.ratingCount} />} />
        <MiniStat label="Delivered revenue (excl. tips)" value={<Money value={d.orderStats.gmv} />} hint={`${d.orderStats.delivered} delivered${d.orderStats.tips ? ` · ${formatMoney(d.orderStats.tips)} tips` : ""}`} />
        <MiniStat label="Wallet balance" value={<Money value={d.walletBalanceRs} />} />
        <MiniStat label="Meals" value={d.counts.meals} />
        <MiniStat label="Followers" value={d.counts.followers} />
        <MiniStat label="Subscribers" value={d.counts.subscribers} hint={`${d.counts.activeSubscribers} active`} />
      </MiniStatGrid>
      <Section title="Kitchen">
        <KeyValueGrid
          items={[
            { label: "Name", value: k.name },
            { label: "Username", value: k.username ? `@${k.username}` : null },
            { label: "Slug", value: <code className="text-[12.5px]">{k.slug}</code> },
            { label: "Type", value: KITCHEN_TYPE_LABEL[k.kitchenType] ?? k.kitchenType },
            { label: "Tagline", value: k.tagline, wide: true },
            { label: "Description", value: k.description, wide: true },
            { label: "Specialities", value: k.specialities?.length ? <div className="flex flex-wrap gap-1.5">{k.specialities.map((s) => <span key={s} className="rounded-full bg-[#EEF2F0] px-2 py-0.5 text-[12px] font-medium text-[#3D4D47]">{s}</span>)}</div> : null, wide: true },
            { label: "Address", value: addr, wide: true },
            { label: "Contact phone", value: prettyPhone(k.contactPhone) },
            { label: "Capacity", value: k.capacity ? `${k.capacity} meals/day` : null },
            { label: "Service radius", value: k.serviceRadiusKm ? `${k.serviceRadiusKm} km` : null },
            { label: "Prep time", value: k.prepTimeMins ? `${k.prepTimeMins} min` : null },
            { label: "Created", value: <DateTime value={k.createdAt} /> },
            { label: "Last updated", value: <DateTime value={k.updatedAt} relative /> },
          ]}
        />
      </Section>
      <Section title="Owner">
        <KeyValueGrid
          items={[
            { label: "Name", value: d.account?.ownerName ?? d.legacyOwner?.fullName },
            { label: "Phone", value: prettyPhone(d.account?.phone ?? d.legacyOwner?.phone) },
            { label: "Email", value: d.account?.email ?? d.legacyOwner?.email },
            { label: "Phone verified", value: d.account ? (d.account.isPhoneVerified ? "Yes" : "No") : null },
            { label: "Partner since", value: d.account ? <DateTime value={d.account.createdAt} /> : null },
            { label: "Last login", value: d.account?.lastLoginAt ? <DateTime value={d.account.lastLoginAt} relative /> : "Never" },
          ]}
        />
        {d.legacyOwner && !d.account && <p className="mt-3 text-[12.5px] text-[#6B7A74]">This is a legacy listing owned by a customer account, it has no partner login.</p>}
      </Section>
      {d.premium && (
        <Section title="Premium plan">
          <KeyValueGrid
            items={[
              { label: "Tier", value: <StatusBadge status="PREMIUM" label={humanize(d.premium.tier)} /> },
              { label: "Status", value: <StatusBadge status={d.premium.status} /> },
              { label: "Price", value: <Money value={d.premium.priceRs} /> },
              { label: "Renews / ends", value: <DateTime value={d.premium.currentPeriodEnd} /> },
              { label: "Auto-renew", value: d.premium.autoRenew ? "On" : "Off" },
            ]}
          />
        </Section>
      )}
    </div>
  );
}

function OrdersTab({ d }: { d: KitchenDetail }) {
  const o = d.orderStats;
  const dist = d.ratingSummary.distribution;
  const totalRatings = Object.values(dist).reduce((a, b) => a + b, 0);
  return (
    <div className="space-y-4">
      <MiniStatGrid>
        <MiniStat label="Orders" value={o.total} />
        <MiniStat label="Delivered" value={o.delivered} tone="good" />
        <MiniStat label="Cancelled" value={o.cancelled} tone={o.cancelled ? "warn" : "default"} />
        <MiniStat label="In progress" value={o.inProgress} />
        <MiniStat label="Delivered revenue (excl. tips)" value={<Money value={o.gmv} />} hint={o.tips ? `${formatMoney(o.tips)} tips` : undefined} />
        <MiniStat label="Avg order value" value={<Money value={o.avgOrderValue} />} />
        <MiniStat label="Last 30 days" value={o.last30d.orders} hint={formatMoney(o.last30d.gmv)} />
      </MiniStatGrid>
      <Section title="Orders by status">
        {Object.keys(o.byStatus).length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No orders yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {Object.entries(o.byStatus).map(([s, n]) => (
              <span key={s} className="inline-flex items-center gap-1.5">
                <StatusBadge status={s} />
                <span className="text-[13px] font-semibold tabular-nums">{n}</span>
              </span>
            ))}
          </div>
        )}
      </Section>
      <Section title="Recent orders" actions={<Link href={`/admin/orders?kitchenId=${d.kitchen.id}`} className="text-[13px] font-semibold text-[#12865F] hover:underline">All orders</Link>}>
        {d.recentOrders.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No orders yet.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {d.recentOrders.map((r) => (
              <li key={r.id} className="py-2.5 text-[13.5px]">
                <div className="flex items-center gap-2.5">
                  <span className="font-semibold">{r.orderNumber}</span>
                  <StatusBadge status={r.status} />
                  <Money value={r.totalAmount} className="ml-auto font-semibold" />
                </div>
                <div className="mt-1 flex items-center justify-between gap-3 text-[12.5px] text-[#6B7A74]">
                  <span className="min-w-0 truncate">{r.user ? <UserLink id={r.user.id}>{r.user.fullName || r.user.phone}</UserLink> : "—"}</span>
                  <DateTime value={r.createdAt} relative className="shrink-0 text-[#8A9791]" />
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Ratings">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <div className="shrink-0">
            <div className="text-[32px] font-bold leading-none tabular-nums">{d.ratingSummary.rating ? d.ratingSummary.rating.toFixed(1) : "—"}</div>
            <Rating stars value={d.ratingSummary.rating} className="mt-1.5" />
            <div className="mt-1 text-[12.5px] text-[#6B7A74]">{d.ratingSummary.ratingCount} rating{d.ratingSummary.ratingCount === 1 ? "" : "s"}</div>
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            {[5, 4, 3, 2, 1].map((s) => (
              <div key={s} className="flex items-center gap-2 text-[12.5px]">
                <span className="w-3 tabular-nums text-[#5B6B65]">{s}</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#EEF2F0]">
                  <div className="h-full rounded-full bg-[#F2A900]" style={{ width: totalRatings ? `${(dist[s] / totalRatings) * 100}%` : 0 }} />
                </div>
                <span className="w-6 text-right tabular-nums text-[#5B6B65]">{dist[s]}</span>
              </div>
            ))}
          </div>
        </div>
        {d.recentReviews.length > 0 && (
          <ul className="mt-4 space-y-3 border-t border-[#EEF2F0] pt-4">
            {d.recentReviews.map((r) => (
              <li key={r.id} className="text-[13.5px]">
                <div className="flex flex-wrap items-center gap-2">
                  <Rating stars value={r.rating} />
                  <span className="font-semibold">{r.user?.fullName ?? "Customer"}</span>
                  {r.meal && <span className="text-[#6B7A74]">on {r.meal.name}</span>}
                  <DateTime value={r.createdAt} relative className="text-[12px] text-[#8A9791]" />
                </div>
                {r.comment && <p className="mt-1 text-[#3D4D47]">{r.comment}</p>}
              </li>
            ))}
          </ul>
        )}
      </Section>
    </div>
  );
}

const isImage = (u: string | null) => !!u && /\.(png|jpe?g|webp|gif|avif)(\?|$)/i.test(u);

function DocumentsTab({ d }: { d: KitchenDetail }) {
  const [rejecting, setRejecting] = useState<KitchenDocument | null>(null);
  const review = useAdminMutation((v: { doc: KitchenDocument; status: DocumentStatus; note?: string }) => kitchensApi.reviewDocument(d.kitchen.id, v.doc.id, v.status, v.note), {
    successMessage: (_r, v) => (v.status === "VERIFIED" ? "Document verified" : v.status === "REJECTED" ? "Document rejected" : "Document reset to pending"),
    invalidate: ["kitchens"],
  });
  if (!d.documents.length) return <EmptyState title="No documents uploaded" description="The partner has not uploaded any verification documents yet." className="!py-10" />;
  return (
    <div className="space-y-3">
      {d.documents.map((doc) => (
        <div key={doc.id} className="rounded-xl border border-[#E6ECE9] bg-white p-3.5">
          <div className="flex items-start gap-3">
            {isImage(doc.fileUrl) ? (
              <a href={doc.fileUrl ?? "#"} target="_blank" rel="noreferrer" className="shrink-0" aria-label="Open image">
                <Thumb src={doc.fileUrl} size={56} fallback={<ImageIcon className="h-5 w-5" />} />
              </a>
            ) : (
              <span className="grid h-14 w-14 shrink-0 place-items-center rounded-lg bg-[#EEF2F0] text-[#5B6B65]">
                <FileText className="h-6 w-6" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[14px] font-bold">{DOC_TYPE_LABEL[doc.type] ?? humanize(doc.type)}</span>
                <StatusBadge status={doc.status} />
              </div>
              {doc.number && <div className="mt-0.5 text-[13px] text-[#3D4D47]">No. <span className="font-medium tabular-nums">{doc.number}</span></div>}
              {doc.remarks && <div className="mt-1 text-[13px] text-[#6B7A74]">Note: {doc.remarks}</div>}
              <div className="mt-1 text-[12px] text-[#8A9791]">Uploaded <DateTime value={doc.createdAt} relative /></div>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {doc.fileUrl ? (
              <a href={doc.fileUrl} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#DDE5E1] bg-white px-3 text-[13px] font-semibold text-[#0F1F1A] hover:bg-[#F6F8F7]">
                <ExternalLink className="h-3.5 w-3.5" /> View file
              </a>
            ) : (
              <span className="inline-flex h-8 items-center text-[12.5px] text-[#8A9791]">File not available</span>
            )}
            {doc.status !== "VERIFIED" && (
              <Button perm="kitchens:write" size="sm" variant="soft" leftIcon={<CheckCircle2 className="h-4 w-4" />} loading={review.loading} onClick={() => review.mutate({ doc, status: "VERIFIED" })}>
                Verify
              </Button>
            )}
            {doc.status !== "REJECTED" && (
              <Button perm="kitchens:write" size="sm" variant="dangerSoft" leftIcon={<XCircle className="h-4 w-4" />} onClick={() => setRejecting(doc)}>
                Reject…
              </Button>
            )}
          </div>
        </div>
      ))}
      <ConfirmDialog
        open={!!rejecting}
        onClose={() => setRejecting(null)}
        tone="danger"
        title={`Reject ${rejecting ? DOC_TYPE_LABEL[rejecting.type] ?? humanize(rejecting.type) : "document"}?`}
        description="The partner sees this note, so say what is wrong with the document."
        confirmLabel="Reject document"
        reason="required"
        reasonLabel="Note for the partner"
        onConfirm={(note) => review.mutateAsync({ doc: rejecting!, status: "REJECTED", note })}
      />
    </div>
  );
}

function BankTab({ d }: { d: KitchenDetail }) {
  const b = d.bankAccount;
  if (!b) return <EmptyState title="No bank details" description="The partner has not added a payout account yet." className="!py-10" />;
  return (
    <Section title="Payout account" actions={<StatusBadge status={b.isVerified ? "VERIFIED" : "UNVERIFIED"} />}>
      <KeyValueGrid
        items={[
          { label: "Account holder", value: b.accountHolderName },
          { label: "Account number", value: <span className="font-mono tracking-wide">{b.accountNumberMasked}</span> },
          { label: "IFSC", value: <span className="font-mono">{b.ifsc}</span> },
          { label: "Bank", value: b.bankName },
          { label: "UPI ID", value: b.upiId },
        ]}
      />
      <p className="mt-4 text-[12.5px] text-[#6B7A74]">Account numbers are masked by the server; only the last four digits are ever exposed to the panel.</p>
    </Section>
  );
}

function MenuTab({ d }: { d: KitchenDetail }) {
  const q = useAdminQuery<Paged<MealRow>>(`meals/kitchen/${d.kitchen.id}`, (signal) => adminGet("/admin/catalog/meals", { kitchenId: d.kitchen.id, limit: 50, sort: "orders", order: "desc" }, { signal }), { staleTime: 10_000 });
  return (
    <div className="space-y-3">
      <MiniStatGrid>
        <MiniStat label="Meals" value={d.counts.meals} />
        <MiniStat label="Reels" value={d.counts.reels} />
        <MiniStat label="Stories" value={d.counts.stories} />
        <MiniStat label="Subscription plans" value={d.counts.plans} />
        <MiniStat label="Active subscribers" value={d.counts.activeSubscribers} />
        <MiniStat label="Reviews" value={d.counts.reviews} />
      </MiniStatGrid>
      <Section title="Menu" actions={<Link href={`/admin/meals?kitchenId=${d.kitchen.id}`} className="text-[13px] font-semibold text-[#12865F] hover:underline">Open in Meals</Link>}>
        {q.isLoading ? (
          <div className="adm-skel h-24 rounded-lg" />
        ) : q.error && !q.data ? (
          <ErrorState message={q.error.message} onRetry={q.refetch} className="!py-6" />
        ) : !q.data?.items.length ? (
          <p className="text-[13.5px] text-[#6B7A74]">This kitchen has no meals yet.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {q.data.items.map((m) => (
              <li key={m.id}>
                <Link href={`/admin/meals?open=${m.id}`} className="flex items-center gap-3 rounded-lg py-2.5 hover:bg-[#FAFCFB]">
                  <Thumb src={m.image} size={40} fallback={initials(m.name)} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[13.5px] font-semibold">
                      <FoodMark type={m.foodType} />
                      <span className="truncate">{m.name}</span>
                    </div>
                    <div className="text-[12px] text-[#6B7A74]">{m.orderCount} orders · {m.category?.name ?? "No category"}</div>
                  </div>
                  <Money value={m.price} className="text-[13.5px] font-semibold" />
                  <StatusBadge status={m.isAvailable ? "ACTIVE" : "INACTIVE"} label={m.isAvailable ? "Available" : "Hidden"} />
                </Link>
              </li>
            ))}
          </ul>
        )}
        {q.data && q.data.meta.total > q.data.items.length && <p className="mt-3 text-[12.5px] text-[#6B7A74]">Showing the {q.data.items.length} most ordered of {q.data.meta.total}.</p>}
      </Section>
    </div>
  );
}

function HoursTab({ d }: { d: KitchenDetail }) {
  const k = d.kitchen;
  return (
    <div className="space-y-4">
      <MiniStatGrid>
        <MiniStat label="Accepting orders" value={k.isAcceptingOrders ? "Yes" : "No"} tone={k.isAcceptingOrders ? "good" : "warn"} />
        <MiniStat label="Default hours" value={`${time12(k.opensAt)} – ${time12(k.closesAt)}`} />
        <MiniStat label="Prep time" value={k.prepTimeMins ? `${k.prepTimeMins} min` : "—"} />
      </MiniStatGrid>
      <Section title="Holiday mode (scheduled closures)">
        {!d.closures || d.closures.length === 0 ? (
          <p data-testid="admin-closures-empty" className="text-[13.5px] text-[#6B7A74]">No closures scheduled.</p>
        ) : (
          <ul data-testid="admin-closures" className="-my-2 divide-y divide-[#EEF2F0]">
            {d.closures.map((c) => (
              <li key={`${c.from}-${c.to}`} className="py-2.5 text-[13.5px]">
                <span className="font-semibold tabular-nums">{c.from === c.to ? c.from : `${c.from} to ${c.to}`}</span>
                <span className="text-[#6B7A74]"> · {c.days} day{c.days === 1 ? "" : "s"}</span>
                {c.message ? <span className="block text-[#3D4D47] break-words">&ldquo;{c.message}&rdquo;</span> : null}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Weekly schedule (IST)">
        {d.operatingHours.length === 0 ? (
          <p className="text-[13.5px] text-[#6B7A74]">No per-day schedule set. The default hours above apply every day.</p>
        ) : (
          <ul className="-my-2 divide-y divide-[#EEF2F0]">
            {d.operatingHours.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-2.5 text-[13.5px]">
                <span className="font-semibold">{DAY_LABEL[h.dayOfWeek] ?? h.dayOfWeek}</span>
                {h.isClosed ? (
                  <StatusBadge status="CLOSED" />
                ) : (
                  <span className="text-right tabular-nums text-[#3D4D47]">
                    {time12(h.session1Start)} – {time12(h.session1End)}
                    {h.session2Start && <span className="block sm:inline sm:before:content-['_·_']">{time12(h.session2Start)} – {time12(h.session2End)}</span>}
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title="Service area">
        <KeyValueGrid items={[{ label: "Radius", value: k.serviceRadiusKm ? `${k.serviceRadiusKm} km` : null }, { label: "Coordinates", value: k.latitude != null && k.longitude != null ? <a className="text-[#12865F] hover:underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${k.latitude},${k.longitude}`}>{k.latitude.toFixed(4)}, {k.longitude.toFixed(4)}</a> : null }]} />
      </Section>
    </div>
  );
}

function FssaiTab({ d }: { d: KitchenDetail }) {
  const f = d.fssai;
  const a = f.assistanceRequest;
  return (
    <div className="space-y-4">
      <Section title="Licence" actions={f.document ? <StatusBadge status={f.document.status} /> : <StatusBadge status="NOT_STARTED" label="No document" />}>
        <KeyValueGrid
          items={[
            { label: "Licence number", value: f.licenseNumber ? <span className="font-mono tabular-nums">{f.licenseNumber}</span> : null },
            { label: "Hygiene score", value: f.hygieneScore != null ? `${f.hygieneScore} / 10` : null },
            { label: "Document", value: f.document?.fileUrl ? <a className="font-semibold text-[#12865F] hover:underline" href={f.document.fileUrl} target="_blank" rel="noreferrer">View file</a> : null },
            { label: "Document note", value: f.document?.remarks },
          ]}
        />
        <p className="mt-3 text-[12.5px] text-[#6B7A74]">Verify or reject the file from the Documents tab. Edit the number and score from the Edit tab.</p>
      </Section>
      <Section title="FSSAI assistance request" actions={a ? <StatusBadge status={a.status} /> : undefined}>
        {a ? (
          <KeyValueGrid
            items={[
              { label: "Requested", value: <DateTime value={a.createdAt} /> },
              { label: "Licence number", value: a.licenseNumber },
              { label: "Valid from", value: a.validFrom ? <DateTime value={a.validFrom} /> : null },
              { label: "Valid till", value: a.validTill ? <DateTime value={a.validTill} /> : null },
              { label: "Rejection reason", value: a.rejectionReason, wide: true },
            ]}
          />
        ) : (
          <p className="text-[13.5px] text-[#6B7A74]">The partner has not asked for FSSAI filing help.</p>
        )}
        <Link href="/admin/fssai" className="mt-3 inline-block text-[13px] font-semibold text-[#12865F] hover:underline">Open FSSAI queue</Link>
      </Section>
    </div>
  );
}

function ActivityTab({ d }: { d: KitchenDetail }) {
  const m = d.lastModeration;
  return (
    <div className="space-y-4">
      <Section title="Last moderation action">
        {m ? (
          <div className="text-[13.5px]">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={m.action.endsWith("approve") || m.action.endsWith("activate") || m.action.endsWith("unsuspend") ? "APPROVED" : "REJECTED"} label={humanize(m.action.replace("kitchen.", ""))} />
              <DateTime value={m.at} relative className="text-[12.5px] text-[#8A9791]" />
            </div>
            {m.reason && <p className="mt-2 text-[#3D4D47]">&ldquo;{m.reason}&rdquo;</p>}
          </div>
        ) : (
          <p className="text-[13.5px] text-[#6B7A74]">No approvals, suspensions or pauses recorded yet.</p>
        )}
      </Section>
      <Section title="Account timeline">
        <KeyValueGrid
          items={[
            { label: "Account created", value: d.account ? <DateTime value={d.account.createdAt} /> : null },
            { label: "Submitted for review", value: d.account?.submittedAt ? <DateTime value={d.account.submittedAt} /> : null },
            { label: "Approved", value: d.account?.approvedAt ? <DateTime value={d.account.approvedAt} /> : null },
            { label: "Last login", value: d.account?.lastLoginAt ? <DateTime value={d.account.lastLoginAt} /> : "Never" },
            { label: "Onboarding step", value: d.account ? humanize(d.account.onboardingStep) : null },
            { label: "Rejection reason", value: d.account?.rejectionReason },
          ]}
        />
      </Section>
      <Card title="Admin actions on this kitchen">
        <EntityActivity entityId={d.kitchen.id} cacheKey="kitchens" />
      </Card>
    </div>
  );
}
