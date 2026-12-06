"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export interface AdsPoint { shortDate: string; impressions: number; clicks: number }

/** Loaded with next/dynamic from the ads pages so recharts stays out of their first JS. */
export default function AdsLineChart({ data, dots = false, tick = 10, tooltipSize = 11 }: { data: AdsPoint[]; dots?: boolean; tick?: number; tooltipSize?: number }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke="#F1F5F9" />
        <XAxis dataKey="shortDate" axisLine={false} tickLine={false} tick={{ fontSize: tick, fontWeight: 700, fill: "#94A3B8" }} />
        <YAxis hide />
        <Tooltip cursor={{ stroke: "#12865F", strokeWidth: 1, strokeDasharray: "3 3" }} contentStyle={{ borderRadius: 12, border: "1px solid #F1F5F9", fontSize: tooltipSize }} />
        <Line type="monotone" dataKey="impressions" name="Impressions" stroke="#12865F" strokeWidth={2.5} dot={dots ? { r: 3, fill: "#12865F", strokeWidth: 0 } : false} />
        <Line type="monotone" dataKey="clicks" name="Clicks" stroke="#94A3B8" strokeWidth={2} dot={dots ? { r: 3, fill: "#94A3B8", strokeWidth: 0 } : false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
