"use client";

import { useMemo } from "react";
import { Coins, Gift, UserPlus, Users, X } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { referralsApi, type Referral, type TopReferrer } from "../../../../lib/admin/api/growth";
import { formatNumber } from "../../../../lib/admin/format";
import { DataTable, DateTime, FilterBar, PageHeader, StatCard, StatusBadge, Tabs, type Column, type FilterDef } from "../../_ui";
import { EntityLink, Stack, useListQuery } from "../../_content/shared";

const FILTERS: FilterDef[] = [
  { type: "select", id: "status", label: "Status", options: [{ value: "REWARDED", label: "Rewarded" }, { value: "JOINED", label: "Joined" }] },
  { type: "dateRange", label: "Joined" },
];
const coins = (n: number) => (n ? `${formatNumber(n)} coins` : "—");

export default function ReferralsPage() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "joinedAt", order: "desc" });
  const tab = url.get("tab") === "top" ? "top" : "pairs";
  const top = Number(url.get("top")) || 10;
  const q = useAdminQuery(`content/referrals?${JSON.stringify(query)}`, (signal) => referralsApi.list(query, signal), { enabled: tab === "pairs" });
  // Totals come with the list; keep a stable copy for the strip while on the Top tab.
  const totalsQ = useAdminQuery("content/referrals?totals", (signal) => referralsApi.list({ limit: 1 }, signal));
  const topQ = useAdminQuery(`content/referrals/top?${top}`, (signal) => referralsApi.top(top, signal), { enabled: tab === "top" });
  const totals = (q.data ?? totalsQ.data)?.totals;
  const referrerId = url.get("referrerId");

  const pairCols = useMemo<Column<Referral>[]>(() => [
    { id: "referrer", header: "Referrer", mobile: "title", cell: (r) => <Stack primary={<EntityLink kind="users" id={r.referrer.id}>{r.referrer.name || "Customer"}</EntityLink>} secondary={r.referrer.phone} /> },
    { id: "referred", header: "Referred friend", cell: (r) => <Stack primary={<EntityLink kind="users" id={r.referred.id}>{r.referred.name || "Customer"}</EntityLink>} secondary={r.referred.phone} /> },
    { id: "status", header: "Status", cell: (r) => <StatusBadge status={r.status} tone={r.status === "REWARDED" ? "green" : "amber"} /> },
    { id: "joinedAt", header: "Joined", sortable: true, cell: (r) => <DateTime value={r.joinedAt} relative /> },
    { id: "toReferrer", header: "To referrer", align: "right", cell: (r) => <span className="tabular-nums">{coins(r.coinsToReferrer)}</span> },
    { id: "toReferred", header: "To friend", align: "right", cell: (r) => <span className="tabular-nums">{coins(r.coinsToReferred)}</span> },
    { id: "coinsPaid", header: "Total coins", sortable: true, align: "right", cell: (r) => <b className="tabular-nums">{coins(r.coinsPaid)}</b> },
  ], []);
  const topCols = useMemo<Column<TopReferrer>[]>(() => [
    { id: "rank", header: "#", width: "48px", mobile: "hide", cell: (r) => <span className="tabular-nums text-[#8A9791]">{(topQ.data?.items.indexOf(r) ?? 0) + 1}</span> },
    { id: "name", header: "Referrer", mobile: "title", cell: (r) => <Stack primary={<EntityLink kind="users" id={r.id}>{r.name || "Customer"}</EntityLink>} secondary={r.phone} /> },
    { id: "code", header: "Code", cell: (r) => <span className="font-mono text-[12.5px]">{r.referralCode ?? "—"}</span> },
    { id: "referrals", header: "Friends referred", align: "right", cell: (r) => <b className="tabular-nums">{formatNumber(r.referrals)}</b> },
    { id: "coins", header: "Coins earned", align: "right", cell: (r) => <span className="tabular-nums">{formatNumber(r.coinsEarned)}</span> },
  ], [topQ.data]);

  return (
    <>
      <PageHeader title="Referrals" description="Who invited whom, and the coins paid out for it." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Referred friends" value={formatNumber(totals?.referrals)} icon={<UserPlus />} loading={!totals} hint="Joined with a code" />
        <StatCard label="Coins to referrers" value={formatNumber(totals?.coinsToReferrers)} icon={<Gift />} loading={!totals} hint="Rewards earned" />
        <StatCard label="Coins to friends" value={formatNumber(totals?.coinsToReferred)} icon={<Users />} loading={!totals} hint="Welcome bonuses" />
        <StatCard label="Total coins paid" value={formatNumber(totals?.totalCoinsPaid)} icon={<Coins />} loading={!totals} hint="All referral coins" />
      </div>
      <Tabs items={[{ id: "pairs", label: "Referrals" }, { id: "top", label: "Top referrers" }]} value={tab} onChange={(id) => url.set({ tab: id === "pairs" ? null : id }, { keepPage: false })} className="mb-3" ariaLabel="Referral views" />
      {tab === "pairs" ? (
        <>
          <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: "Search name or phone…" }} />
          {referrerId && (
            <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-[#E6F6EF] py-1 pl-3 pr-1.5 text-[13px] font-semibold text-[#0C6446]">
              Only friends of {q.data?.items.find((r) => r.referrer.id === referrerId)?.referrer.name ?? "one referrer"}
              <button type="button" aria-label="Clear referrer filter" onClick={() => url.set({ referrerId: null })} className="rounded-full p-1 hover:bg-white/60"><X className="h-3.5 w-3.5" /></button>
            </div>
          )}
          <DataTable
            columns={pairCols} rows={q.data?.items} rowKey={(r) => r.referred.id} loading={q.isLoading} fetching={q.isFetching} error={q.error} onRetry={q.refetch}
            meta={q.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
            sort={sort} onSortChange={onSortChange} onExport={() => adminDownload("/admin/content/referrals", query, "referrals.csv")} storageKey="referrals"
            emptyTitle="No referrals yet" emptyDescription="When a customer joins with a friend's referral code, the pair shows up here."
          />
        </>
      ) : (
        <DataTable
          columns={topCols} rows={topQ.data?.items} rowKey={(r) => r.id} loading={topQ.isLoading} fetching={topQ.isFetching} error={topQ.error} onRetry={topQ.refetch}
          onRowClick={(r) => url.set({ tab: null, referrerId: r.id })}
          toolbar={<label className="flex items-center gap-2 text-[13px] text-[#5B6B65]">Show top
            <select value={top} onChange={(e) => url.set({ top: e.target.value === "10" ? null : e.target.value })} className="h-8 rounded-lg border border-[#DDE5E1] bg-white px-2 text-[13px]">{[10, 25, 50].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>}
          emptyTitle="No referrers yet" emptyDescription="Customers who bring friends in will be ranked here."
        />
      )}
    </>
  );
}
