"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowUpRight, Banknote, BadgeCheck, CheckCircle2, ChefHat, ClipboardList, Clock, LifeBuoy, Percent, RefreshCw, ShoppingBag, Trophy, Users, Wallet } from "lucide-react";
import { dashboardApi, type DashMetric, type DashRange, type DashTop, type Kpi, type KpiKey, type TopBy, type TopCustomer, type TopKitchen, type TopMeal } from "../../../lib/admin/api/dashboard";
import { formatCompact, formatMoney, formatNumber } from "../../../lib/admin/format";
import { adminCache, useAdminQuery } from "../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../lib/admin/useUrlState";
import { AreaChart, Card, DateTime, DonutChart, EmptyState, ErrorState, IconButton, Money, PageHeader, Skeleton, StatCard, StatusBadge, Tabs, cn } from "../_ui";

const RANGES: { id: DashRange; label: string; long: string }[] = [
  { id: "today", label: "Today", long: "today" },
  { id: "7d", label: "7 days", long: "last 7 days" },
  { id: "30d", label: "30 days", long: "last 30 days" },
  { id: "90d", label: "90 days", long: "last 90 days" },
];
const REFRESH_MS = 60_000;
const OPTS = { refreshInterval: REFRESH_MS };

const pretty = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());
const shortDay = (iso: string) => {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1]}`;
};
const PAY: Record<string, string> = { COD: "Cash on delivery", UPI: "UPI", WALLET: "Wallet", CARD: "Card", NETBANKING: "Net banking" };
const rupeeCompact = (v: number) => `₹${formatCompact(v)}`;

function RangeSwitch({ value, onChange }: { value: DashRange; onChange: (r: DashRange) => void }) {
  return (
    <div role="radiogroup" aria-label="Date range" className="inline-flex rounded-lg border border-[#DDE5E1] bg-white p-0.5">
      {RANGES.map((r) => (
        <button
          key={r.id}
          type="button"
          role="radio"
          aria-checked={value === r.id}
          onClick={() => onChange(r.id)}
          className={cn("h-8 rounded-md px-3 text-[13px] font-semibold transition-colors", value === r.id ? "bg-[#12865F] text-white shadow-sm" : "text-[#5B6B65] hover:bg-[#F1F5F3]")}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

/** Retry-able error inside a card (one widget failing never takes the page down). */
function Widget({ q, children, skeleton }: { q: { data: unknown; error?: Error; isLoading: boolean; refetch: () => Promise<void> }; children: ReactNode; skeleton: ReactNode }) {
  if (q.isLoading) return <>{skeleton}</>;
  if (!q.data && q.error) return <ErrorState className="py-8" message={q.error.message} onRetry={() => void q.refetch()} />;
  return <>{children}</>;
}

// ── Needs attention ─────────────────────────────────────────────────────────

function Attention({ q }: { q: ReturnType<typeof useOverview> }) {
  const a = q.data?.attention;
  const items = a
    ? [
        { key: "k", label: "Kitchens awaiting review", n: a.kitchensAwaitingReview, href: "/admin/kitchens?accountStatus=UNDER_REVIEW", icon: <ChefHat /> },
        { key: "w", label: "Pending withdrawals", n: a.pendingWithdrawals, href: "/admin/withdrawals?status=PENDING", icon: <Wallet /> },
        { key: "p", label: "Pending payouts", n: a.pendingPayouts, href: "/admin/payouts?status=REQUESTED", icon: <Banknote /> },
        { key: "f", label: "FSSAI requests in progress", n: a.pendingFssaiRequests, href: "/admin/fssai?queue=true", icon: <BadgeCheck /> },
        { key: "s", label: "Open support escalations", n: a.openSupportEscalations, href: "/admin/support?status=OPEN", icon: <LifeBuoy /> },
        { key: "o", label: `Orders stuck over ${a.ordersStuckThresholdMinutes} min`, n: a.ordersStuck, href: "/admin/orders?status=PENDING_PAYMENT,PLACED", icon: <Clock /> },
      ]
    : [];
  const total = items.reduce((s, i) => s + i.n, 0);
  return (
    <Card
      title={
        <span className="flex items-center gap-2">
          Needs attention
          {a && (total > 0 ? <span className="rounded-full bg-[#FFF4D9] px-2 py-0.5 text-[12px] font-bold text-[#8A5A00]">{total}</span> : <span className="inline-flex items-center gap-1 rounded-full bg-[#E6F6EF] px-2 py-0.5 text-[12px] font-bold text-[#0C6446]"><CheckCircle2 className="h-3.5 w-3.5" />All clear</span>)}
        </span>
      }
      padded={false}
    >
      {!q.data && q.error ? (
        <ErrorState className="py-6" message={q.error.message} onRetry={() => void q.refetch()} />
      ) : (
        <div className="grid grid-cols-1 gap-px bg-[#EEF2F0] grid-cols-2 lg:grid-cols-3">
          {q.isLoading
            ? Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="bg-white p-4">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="mt-3 h-7 w-12" />
                </div>
              ))
            : items.map((i) => (
                <Link key={i.key} href={i.href} className="group flex min-w-0 flex-col gap-2 bg-white p-4 transition-colors hover:bg-[#F8FBFA]">
                  <div className="flex items-center gap-2 text-[12.5px] font-semibold text-[#5B6B65]">
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md [&>svg]:h-3.5 [&>svg]:w-3.5", i.n > 0 ? "bg-[#FFF4D9] text-[#8A5A00]" : "bg-[#EEF2F0] text-[#8A9791]")}>{i.icon}</span>
                    <span className="line-clamp-2 leading-tight">{i.label}</span>
                  </div>
                  <div className="flex items-end justify-between">
                    <span className={cn("text-[26px] font-bold leading-none tabular-nums", i.n > 0 ? "text-[#0F1F1A]" : "text-[#B5C0BB]")}>{formatNumber(i.n)}</span>
                    <ArrowUpRight className="h-4 w-4 text-[#B5C0BB] transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#12865F]" />
                  </div>
                </Link>
              ))}
        </div>
      )}
    </Card>
  );
}

// ── Data hooks ──────────────────────────────────────────────────────────────

function useOverview(range: DashRange) {
  return useAdminQuery(`dash-overview:${range}`, (s) => dashboardApi.overview(range, s), OPTS);
}
function useSeries(metric: DashMetric, range: DashRange) {
  // "Today" is a single point: show the last 7 days for trend context.
  const r: DashRange = range === "today" ? "7d" : range;
  return useAdminQuery(`dash-ts:${metric}:${r}`, (s) => dashboardApi.timeseries(metric, r, s), OPTS);
}

// ── KPI grid ────────────────────────────────────────────────────────────────

function Kpis({ range, q }: { range: DashRange; q: ReturnType<typeof useOverview> }) {
  const orders = useSeries("orders", range);
  const gmv = useSeries("gmv", range);
  const users = useSeries("users", range);
  const commission = useSeries("commission", range);
  const k = q.data?.kpis;
  const days = q.data?.period.days;
  const deltaLabel = range === "today" ? "vs yesterday" : `vs previous ${days ?? ""} days`;
  const spark = (s: { data?: { points: { value: number }[] } }) => s.data?.points.map((p) => p.value);

  const card = (label: string, key: KpiKey, fmt: (v: number) => ReactNode, icon: ReactNode, o: { invert?: boolean; spark?: number[]; hint?: string; unit?: "pct" } = {}) => {
    const kpi: Kpi | undefined = k?.[key];
    let delta = kpi?.deltaPct ?? null;
    if (kpi && o.unit === "pct") delta = null;
    const hint = kpi && delta === null ? (o.unit === "pct" ? `${kpi.previous}% previously` : kpi.previous === 0 && kpi.current > 0 ? "Nothing in previous period" : o.hint ?? "No change") : undefined;
    return <StatCard key={key} label={label} loading={q.isLoading} value={kpi ? fmt(kpi.current) : ""} delta={delta} deltaLabel={deltaLabel} hint={hint} invertDelta={o.invert} icon={icon} spark={o.spark} />;
  };

  if (!q.data && q.error) return <Card><ErrorState className="py-6" message={q.error.message} onRetry={() => void q.refetch()} /></Card>;
  return (
    <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
      {card("Revenue (GMV, excl. tips)", "gmvRs", (v) => <Money value={v} />, <Banknote />, { spark: spark(gmv) })}
      {card("Tips (pass-through to kitchens)", "tipsRs", (v) => <Money value={v} />, <Wallet />)}
      {card("Orders", "orders", (v) => formatNumber(v), <ClipboardList />, { spark: spark(orders) })}
      {card("New customers", "newUsers", (v) => formatNumber(v), <Users />, { spark: spark(users) })}
      {card("Platform commission", "platformCommissionRs", (v) => <Money value={v} />, <Percent />, { spark: spark(commission) })}
      {card("Delivered orders", "deliveredOrders", (v) => formatNumber(v), <ShoppingBag />)}
      {card("Avg order value", "avgOrderValueRs", (v) => <Money value={v} />, <Banknote />)}
      {card("Active customers", "activeUsers", (v) => formatNumber(v), <Users />)}
      {card("New kitchens", "newKitchens", (v) => formatNumber(v), <ChefHat />)}
      {card("Cancellation rate", "cancellationRatePct", (v) => `${v}%`, <AlertTriangle />, { invert: true, unit: "pct" })}
      {card("Refunds", "refundsRs", (v) => <Money value={v} />, <Wallet />, { invert: true })}
      {card("Wallet top-ups", "walletTopupsRs", (v) => <Money value={v} />, <Wallet />)}
      {card("Refunded orders", "refundedOrders", (v) => formatNumber(v), <ClipboardList />, { invert: true })}
    </div>
  );
}

// ── Main chart ──────────────────────────────────────────────────────────────

const METRICS: { id: DashMetric; label: string; money: boolean }[] = [
  { id: "gmv", label: "Revenue", money: true },
  { id: "orders", label: "Orders", money: false },
  { id: "users", label: "New users", money: false },
  { id: "commission", label: "Commission", money: true },
];

function MainChart({ range }: { range: DashRange }) {
  const [metric, setMetric] = useState<DashMetric>("gmv");
  const q = useSeries(metric, range);
  const m = METRICS.find((x) => x.id === metric)!;
  const data = useMemo(() => (q.data?.points ?? []).map((p) => ({ x: shortDay(p.date), value: p.value })), [q.data]);
  const fmt = m.money ? rupeeCompact : (v: number) => formatCompact(v);
  return (
    <Card
      className="xl:col-span-2"
      title={
        <span>
          {m.label} over time
          {range === "today" && <span className="ml-2 text-[12px] font-medium text-[#8A9791]">last 7 days</span>}
        </span>
      }
      actions={q.data && <span className="text-[13px] font-semibold tabular-nums text-[#0F1F1A]">{m.money ? formatMoney(q.data.total) : formatNumber(q.data.total)} <span className="font-normal text-[#8A9791]">total</span></span>}
    >
      <Tabs items={METRICS.map((x) => ({ id: x.id, label: x.label }))} value={metric} onChange={(id) => setMetric(id as DashMetric)} className="mb-4" ariaLabel="Chart metric" />
      <div className="relative min-h-[340px]">
        <Widget q={q} skeleton={<Skeleton className="h-[340px] w-full" />}>
          <div className={cn("transition-opacity", q.isPlaceholder && "opacity-50")}>
            <AreaChart data={data} series={[{ key: "value", label: m.label }]} height={340} formatValue={fmt} label={`${m.label} by day`} />
          </div>
        </Widget>
      </div>
    </Card>
  );
}

// ── Breakdowns ──────────────────────────────────────────────────────────────

function BarList({ rows, format }: { rows: { label: string; value: number; sub?: string }[]; format?: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (!rows.length) return <EmptyState className="py-8" title="No data" description="Nothing recorded in this period." />;
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.label}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-[13px]">
            <span className="min-w-0 truncate font-medium text-[#2B3A35]">{r.label}</span>
            <span className="shrink-0 font-semibold tabular-nums text-[#0F1F1A]">
              {(format ?? formatNumber)(r.value)}
              {r.sub && <span className="ml-1.5 font-normal text-[#8A9791]">{r.sub}</span>}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#EEF2F0]">
            <div className="h-full rounded-full bg-[#12865F] transition-[width] duration-500" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

const STATUS_COLORS: Record<string, string> = { DELIVERED: "#12865F", CANCELLED: "#D14343", PLACED: "#F2A900", CONFIRMED: "#1E7BD8", PREPARING: "#7C54D6", OUT_FOR_DELIVERY: "#0E9AA7", READY: "#5B8DEF" };

function Breakdowns({ range }: { range: DashRange }) {
  const q = useAdminQuery(`dash-bd:${range}`, (s) => dashboardApi.breakdowns(range, s), OPTS);
  const [geo, setGeo] = useState("orders");
  const d = q.data;
  const skeleton = <Skeleton className="h-[180px] w-full" />;
  const totalOrders = d?.ordersByStatus.reduce((s, r) => s + r.count, 0) ?? 0;
  return (
    <div className={cn("grid grid-cols-1 gap-4 transition-opacity md:grid-cols-2", q.isPlaceholder && "opacity-60")}>
      <Card title="Orders by status">
        <Widget q={q} skeleton={skeleton}>
          {d && d.ordersByStatus.length ? (
            <DonutChart data={d.ordersByStatus.map((r) => ({ label: pretty(r.status), value: r.count, color: STATUS_COLORS[r.status] }))} centerLabel="Orders" centerValue={String(totalOrders)} formatValue={(v) => formatNumber(v)} />
          ) : (
            <EmptyState className="py-8" title="No orders yet" description="Orders placed in this period show up here." />
          )}
        </Widget>
      </Card>
      <Card title="Payment method">
        <Widget q={q} skeleton={skeleton}>
          {d && d.ordersByPaymentMethod.length ? (
            <DonutChart data={d.ordersByPaymentMethod.map((r) => ({ label: PAY[r.method] ?? pretty(r.method), value: r.count }))} centerLabel="Orders" centerValue={String(totalOrders)} formatValue={(v) => formatNumber(v)} />
          ) : (
            <EmptyState className="py-8" title="No orders yet" />
          )}
        </Widget>
      </Card>
      <Card
        title="By city"
        actions={<Tabs items={[{ id: "orders", label: "Orders" }, { id: "gmv", label: "Revenue" }, { id: "users", label: "New users" }]} value={geo} onChange={setGeo} className="border-b-0" ariaLabel="City metric" />}
      >
        <Widget q={q} skeleton={skeleton}>
          {d && (
            <BarList
              rows={
                geo === "users"
                  ? d.userGrowthByCity.slice(0, 7).map((r) => ({ label: r.city, value: r.newUsers }))
                  : geo === "gmv"
                    ? [...d.ordersByCity].sort((a, b) => b.gmvRs - a.gmvRs).slice(0, 7).map((r) => ({ label: r.city, value: r.gmvRs }))
                    : d.ordersByCity.slice(0, 7).map((r) => ({ label: r.city, value: r.count, sub: formatMoney(r.gmvRs) }))
              }
              format={geo === "gmv" ? (v) => formatMoney(v) : undefined}
            />
          )}
        </Widget>
      </Card>
      <Card title="Meal slots" actions={<span className="text-[12px] text-[#8A9791]">items ordered</span>}>
        <Widget q={q} skeleton={skeleton}>
          {d && <BarList rows={d.orderItemsByMealSlot.map((r) => ({ label: pretty(r.slot), value: r.items }))} />}
        </Widget>
      </Card>
    </div>
  );
}

// ── Leaderboards ────────────────────────────────────────────────────────────

type Row = { key: string; rank: number; title: string; sub?: string; value: number; valueLabel: ReactNode; meta?: string; href: string };

function Leaderboard({ range }: { range: DashRange }) {
  const [by, setBy] = useState<TopBy>("kitchens");
  const q = useAdminQuery<DashTop<TopKitchen | TopMeal | TopCustomer>>(`dash-top:${by}:${range}`, (s) => dashboardApi.top(by, range, 7, s), OPTS);
  const rows: Row[] = useMemo(() => {
    const items = q.data?.by === by ? q.data.items : [];
    return items.map((it, i) => {
      if (by === "kitchens") {
        const k = it as TopKitchen;
        return { key: k.id, rank: i + 1, title: k.name, sub: `${k.city ?? "—"} · ${k.orders} orders`, value: k.gmvRs, valueLabel: formatMoney(k.gmvRs), href: `/admin/kitchens?q=${encodeURIComponent(k.name)}` };
      }
      if (by === "meals") {
        const m = it as TopMeal;
        return { key: m.mealId, rank: i + 1, title: m.name, sub: `${m.kitchen} · ${m.orders} orders`, value: m.quantity, valueLabel: `${formatNumber(m.quantity)} sold`, meta: formatMoney(m.revenueRs), href: `/admin/meals?q=${encodeURIComponent(m.name)}` };
      }
      const c = it as TopCustomer;
      return { key: c.id, rank: i + 1, title: c.name || c.phone, sub: `${c.city ?? "—"} · ${c.orders} orders`, value: c.spendRs, valueLabel: formatMoney(c.spendRs), href: `/admin/users?q=${encodeURIComponent(c.phone)}` };
    });
  }, [q.data, by]);
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <Card title="Leaderboard" actions={<Trophy className="h-4 w-4 text-[#8A9791]" />}>
      <Tabs items={[{ id: "kitchens", label: "Kitchens" }, { id: "meals", label: "Dishes" }, { id: "customers", label: "Customers" }]} value={by} onChange={(id) => setBy(id as TopBy)} className="mb-3" ariaLabel="Leaderboard" />
      <div className="min-h-[300px]">
        <Widget q={q} skeleton={<ListSkeleton rows={6} />}>
          {rows.length === 0 && !q.isPlaceholder ? (
            <EmptyState className="py-10" title="No orders in this period" description="Rankings appear once orders come in." />
          ) : (
            <ol className={cn("space-y-1 transition-opacity", (q.isPlaceholder || q.data?.by !== by) && "opacity-50")}>
              {rows.map((r) => (
                <li key={r.key}>
                  <Link href={r.href} className="group relative flex items-center gap-3 overflow-hidden rounded-lg px-2 py-2 transition-colors hover:bg-[#F6F8F7]">
                    <span className={cn("grid h-6 w-6 shrink-0 place-items-center rounded-md text-[12px] font-bold tabular-nums", r.rank === 1 ? "bg-[#FFF4D9] text-[#8A5A00]" : "bg-[#EEF2F0] text-[#5B6B65]")}>{r.rank}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-[#0F1F1A]">{r.title}</span>
                      <span className="block truncate text-[12px] text-[#8A9791]">{r.sub}</span>
                      <span className="mt-1.5 block h-1 overflow-hidden rounded-full bg-[#EEF2F0]"><span className="block h-full rounded-full bg-[#12865F]/70" style={{ width: `${(r.value / max) * 100}%` }} /></span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[13.5px] font-bold tabular-nums text-[#0F1F1A]">{r.valueLabel}</span>
                      {r.meta && <span className="block text-[12px] tabular-nums text-[#8A9791]">{r.meta}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          )}
        </Widget>
      </div>
    </Card>
  );
}

function ListSkeleton({ rows }: { rows: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <Skeleton className="h-6 w-6 !rounded-md" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-4 w-16" />
        </div>
      ))}
    </div>
  );
}

// ── Recent activity ─────────────────────────────────────────────────────────

function Recent() {
  const q = useAdminQuery("dash-recent", (s) => dashboardApi.recent(s), OPTS);
  const d = q.data;
  const row = (key: string, href: string, title: ReactNode, sub: ReactNode, right: ReactNode, when: string | null | undefined) => (
    <li key={key}>
      <Link href={href} className="flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-[#F6F8F7]">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13.5px] font-semibold text-[#0F1F1A]">{title}</span>
          <span className="block truncate text-[12px] text-[#8A9791]">{sub}</span>
        </span>
        <span className="flex shrink-0 flex-col items-end gap-1">
          {right}
          <span className="text-[11.5px] text-[#8A9791]"><DateTime value={when} relative /></span>
        </span>
      </Link>
    </li>
  );
  const sk = <ListSkeleton rows={6} />;
  const list = (items: ReactNode[], empty: string, cta: string, href: string) => (
    <>
      {items.length ? <ul className="-mx-2 space-y-0.5">{items.slice(0, 7)}</ul> : <EmptyState className="py-10" title={empty} />}
      <Link href={href} className="mt-2 inline-flex items-center gap-1 text-[13px] font-semibold text-[#12865F] hover:underline">{cta}<ArrowUpRight className="h-3.5 w-3.5" /></Link>
    </>
  );
  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
      <Card title="Recent orders">
        <Widget q={q} skeleton={sk}>
          {d && list(d.orders.map((o) => row(o.id, `/admin/orders?q=${encodeURIComponent(o.orderNumber)}`, <>#{o.orderNumber} <span className="font-normal text-[#8A9791]">· {formatMoney(o.totalRs)}</span></>, `${o.user?.fullName ?? "Customer"} · ${o.kitchen?.name ?? "—"}`, <StatusBadge status={o.status} />, o.createdAt)), "No orders yet", "All orders", "/admin/orders")}
        </Widget>
      </Card>
      <Card title="New signups">
        <Widget q={q} skeleton={sk}>
          {d && list(d.signups.map((u) => row(u.id, `/admin/users?q=${encodeURIComponent(u.phone)}`, u.fullName || u.phone, `${u.city ?? "No city"} · ${u.phone}`, <StatusBadge status={u.status} />, u.createdAt)), "No signups yet", "All users", "/admin/users")}
        </Widget>
      </Card>
      <Card title="Kitchen applications" className="lg:col-span-2 xl:col-span-1">
        <Widget q={q} skeleton={sk}>
          {d && list(d.kitchenApplications.map((a) => row(a.id, `/admin/kitchens?q=${encodeURIComponent(a.phone)}`, a.kitchen?.name || a.ownerName || a.phone, `${a.kitchen?.city ?? "—"} · ${a.ownerName ?? a.phone}`, <StatusBadge status={a.status} />, a.submittedAt)), "No applications yet", "Review kitchens", "/admin/kitchens?accountStatus=UNDER_REVIEW")}
        </Widget>
      </Card>
    </div>
  );
}

// ── Page ────────────────────────────────────────────────────────────────────

export default function OverviewClient() {
  const url = useUrlState({ range: "7d" });
  const raw = url.get("range");
  const range: DashRange = RANGES.some((r) => r.id === raw) ? (raw as DashRange) : "7d";
  const overview = useOverview(range);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const prev = useRef<unknown>(null);
  useEffect(() => {
    if (overview.data && overview.data !== prev.current) {
      prev.current = overview.data;
      const t = Date.now();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- stamp when fresh data arrives
      setUpdatedAt(t);
      setNow(t);
    }
  }, [overview.data]);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 20_000);
    return () => clearInterval(t);
  }, []);

  const refreshAll = () => {
    adminCache.invalidate("dash-");
  };
  const mins = updatedAt ? Math.max(0, Math.floor((now - updatedAt) / 60_000)) : null;
  const period = overview.data?.period;
  return (
    <>
      <PageHeader
        title="Overview"
        description={period ? `${RANGES.find((r) => r.id === range)!.long.replace(/^./, (c) => c.toUpperCase())} · ${period.from === period.to ? shortDay(period.from) : `${shortDay(period.from)} – ${shortDay(period.to)}`}, compared with the previous ${period.days === 1 ? "day" : `${period.days} days`}.` : "Business health at a glance."}
        actions={
          <>
            <span className="hidden text-[12.5px] text-[#8A9791] sm:inline">{updatedAt ? (mins === 0 ? "Updated just now" : `Updated ${mins} min ago`) : ""}</span>
            <IconButton label="Refresh" variant="secondary" onClick={() => refreshAll()}>
              <RefreshCw className={cn("h-4 w-4", overview.isFetching && "adm-spin")} />
            </IconButton>
            <RangeSwitch value={range} onChange={(r) => url.set({ range: r === "7d" ? null : r })} />
          </>
        }
      />
      <div className="space-y-4 sm:space-y-5">
        <Attention q={overview} />
        <Kpis range={range} q={overview} />
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <MainChart range={range} />
          <Leaderboard range={range} />
        </div>
        <Breakdowns range={range} />
        <Recent />
      </div>
    </>
  );
}
