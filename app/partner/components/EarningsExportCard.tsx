"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { ApiError, earningsExportApi, type EarningsExport } from "../../../lib/kitchenApi";
import { Button, Card, Field, TextInput } from "./ui";

/** Today in the browser's zone as YYYY-MM-DD. */
function ymd(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Save text as a file in the browser. Kept separate so it can be unit-tested without a DOM download. */
export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "Export earnings (CSV)": date range -> every delivered order with commission and net, plus paid payouts. */
export default function EarningsExportCard() {
  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const [from, setFrom] = useState(ymd(monthStart));
  const [to, setTo] = useState(ymd(today));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<EarningsExport | null>(null);

  const rangeProblem = !from || !to ? "Pick both dates" : to < from ? "The end date must be on or after the start date" : null;

  const run = async () => {
    if (rangeProblem) return;
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await earningsExportApi.get(from, to);
      setResult(res);
      if (res.rows.length > 0) downloadCsv(res.filename, res.csv);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not export, please try again");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="!p-5 mb-6" data-testid="earnings-export">
      <h3 className="text-base font-extrabold text-slate-900">Export earnings</h3>
      <p className="text-xs text-slate-500 mt-0.5 mb-4">Download a CSV of delivered orders (with commission and your net) and paid payouts for any date range, up to one year.</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="From">
          <TextInput type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="To">
          <TextInput type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>
      {rangeProblem ? <p role="alert" className="text-xs font-semibold text-red-600 mt-3">{rangeProblem}</p> : null}
      {error ? <p role="alert" className="text-xs font-semibold text-red-600 mt-3">{error}</p> : null}
      {result && result.rows.length === 0 ? (
        <p role="status" className="text-sm text-slate-500 mt-3">No delivered orders or payouts in this range, so there is nothing to download.</p>
      ) : null}
      {result && result.rows.length > 0 ? (
        <p role="status" className="text-sm text-slate-600 mt-3">
          Downloaded {result.totals.orders} order{result.totals.orders === 1 ? "" : "s"}: net earnings ₹{result.totals.netEarnings}
          {result.totals.paidOut ? `, paid out ₹${result.totals.paidOut}` : ""}.
        </p>
      ) : null}
      <Button className="mt-4" onClick={run} loading={busy} disabled={Boolean(rangeProblem)}>
        <Download size={16} /> Export CSV
      </Button>
    </Card>
  );
}
