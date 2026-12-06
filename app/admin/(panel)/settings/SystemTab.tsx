"use client";

import type { ReactNode } from "react";
import { Activity, Clock, Cpu, Database, GitBranch, RefreshCw, Server } from "lucide-react";
import { systemApi } from "../../../../lib/admin/api/settings";
import { formatDateTime, formatNumber } from "../../../../lib/admin/format";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { Button, Card, ErrorState, Skeleton, StatusBadge, cn } from "../../_ui";

function uptime(sec: number) {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m ${sec % 60}s`;
}
const LABELS: Record<string, string> = {
  kitchen_accounts: "Kitchen accounts", home_banners: "Home banners", reel_campaigns: "Reel campaigns", waitlist_users: "Waitlist (customers)",
  waitlist_kitchens: "Waitlist (kitchens)", audit_logs: "Audit entries", faqs: "FAQs", app_configs: "Config overrides",
};
const label = (k: string) => LABELS[k] ?? k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

function Tile({ icon, title, value, sub, tone }: { icon: ReactNode; title: string; value: ReactNode; sub?: ReactNode; tone?: "ok" | "warn" }) {
  return (
    <div className="adm-card flex min-w-0 flex-col gap-2 p-4">
      <div className="flex items-center gap-2 text-[13px] font-semibold text-[#5B6B65]">
        <span className={cn("grid h-7 w-7 place-items-center rounded-lg [&>svg]:h-4 [&>svg]:w-4", tone === "warn" ? "bg-[#FFF4D9] text-[#8A5A00]" : "bg-[#E6F6EF] text-[#12865F]")}>{icon}</span>
        {title}
      </div>
      <div className="text-[22px] font-bold leading-none tabular-nums text-[#0F1F1A]">{value}</div>
      {sub && <div className="truncate text-[12.5px] text-[#8A9791]">{sub}</div>}
    </div>
  );
}

export default function SystemTab() {
  const q = useAdminQuery("system", (s) => systemApi.get(s), { refreshInterval: 30_000, staleTime: 5_000 });
  const d = q.data;
  if (q.isLoading)
    return (
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-[112px] w-full" />)}
      </div>
    );
  if (!d) return <Card><ErrorState message={q.error?.message} onRetry={() => void q.refetch()} /></Card>;
  const m = d.database.migrations;
  const slow = d.database.latencyMs > 200;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px] text-[#5B6B65]">
          <StatusBadge status={d.status === "ok" && d.database.reachable ? "ACTIVE" : "FAILED"} label={d.status === "ok" ? "All systems operational" : "Degraded"} />
          <span>Snapshot {formatDateTime(d.time, { seconds: true })}. Refreshes every 30 s.</span>
        </div>
        <Button size="sm" leftIcon={<RefreshCw className={cn("h-4 w-4", q.isFetching && "adm-spin")} />} onClick={() => void q.refetch()}>Refresh</Button>
      </div>
      <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4">
        <Tile icon={<Database />} title="Database latency" value={`${d.database.latencyMs} ms`} sub={d.database.reachable ? "Reachable" : "Unreachable"} tone={slow || !d.database.reachable ? "warn" : "ok"} />
        <Tile icon={<GitBranch />} title="Migrations" value={`${m.applied} applied`} sub={m.unfinished ? `${m.unfinished} unfinished` : (m.latest ?? "—")} tone={m.unfinished ? "warn" : "ok"} />
        <Tile icon={<Clock />} title="Uptime" value={uptime(d.node.uptimeSeconds)} sub={`PID ${d.node.pid}`} />
        <Tile icon={<Cpu />} title="Memory" value={`${d.memoryMb.rss} MB`} sub={`Heap used ${d.memoryMb.heapUsed} MB`} />
        <Tile icon={<Server />} title="Runtime" value={d.node.version} sub={`Environment: ${d.node.env}`} />
        <Tile icon={<Activity />} title="Payments" value={d.features.paymentsEnabled ? "Enabled" : "Disabled"} tone={d.features.paymentsEnabled ? "ok" : "warn"} sub="Gateway switch" />
        <Tile icon={<Activity />} title="Redis cache" value={d.features.redisEnabled ? "Enabled" : "Off"} sub={d.features.redisEnabled ? "Shared cache active" : "In-memory only"} />
        <Tile icon={<Clock />} title="Scheduled jobs" value={String(d.background.cronJobs.length)} sub="See note below" />
      </div>
      <Card title="Records in the database">
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {Object.entries(d.rowCounts).map(([k, v]) => (
            <div key={k} className="min-w-0">
              <dt className="truncate text-[12.5px] text-[#8A9791]">{label(k)}</dt>
              <dd className="text-[18px] font-bold tabular-nums text-[#0F1F1A]">{formatNumber(v)}</dd>
            </div>
          ))}
        </dl>
      </Card>
      <p className="px-1 text-[12.5px] leading-relaxed text-[#8A9791]">{d.background.note}</p>
    </div>
  );
}
