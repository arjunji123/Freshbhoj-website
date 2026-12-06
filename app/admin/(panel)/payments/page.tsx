"use client";

import { useMemo } from "react";
import { Banknote, Coins, CreditCard, Landmark, Megaphone, Percent, ReceiptText, RotateCcw, ShoppingBag, Sparkles, Tag, Truck, Wallet } from "lucide-react";
import { adminDownload, adminGet, type Paged } from "../../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import type { CodReport, CustomerTxn, KitchenTxn, PaymentsSummary } from "../../../../lib/admin/api/payments";
import { formatMoney, formatNumber, istDateString, shiftIstDate } from "../../../../lib/admin/format";
import { BarChart, Card, DataTable, DateTime, DonutChart, EmptyState, ErrorState, FilterBar, Input, LineChart, Money, PageHeader, Skeleton, StatCard, Tabs, cn, type Column, type FilterDef } from "../../_ui";
import { AdvChips, KLink, MoreFilters, Person, apiQuery, pretty, sortFromUrl, useAdvChips, type AdvField } from "../../_commerce/shared";

type View = "overview" | "customer" | "kitchen";

export default function PaymentsPage() {
  const url = useUrlState({ limit: 20 });
  const view = (["overview", "customer", "kitchen"].includes(url.get("view")) ? url.get("view") : "overview") as View;
  const onTab = (id: string) => url.set({ view: id === "overview" ? null : id, reason: null, type: null, kitchenId: null, kitchenName: null, userId: null, userName: null, minAmount: null, maxAmount: null, q: null, sort: null, order: null });
  return (
    <>
      <PageHeader title="Payments" description="Platform money in one place: revenue, wallets, COD and every ledger entry." />
      <Tabs
        className="mb-5"
        ariaLabel="Payments sections"
        value={view}
        onChange={onTab}
        items={[
          { id: "overview", label: "Overview" },
          { id: "customer", label: "Customer transactions" },
          { id: "kitchen", label: "Kitchen transactions" },
        ]}
      />
      {view === "overview" ? <Overview url={url} /> : <Txns key={view} kind={view} url={url} />}
    </>
  );
}

// ── Overview ───────────────────────────────────────────────────────────────
type Url = ReturnType<typeof useUrlState>;

const PRESETS = [
  { id: "today", label: "Today", days: 0 },
  { id: "7d", label: "7 days", days: 6 },
  { id: "30d", label: "30 days", days: 29 },
  { id: "90d", label: "90 days", days: 89 },
] as const;

function RangeBar({ from, to, onChange }: { from: string; to: string; onChange: (from: string, to: string) => void }) {
  const today = istDateString();
  const active = PRESETS.find((p) => from === shiftIstDate(-p.days) && to === today)?.id;
  const monthStart = today.slice(0, 8) + "01";
  const month = from === monthStart && to === today;
  const chip = (on: boolean) => cn("rounded-full border px-3 py-1.5 text-[13px] font-semibold transition", on ? "border-[#12865F] bg-[#E6F6EF] text-[#0C6446]" : "border-[#DDE5E1] bg-white text-[#3D4D47] hover:bg-[#F6F8F7]");
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {PRESETS.map((p) => (
        <button key={p.id} type="button" className={chip(active === p.id)} onClick={() => onChange(shiftIstDate(-p.days), today)}>
          {p.label}
        </button>
      ))}
      <button type="button" className={chip(month)} onClick={() => onChange(monthStart, today)}>
        This month
      </button>
      <div className="flex items-center gap-1.5">
        <Input type="date" aria-label="From" value={from} max={to} onChange={(e) => e.target.value && onChange(e.target.value, to)} className="!w-[148px]" />
        <span className="text-[#8A9791]">→</span>
        <Input type="date" aria-label="To" value={to} min={from} max={today} onChange={(e) => e.target.value && onChange(from, e.target.value)} className="!w-[148px]" />
      </div>
    </div>
  );
}

function Overview({ url }: { url: Url }) {
  const to = url.get("to") || istDateString();
  const from = url.get("from") || shiftIstDate(-29);
  const range = { from, to };
  const tooLong = (Date.parse(to) - Date.parse(from)) / 86_400_000 > 365;
  const s = useAdminQuery<PaymentsSummary>(tooLong ? null : `payments/summary?${from}|${to}`, (signal) => adminGet("/admin/payments/summary", range, { signal }));
  const cod = useAdminQuery<CodReport>(tooLong ? null : `payments/cod?${from}|${to}`, (signal) => adminGet("/admin/payments/cod", range, { signal }));
  const d = s.data;
  const loading = s.isLoading;
  const setRange = (f: string, t: string) => url.set({ from: f, to: t });

  const series = useMemo(() => (d?.timeseries ?? []).map((r) => ({ x: new Date(r.date + "T00:00:00Z").toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }), revenue: r.revenue, commission: r.commission, orders: r.orders })), [d]);
  const spark = (k: "revenue" | "commission" | "orders") => (series.length > 1 ? series.map((r) => r[k]) : undefined);
  const methods = useMemo(() => (d?.grossOrderValueByPaymentMethod ?? []).filter((m) => m.value > 0).map((m) => ({ label: `${m.paymentMethod === "COD" ? "Cash on delivery" : m.paymentMethod} · ${m.orders} orders`, value: m.value })), [d]);
  const codCols = useMemo<Column<CodReport["byKitchen"][number]>[]>(
    () => [
      { id: "name", header: "Kitchen", mobile: "title", cell: (k) => <KLink id={k.kitchenId} name={k.name} /> },
      { id: "orders", header: "COD orders", align: "right", cell: (k) => formatNumber(k.orders) },
      { id: "collected", header: "Cash collected", align: "right", cell: (k) => <b><Money value={k.collected} /></b> },
      { id: "commission", header: "Commission due", align: "right", cell: (k) => <Money value={k.commissionDue} /> },
      { id: "net", header: "Kitchen keeps", align: "right", cell: (k) => <Money value={k.kitchenNet} /> },
    ],
    [],
  );

  if (tooLong) return (<><RangeBar from={from} to={to} onChange={setRange} /><EmptyState tone="error" title="Range too long" description="Pick a range of at most 366 days." /></>);
  return (
    <>
      <RangeBar from={from} to={to} onChange={setRange} />
      {s.error && !d ? (
        <Card><ErrorState message={s.error.message} onRetry={s.refetch} /></Card>
      ) : (
        <div className={cn("transition-opacity", s.isFetching && d && "opacity-70")}>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatCard loading={loading} label="GMV (delivered, excl. tips)" icon={<ShoppingBag />} value={<Money value={d?.gmv} />} hint={`${formatNumber(d?.deliveredOrders)} delivered orders`} spark={spark("revenue")} />
            <StatCard loading={loading} label="Tips (pass-through to kitchens)" icon={<Coins />} value={<Money value={d?.tips} />} hint="Paid to kitchens in full; not revenue or commission" />
            <StatCard loading={loading} label="Commission earned" icon={<Percent />} value={<Money value={d?.commissionEarned} />} hint={`${d?.commissionPercent ?? 10}% of item value after discounts`} spark={spark("commission")} />
            <StatCard loading={loading} label="GST collected" icon={<ReceiptText />} value={<Money value={d?.gstCollected} />} hint="On delivered orders" />
            <StatCard loading={loading} label="Delivery fees" icon={<Truck />} value={<Money value={d?.deliveryFees} />} hint="On delivered orders" />
            <StatCard loading={loading} label="Discounts given" icon={<Tag />} value={<Money value={d?.discountsGiven} />} hint="Coupons + coins" />
            <StatCard loading={loading} label="Refunds" icon={<RotateCcw />} value={<Money value={d?.refunds.amount} />} hint={`${formatNumber(d?.refunds.walletRefunds)} wallet refunds · ${formatNumber(d?.refunds.refundedOrders)} orders`} />
            <StatCard loading={loading} label="Customer top-ups" icon={<Wallet />} value={<Money value={d?.walletTopups.customer.amount} />} hint={`${formatNumber(d?.walletTopups.customer.count)} top-ups`} />
            <StatCard loading={loading} label="Kitchen top-ups" icon={<Coins />} value={<Money value={d?.walletTopups.kitchen.amount} />} hint={`${formatNumber(d?.walletTopups.kitchen.count)} top-ups`} />
            <StatCard loading={loading} label="Customer wallet liability" icon={<Landmark />} value={<Money value={d?.walletLiabilities.customerWallets} />} hint={`${formatNumber(d?.walletLiabilities.customerWalletCount)} wallets · as of now`} />
            <StatCard loading={loading} label="Kitchen wallet balances" icon={<Landmark />} value={<Money value={d?.walletLiabilities.kitchenWallets} />} hint="Ad and premium credit, as of now" />
            <StatCard loading={loading} label="Ad revenue (net)" icon={<Megaphone />} value={<Money value={d?.adRevenue.net} />} hint={d ? `${formatMoney(d.adRevenue.gross)} boosted − ${formatMoney(d.adRevenue.refunded)} refunded` : undefined} />
            <StatCard loading={loading} label="Premium revenue" icon={<Sparkles />} value={<Money value={d?.premiumRevenue.amount} />} hint={`${formatNumber(d?.premiumRevenue.count)} plan purchases`} />
            <StatCard loading={loading} label="COD collected" icon={<Banknote />} value={<Money value={d?.cod.collected} />} hint={`${formatNumber(d?.cod.orders)} cash orders · ${formatMoney(d?.cod.commissionDue)} commission due · incl. ${formatMoney(d?.cod.tips ?? 0)} tips`} />
            <StatCard loading={loading} label="Kitchen payouts paid" icon={<CreditCard />} value={<Money value={d?.kitchenPayouts.paid.amount} />} hint={`${formatNumber(d?.kitchenPayouts.paid.count)} payout${d?.kitchenPayouts.paid.count === 1 ? "" : "s"}`} />
            <StatCard loading={loading} label="Payouts pending" icon={<CreditCard />} value={<Money value={d?.kitchenPayouts.pending.amount} />} hint={`${formatNumber(d?.kitchenPayouts.pending.count)} requested or processing`} />
            <StatCard loading={loading} label="Kitchen net earnings" icon={<Banknote />} value={<Money value={d?.kitchenNetEarnings} />} hint="After commission" />
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            <Card title="Revenue and commission" className="lg:col-span-3">
              {loading ? <Skeleton className="h-[240px] w-full" /> : series.length ? <LineChart data={series} height={240} series={[{ key: "revenue", label: "Revenue (GMV)" }, { key: "commission", label: "Commission" }]} formatValue={(v) => formatMoney(v)} label="Daily revenue and commission" /> : <EmptyState title="No deliveries in this range" />}
            </Card>
            <Card title="Payment methods" className="lg:col-span-2">
              {loading ? <Skeleton className="h-[200px] w-full" /> : methods.length ? <DonutChart data={methods} centerLabel="Order value" centerValue={formatMoney(methods.reduce((a, m) => a + m.value, 0))} formatValue={(v) => formatMoney(v)} /> : <EmptyState title="No orders placed in this range" />}
            </Card>
            <Card title="Delivered orders per day" className="lg:col-span-5">
              {loading ? <Skeleton className="h-[180px] w-full" /> : <BarChart data={series} height={180} series={[{ key: "orders", label: "Orders" }]} formatValue={(v) => formatNumber(Math.round(v))} label="Delivered orders per day" />}
            </Card>
          </div>
        </div>
      )}

      <Card className="mt-4" title="Cash on delivery by kitchen" padded={false}>
        <div className="px-4 pt-3 text-[12.5px] text-[#6B7A74] sm:px-5">{cod.data?.note ?? "COD cash is collected on delivery."} Commission due is what each kitchen owes FreshBhoj on its cash orders.</div>
        <DataTable columns={codCols} rows={cod.data?.byKitchen} rowKey={(k) => k.kitchenId} loading={cod.isLoading} fetching={cod.isFetching} error={cod.error} onRetry={cod.refetch} emptyTitle="No COD deliveries in this range" className="!border-0 !shadow-none" />
      </Card>
      <p className="mt-3 text-[12px] text-[#8A9791]">{from} to {to}, IST days. Revenue figures count delivered orders only; wallet liabilities are as of now.</p>
    </>
  );
}

// ── Transactions ───────────────────────────────────────────────────────────
const REASONS = {
  customer: ["TOPUP", "ORDER_PAYMENT", "SUBSCRIPTION_PAYMENT", "WITHDRAWAL", "REFUND"],
  kitchen: ["TOPUP", "AD_BOOST", "PREMIUM_PLAN", "AD_REFUND"],
};
const FILTERS: FilterDef[] = [
  { type: "select", id: "type", label: "Direction", allLabel: "Credits + debits", options: [{ value: "CREDIT", label: "Credits" }, { value: "DEBIT", label: "Debits" }] },
  { type: "dateRange", label: "Date" },
];

function Txns({ kind, url }: { kind: "customer" | "kitchen"; url: Url }) {
  const path = `/admin/payments/${kind}-transactions`;
  const query = { ...apiQuery(url.params), page: url.getNumber("page", 1), limit: url.getNumber("limit", 20) };
  const sort = sortFromUrl(url.get);
  const q = useAdminQuery<Paged<CustomerTxn | KitchenTxn>>(`payments/${kind}-txns?${JSON.stringify(query)}`, (signal) => adminGet(path, query, { signal }));
  const adv = useMemo<AdvField[]>(() => [kind === "customer" ? { type: "customer", idKey: "userId", nameKey: "userName", label: "Customer" } : { type: "kitchen", idKey: "kitchenId", nameKey: "kitchenName", label: "Kitchen" }, { type: "range", minKey: "minAmount", maxKey: "maxAmount", label: "Amount" }], [kind]);
  const chips = useAdvChips(adv, url.params, url.set);
  const reason = url.get("reason");
  const columns = useMemo<Column<CustomerTxn | KitchenTxn>[]>(
    () => [
      { id: "createdAt", header: "Date", sortable: true, mobile: "title", cell: (t) => <DateTime value={t.createdAt} /> },
      { id: "who", header: kind === "customer" ? "Customer" : "Kitchen", cell: (t) => ("user" in t ? <Person id={t.user.id} name={t.user.fullName} phone={t.user.phone} /> : <KLink id={t.kitchen.id} name={t.kitchen.name} />) },
      { id: "reason", header: "Reason", cell: (t) => <span className="inline-flex items-center rounded-full bg-[#F1F5F3] px-2 py-[3px] text-[12px] font-semibold text-[#3D4D47]">{pretty(t.reason)}</span> },
      { id: "amount", header: "Amount", sortable: true, sortKey: "amountRs", align: "right", cell: (t) => <b className={t.type === "CREDIT" ? "text-[#0C6446]" : "text-[#B42323]"}>{t.type === "CREDIT" ? "+" : "−"}<Money value={t.amountRs} /></b> },
      { id: "balance", header: "Balance after", align: "right", cell: (t) => (t.balanceAfter === null ? "—" : <Money value={t.balanceAfter} muted />) },
      { id: "desc", header: "Description", cell: (t) => <span className="block max-w-[320px] truncate text-[#4A5A54]" title={t.description ?? undefined}>{t.description || "—"}</span> },
      { id: "ref", header: "Reference", defaultHidden: true, cell: (t) => (t.reference ? <code className="text-[12px]">{t.reference.slice(0, 13)}</code> : "—") },
    ],
    [kind],
  );
  return (
    <>
      <div className="mb-3 flex flex-wrap gap-1.5" aria-label="Reason">
        {[null, ...REASONS[kind]].map((r) => (
          <button key={r ?? "all"} type="button" aria-pressed={(reason || null) === r} onClick={() => url.set({ reason: r })} className={cn("rounded-full border px-3 py-1.5 text-[13px] font-semibold transition", (reason || null) === r ? "border-[#12865F] bg-[#E6F6EF] text-[#0C6446]" : "border-[#DDE5E1] bg-white text-[#3D4D47] hover:bg-[#F6F8F7]")}>
            {r ? pretty(r) : "All reasons"}
          </button>
        ))}
      </div>
      <FilterBar filters={FILTERS} values={url.params} onChange={url.set} search={{ placeholder: kind === "customer" ? "Search customer, phone, description, order id…" : "Search kitchen, description, reference…" }} actions={<MoreFilters fields={adv} values={url.params} onChange={url.set} count={chips.length} />} />
      <AdvChips chips={chips} />
      <DataTable
        columns={columns}
        rows={q.data?.items}
        rowKey={(t) => t.id}
        loading={q.isLoading}
        fetching={q.isFetching}
        error={q.error}
        onRetry={q.refetch}
        meta={q.data?.meta}
        onPageChange={(p) => url.set({ page: p }, { push: true })}
        onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort}
        onSortChange={(s) => url.set({ sort: s?.key, order: s?.order })}
        onExport={() => adminDownload(path, { ...query, page: undefined, limit: undefined }, `${kind}-transactions.csv`)}
        storageKey={`txn-${kind}`}
        emptyTitle="No transactions found"
        emptyDescription="Try a different reason or date range."
      />
    </>
  );
}
