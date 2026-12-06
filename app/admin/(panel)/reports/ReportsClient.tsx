"use client";

import { useMemo, useState } from "react";
import { Banknote, Percent, ReceiptText, RotateCcw, ShoppingBag, UserPlus, Wallet } from "lucide-react";
import { adminDownload } from "../../../../lib/admin/adminApi";
import { REPORT_TYPES, reportsApi, type ReportTable, type ReportTypeId } from "../../../../lib/admin/api/platform";
import { formatMoney, formatNumber, istDateString, shiftIstDate } from "../../../../lib/admin/format";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { useUrlState } from "../../../../lib/admin/useUrlState";
import { Card, DataTable, DateTime, FilterBar, PageHeader, StatCard, Tabs, useToast, type Column, type FilterDef } from "../../_ui";

const isMoneyHeader = (h: string) => /\(Rs\)/.test(h);
const isDateTimeKey = (k: string) => /At$/.test(k);

export default function ReportsClient() {
  const url = useUrlState();
  const today = istDateString();
  const from = /^\d{4}-\d{2}-\d{2}$/.test(url.get("from")) ? url.get("from") : shiftIstDate(-29);
  const to = /^\d{4}-\d{2}-\d{2}$/.test(url.get("to")) ? url.get("to") : today;
  const city = url.get("city") || "";
  const rawType = url.get("report");
  const type = (REPORT_TYPES.some((r) => r.id === rawType) ? rawType : "sales") as ReportTypeId;
  const query = { from, to, ...(city ? { city } : {}) };
  const toast = useToast();
  const [exporting, setExporting] = useState(false);

  const cities = useAdminQuery("report-cities", (s) => reportsApi.cities(s));
  const summary = useAdminQuery(`reports/summary?${JSON.stringify(query)}`, (s) => reportsApi.summary(query, s));
  const table = useAdminQuery(`reports/${type}?${JSON.stringify(query)}`, (s) => reportsApi.table(type, query, s));

  const filters = useMemo<FilterDef[]>(
    () => [
      { type: "dateRange", label: "Dates" },
      { type: "select", id: "city", label: "City", allLabel: "All cities", options: (cities.data?.items ?? []).map((c) => ({ value: c, label: c })) },
    ],
    [cities.data],
  );

  const columns = useMemo<Column<Record<string, string | number | null>>[]>(
    () =>
      (table.data?.columns ?? []).map((c, i) => ({
        id: c.key,
        header: c.header,
        align: isMoneyHeader(c.header) || typeof table.data?.items[0]?.[c.key] === "number" ? "right" : "left",
        cell: (r) => {
          const v = r[c.key];
          if (v === null || v === undefined || v === "") return <span className="text-[#8A9791]">—</span>;
          if (isMoneyHeader(c.header)) return <span className="tabular-nums">{formatMoney(Number(v))}</span>;
          if (isDateTimeKey(c.key)) return <DateTime value={String(v)} />;
          if (typeof v === "number") return <span className="tabular-nums">{formatNumber(v)}</span>;
          return <span className={i === 0 ? "font-semibold" : undefined}>{String(v)}</span>;
        },
      })),
    [table.data],
  );

  const exportCsv = async () => {
    setExporting(true);
    try {
      await adminDownload(`/admin/reports/${type}`, query, `freshbhoj-${type}-${from}-to-${to}.csv`);
    } catch (e) {
      toast.error?.(e instanceof Error ? e.message : "Export failed");
    } finally {
      setExporting(false);
    }
  };

  const s = summary.data;
  const rangeInvalid = from > to;
  return (
    <>
      <PageHeader title="Reports" description="Sales, commission, refunds, payouts and growth for any date range and city. Every report exports to CSV." />
      <FilterBar filters={filters} values={{ from, to, city }} onChange={(p) => url.set(p)} className="mb-5" />
      {rangeInvalid && <p role="alert" className="mb-4 text-[13px] font-medium text-[#C43030]">The start date is after the end date.</p>}

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="GMV (excl. tips)" value={s ? formatMoney(s.sales.gmv) : "—"} hint={s ? `${formatNumber(s.sales.orders)} orders (excl. cancelled)` : undefined} icon={<ShoppingBag className="h-4 w-4" />} loading={summary.isLoading} />
        <StatCard label="Tips (pass-through to kitchens)" value={s ? formatMoney(s.sales.tips ?? 0) : "—"} hint="Not part of GMV or commission" icon={<Wallet className="h-4 w-4" />} loading={summary.isLoading} />
        <StatCard label="Commission earned" value={s ? formatMoney(s.commission.earned) : "—"} hint={s ? `${formatNumber(s.commission.deliveredOrders)} delivered orders` : undefined} icon={<Percent className="h-4 w-4" />} loading={summary.isLoading} />
        <StatCard label="Refunds" value={s ? formatMoney(s.refunds.walletAmount + s.refunds.owedAmount) : "—"} hint={s ? `${formatMoney(s.refunds.walletAmount)} to wallets, ${formatMoney(s.refunds.owedAmount)} still owed` : undefined} invertDelta icon={<RotateCcw className="h-4 w-4" />} loading={summary.isLoading} />
        <StatCard label="Payouts paid" value={s ? formatMoney(s.payouts.paid) : "—"} hint={s ? `${formatMoney(s.payouts.pending)} pending (${s.payouts.pendingCount}), as of now` : undefined} icon={<Banknote className="h-4 w-4" />} loading={summary.isLoading} />
        <StatCard label="New users" value={s ? formatNumber(s.newUsers) : "—"} icon={<UserPlus className="h-4 w-4" />} loading={summary.isLoading} />
        <StatCard label="New kitchens" value={s ? formatNumber(s.newKitchens) : "—"} icon={<Wallet className="h-4 w-4" />} loading={summary.isLoading} />
        <StatCard label="Kitchen net earnings" value={s ? formatMoney(s.commission.kitchenNet) : "—"} hint="Delivered orders, after commission" icon={<ReceiptText className="h-4 w-4" />} loading={summary.isLoading} />
        <Card padded>
          <div className="text-[12.5px] font-semibold text-[#5B6B65]">Orders by status</div>
          {summary.isLoading ? (
            <div className="mt-2 h-12 animate-pulse rounded bg-[#EEF2F0]" />
          ) : s && s.ordersByStatus.length ? (
            <ul className="mt-2 space-y-1 text-[13px]">
              {s.ordersByStatus.slice(0, 5).map((o) => (
                <li key={o.status} className="flex justify-between gap-2"><span>{o.status.replace(/_/g, " ").toLowerCase()}</span><b className="tabular-nums">{formatNumber(o.orders)}</b></li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-[13px] text-[#8A9791]">No orders in this range.</p>
          )}
        </Card>
      </div>
      {s?.notes?.length ? <p className="-mt-3 mb-5 text-[12px] text-[#8A9791]">{s.notes.join(". ")}.</p> : null}
      {summary.error && !s && <p role="alert" className="mb-4 text-[13px] text-[#C43030]">Could not load the summary: {summary.error.message}</p>}

      <Tabs items={REPORT_TYPES.map((r) => ({ id: r.id, label: r.label }))} value={type} onChange={(id) => url.set({ report: id === "sales" ? null : id })} className="mb-4" ariaLabel="Reports" />
      <DataTable<Record<string, string | number | null>>
        columns={columns}
        rows={table.data?.items}
        rowKey={(r) => JSON.stringify(r)}
        loading={table.isLoading}
        fetching={table.isFetching}
        error={table.error}
        onRetry={() => void table.refetch()}
        onExport={exportCsv}
        emptyTitle="Nothing in this range"
        emptyDescription="Try a wider date range or another city."
        toolbar={<TableNote t={table.data} exporting={exporting} />}
      />
    </>
  );
}

function TableNote({ t, exporting }: { t: ReportTable | undefined; exporting: boolean }) {
  if (!t) return null;
  return (
    <span className="text-[12.5px] text-[#6B7A74]" aria-live="polite">
      {t.title}: {t.meta.total} row{t.meta.total === 1 ? "" : "s"}
      {t.meta.truncated ? ` (showing the first ${t.meta.total}; the CSV has up to ${t.meta.csvRowCap.toLocaleString()})` : ""}
      {exporting ? " · exporting…" : ""}
    </span>
  );
}
