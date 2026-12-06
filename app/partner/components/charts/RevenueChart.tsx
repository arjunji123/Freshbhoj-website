"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface RevenuePoint { label: string; shortDate: string; revenue: number }

function RevenueTooltip({ active, payload }: { active?: boolean; payload?: { payload: { shortDate: string; revenue: number } }[] }) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload;
  return (
    <div className="bg-white rounded-xl border border-slate-100 shadow-lg px-3 py-2">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">{point.shortDate}</p>
      <p className="text-sm font-extrabold text-slate-900">₹{point.revenue.toLocaleString("en-IN")}</p>
    </div>
  );
}

/** Loaded with next/dynamic from the dashboard so recharts (~350 KB) is not part of the dashboard's first JS. */
export default function RevenueChart({ data }: { data: RevenuePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="revenueLineStroke" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#34C98A" />
            <stop offset="100%" stopColor="#12865F" />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="#F1F5F9" />
        <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 700, fill: "#94A3B8" }} />
        <YAxis hide />
        <Tooltip cursor={{ stroke: "#12865F", strokeWidth: 1, strokeDasharray: "3 3" }} content={<RevenueTooltip />} />
        <Line type="monotone" dataKey="revenue" stroke="url(#revenueLineStroke)" strokeWidth={2.5} strokeLinecap="round" dot={{ r: 3, fill: "#12865F", strokeWidth: 0 }} activeDot={{ r: 5, fill: "#12865F", stroke: "#fff", strokeWidth: 2 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
