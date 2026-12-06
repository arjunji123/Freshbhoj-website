"use client";

import Link from "next/link";
import { useState } from "react";
import { Pause, Play, Square } from "lucide-react";
import { useAdminMutation, useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { adsApi, type AdDetail } from "../../../../lib/admin/api/growth";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "../../../../lib/admin/format";
import { BarChart, Button, Card, ConfirmDialog, DateTime, Drawer, ErrorState, KeyValueGrid, Money, Skeleton, StatusBadge } from "../../_ui";
import { EntityLink, SectionTitle, dayLabel } from "../../_content/shared";

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-[#E6ECE9] bg-[#FAFCFB] px-3 py-2.5">
      <div className="text-[11.5px] font-semibold uppercase tracking-wide text-[#8A9791]">{label}</div>
      <div className="mt-0.5 text-[18px] font-bold tabular-nums text-[#0F1F1A]">{value}</div>
      {sub && <div className="text-[12px] text-[#6B7A74]">{sub}</div>}
    </div>
  );
}
const REASON_LABEL: Record<string, string> = { AD_BOOST: "Ad budget charged", AD_REFUND: "Unspent budget refunded" };

export default function AdDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const q = useAdminQuery<AdDetail>(id ? `content/ads/${id}` : null, (signal) => adsApi.detail(id!, signal));
  const [confirm, setConfirm] = useState<null | "stop">(null);
  const act = useAdminMutation((vars: { fn: "stop" | "pause" | "resume" }) => adsApi.act(id!, vars.fn), {
    successMessage: (_r, v) => ({ stop: "Campaign stopped. Unspent budget refunded to the kitchen wallet.", pause: "Campaign paused", resume: "Campaign resumed" })[v.fn],
    invalidate: ["content/ads"],
  });
  const c = q.data && q.data.id === id ? q.data : undefined;
  const remaining = c && c.totalBudgetRs != null ? Math.max(c.totalBudgetRs - c.accruedSpendRs, 0) : null;
  const chart = (c?.dailyStats ?? []).map((d) => ({ x: dayLabel(d.date), impressions: d.impressions, clicks: d.clicks }));

  return (
    <Drawer
      open={!!id} onClose={onClose} width="xl" title={c ? c.kitchen.name : "Campaign"} description={c ? `Reel: ${c.reel.caption || "Untitled reel"}` : undefined}
      headerExtra={c && <StatusBadge status={c.status} />}
      footer={c && c.status !== "ENDED" && (
        <>
          <Button perm="content:write" variant="dangerSoft" leftIcon={<Square className="h-4 w-4" />} onClick={() => setConfirm("stop")} className="mr-auto">Stop campaign</Button>
          {c.status === "ACTIVE" && <Button perm="content:write" variant="secondary" leftIcon={<Pause className="h-4 w-4" />} loading={act.loading} onClick={() => act.mutate({ fn: "pause" })}>Pause</Button>}
          {c.status === "PAUSED" && <Button perm="content:write" variant="primary" leftIcon={<Play className="h-4 w-4" />} loading={act.loading} onClick={() => act.mutate({ fn: "resume" })}>Resume</Button>}
        </>
      )}
    >
      {q.error && !c ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !c ? (
        <div className="flex flex-col gap-3"><Skeleton className="h-20" /><Skeleton className="h-48" /><Skeleton className="h-32" /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            <Stat label="Impressions" value={formatNumber(c.impressions)} />
            <Stat label="Clicks" value={formatNumber(c.clicks)} sub={`${c.ctrPct}% CTR`} />
            <Stat label="Spent" value={<Money value={c.accruedSpendRs} />} sub={c.totalBudgetRs != null ? `of ${formatMoney(c.totalBudgetRs)}` : undefined} />
            <Stat label="Attributed orders" value={formatNumber(c.attributedOrders)} />
            <Stat label="Attributed revenue" value={<Money value={c.attributedRevenueRs} />} />
            <Stat label="Return on spend" value={c.accruedSpendRs > 0 ? `${(c.attributedRevenueRs / c.accruedSpendRs).toFixed(1)}x` : "—"} />
          </div>

          <SectionTitle>Daily performance</SectionTitle>
          <Card padded={false}>
            <div className="p-3 sm:p-4">
              {chart.length ? <BarChart data={chart} series={[{ key: "impressions", label: "Impressions" }, { key: "clicks", label: "Clicks" }]} height={200} label="Daily impressions and clicks" /> : <p className="py-8 text-center text-[13px] text-[#6B7A74]">No impressions recorded yet.</p>}
            </div>
          </Card>

          <SectionTitle>Campaign</SectionTitle>
          <KeyValueGrid items={[
            { label: "Kitchen", value: <EntityLink kind="kitchens" id={c.kitchen.id}>{c.kitchen.name}</EntityLink> },
            { label: "City", value: c.kitchen.city },
            { label: "Daily budget", value: <Money value={c.dailyBudgetRs} /> },
            { label: "Duration", value: c.durationDays ? `${c.durationDays} days` : "Open-ended" },
            { label: "Total budget", value: c.totalBudgetRs != null ? <Money value={c.totalBudgetRs} /> : "—" },
            { label: "Ends", value: c.endDate ? formatDate(c.endDate) : "—" },
            { label: "Created", value: formatDateTime(c.createdAt) },
            { label: c.status === "PAUSED" ? "Paused" : "Ended", value: c.status === "PAUSED" ? formatDateTime(c.pausedAt) : c.endedAt ? formatDateTime(c.endedAt) : "—" },
          ]} />
          <p className="mt-3 text-[12.5px]"><Link href={`/admin/ads?kitchenId=${c.kitchen.id}`} className="font-semibold text-[#12865F] hover:underline" onClick={onClose}>All campaigns for this kitchen</Link></p>

          <SectionTitle>Wallet ledger</SectionTitle>
          {c.walletTransactions.length === 0 ? (
            <p className="rounded-xl border border-dashed border-[#DDE5E1] px-4 py-6 text-center text-[13px] text-[#6B7A74]">No wallet movements are linked to this campaign.</p>
          ) : (
            <Card padded={false}>
              <ul className="divide-y divide-[#EEF2F0]">
                {c.walletTransactions.map((t, i) => {
                  const credit = t.type === "CREDIT";
                  return (
                    <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#0F1F1A]">{REASON_LABEL[t.reason] ?? t.reason.replace(/_/g, " ").toLowerCase()}</div>
                        <div className="truncate text-[12px] text-[#8A9791]">{t.description ?? "—"} · <DateTime value={t.createdAt} /></div>
                      </div>
                      <span className={`shrink-0 font-semibold tabular-nums ${credit ? "text-[#0C6446]" : "text-[#B42323]"}`}>{credit ? "+" : "−"}{formatMoney(t.amountRs)}</span>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </>
      )}
      <ConfirmDialog
        open={confirm === "stop"} onClose={() => setConfirm(null)} tone="danger" title="Stop this campaign?" confirmLabel="Stop campaign"
        description={<>The campaign ends immediately and cannot be restarted. Any <b>unspent prepaid budget{remaining != null ? ` (up to ${formatMoney(remaining)})` : ""}</b> is refunded to the kitchen&apos;s wallet, once. Spend already delivered is kept.</>}
        onConfirm={() => act.mutateAsync({ fn: "stop" })}
      />
    </Drawer>
  );
}
