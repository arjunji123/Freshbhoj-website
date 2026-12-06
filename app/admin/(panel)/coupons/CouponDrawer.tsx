"use client";

import { Ban, CheckCircle2, Pencil, Trash2 } from "lucide-react";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { couponsApi, type CouponDetail, type Coupon } from "../../../../lib/admin/api/growth";
import { formatDateTime, formatNumber } from "../../../../lib/admin/format";
import { Button, Card, DateTime, Drawer, ErrorState, KeyValueGrid, Money, Skeleton, StatusBadge } from "../../_ui";
import { EntityLink, SectionTitle } from "../../_content/shared";
import { describeOffer } from "./CouponForm";

function Stat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] px-3 py-2.5">
      <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]">{label}</div>
      <div className="mt-0.5 text-[18px] font-bold tabular-nums text-[#0F1F1A]">{value}</div>
    </div>
  );
}

export default function CouponDrawer({ id, onClose, onEdit, onDelete }: { id: string | null; onClose: () => void; onEdit: (c: Coupon) => void; onDelete: (c: Coupon) => void }) {
  const q = useAdminQuery<CouponDetail>(id ? `content/coupons/${id}` : null, (signal) => couponsApi.detail(id!, signal));
  const toggle = useAdminMutation((c: CouponDetail) => couponsApi.setActive(c.id, !c.isActive), {
    successMessage: (_r, c) => (c.isActive ? "Coupon deactivated" : "Coupon activated"),
    invalidate: ["content/coupons"],
  });
  const c = q.data && q.data.id === id ? q.data : undefined;

  return (
    <Drawer
      open={!!id} onClose={onClose} width="lg"
      title={c ? <span className="font-mono tracking-wide">{c.code}</span> : "Coupon"}
      description={c?.title}
      headerExtra={c && <StatusBadge status={c.status} />}
      footer={c && (
        <>
          <Button perm="content:delete" variant="dangerSoft" leftIcon={<Trash2 className="h-4 w-4" />} onClick={() => onDelete(c)} className="mr-auto">Delete</Button>
          <Button perm="content:write" variant="secondary" leftIcon={c.isActive ? <Ban className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />} loading={toggle.loading} onClick={() => toggle.mutate(c)}>{c.isActive ? "Deactivate" : "Activate"}</Button>
          <Button perm="content:write" variant="primary" leftIcon={<Pencil className="h-4 w-4" />} onClick={() => onEdit(c)}>Edit</Button>
        </>
      )}
    >
      {q.error && !c ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !c ? (
        <div className="flex flex-col gap-3"><Skeleton className="h-16" /><Skeleton className="h-40" /><Skeleton className="h-32" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat label="Redemptions" value={formatNumber(c.usage.redemptions)} />
            <Stat label="Customers" value={formatNumber(c.usage.uniqueUsers)} />
            <Stat label="Discount given" value={<Money value={c.usage.discountGivenRs} />} />
            <Stat label="Order revenue" value={<Money value={c.usage.revenueRs} />} />
          </div>
          <SectionTitle>Offer</SectionTitle>
          <KeyValueGrid items={[
            { label: "Customers get", value: describeOffer(c), wide: true },
            { label: "Description", value: c.description, wide: true },
            { label: "Starts", value: formatDateTime(c.validFrom) },
            { label: "Expires", value: formatDateTime(c.validTill) },
            { label: "Usage", value: `${formatNumber(c.usedCount)} of ${c.usageLimit ? formatNumber(c.usageLimit) : "unlimited"}` },
            { label: "Per customer", value: c.perUserLimit === 0 ? "Unlimited" : formatNumber(c.perUserLimit) },
            { label: "Created", value: formatDateTime(c.createdAt) },
            { label: "Switch", value: c.isActive ? "On" : "Off" },
          ]} />
          <SectionTitle>Recent orders</SectionTitle>
          {c.recentOrders.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#6B7A74]">Nobody has used this coupon yet.</p>
          ) : (
            <Card padded={false}>
              <ul className="divide-y divide-[#EEF2F0]">
                {c.recentOrders.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-[#0F1F1A]">#{o.orderNumber}{o.user && <> <span className="font-normal text-[#8A9791]">by</span> <EntityLink kind="users" id={o.user.id}>{o.user.fullName || "Customer"}</EntityLink></>}</div>
                      <DateTime value={o.createdAt} className="text-[12px] text-[#8A9791]" />
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-semibold tabular-nums"><Money value={o.totalAmount} /></div>
                      <div className="text-[12px] text-[#0C6446]">saved <Money value={Math.max(o.discount - o.coinsRedeemed, 0)} /></div>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </Drawer>
  );
}
