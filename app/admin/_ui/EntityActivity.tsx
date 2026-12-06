"use client";

import Link from "next/link";
import { History } from "lucide-react";
import { adminGet, type Paged } from "../../../lib/admin/adminApi";
import { useAdminQuery } from "../../../lib/admin/useAdminQuery";
import { Timeline, type TimelineItem } from "./Display";
import { EmptyState, ErrorState, Skeleton } from "./Feedback";

interface AuditRow {
  id: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  summary: string;
  metadata: { status?: number; body?: { reason?: string; note?: string }; [k: string]: unknown } | null;
  createdAt: string;
}

const label = (a: string) =>
  a
    .split(".")
    .slice(1)
    .join(" ")
    .replace(/[-_]/g, " ")
    .replace(/^\w/, (c) => c.toUpperCase()) || a;

/** Admin actions taken on one entity (audit log filtered by entity id). */
export function EntityActivity({ entityId, cacheKey }: { entityId: string; cacheKey: string }) {
  const q = useAdminQuery<Paged<AuditRow>>(`${cacheKey}/audit/${entityId}`, (signal) => adminGet("/admin/audit-log", { q: entityId, limit: 20 }, { signal }), { staleTime: 5_000 });
  if (q.isLoading) return <Skeleton className="h-40 w-full" />;
  if (q.error && !q.data) return <ErrorState message={q.error.message} onRetry={q.refetch} />;
  const rows = q.data?.items ?? [];
  if (!rows.length) return <EmptyState icon={<History />} title="No admin actions yet" description="Anything you change from this panel is recorded here." className="!py-8" />;
  const items: TimelineItem[] = rows.map((r) => {
    const status = r.metadata?.status ?? 200;
    const note = r.metadata?.body?.reason ?? r.metadata?.body?.note;
    return {
      id: r.id,
      title: label(r.action),
      description: (
        <>
          {note && <span className="block text-[#3D4D47]">&ldquo;{note}&rdquo;</span>}
          {status >= 400 && <span className="block text-[#B42323]">Failed ({status})</span>}
        </>
      ),
      time: r.createdAt,
      tone: status >= 400 ? "red" : "green",
    };
  });
  return (
    <div className="space-y-4">
      <Timeline items={items} />
      <Link href={`/admin/audit-log?q=${entityId}`} className="inline-block text-[13px] font-semibold text-[#12865F] hover:underline">
        Open in audit log
      </Link>
    </div>
  );
}
