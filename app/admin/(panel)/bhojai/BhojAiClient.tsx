"use client";

import { useMemo } from "react";
import { AlertTriangle, Bot, Eye, MessageSquare, ShieldAlert, Wrench } from "lucide-react";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { bhojaiApi, type BhojAiStats, type ConversationRow } from "../../../../lib/admin/api/bhojai";
import { formatNumber } from "../../../../lib/admin/format";
import { BarChart, Card, DataTable, DateTime, EmptyState, ErrorState, FilterBar, PageHeader, Skeleton, StatCard, StatusBadge, type Column, type FilterDef } from "../../_ui";
import { Stack, useListQuery } from "../../_content/shared";
import { KitchenLink } from "../../_ui/links";
import ConversationDrawer from "./ConversationDrawer";

const pct = (n: number) => `${(n * 100).toFixed(n > 0 && n < 0.1 ? 1 : 0)}%`;

export default function BhojAiClient() {
  const { url, query, sort, onSortChange } = useListQuery({ sort: "updatedAt", order: "desc" });
  const open = url.get("open") || null;
  const statsQuery = useMemo(() => ({ from: url.get("from") || undefined, to: url.get("to") || undefined }), [url]);
  const stats = useAdminQuery<BhojAiStats>(`bhojai/stats?${JSON.stringify(statsQuery)}`, (signal) => bhojaiApi.stats(statsQuery, signal));
  const list = useAdminQuery(`bhojai/list?${JSON.stringify(query)}`, (signal) => bhojaiApi.list(query, signal));

  const tools = useMemo(() => (stats.data?.topIntents ?? []).map((t) => t.tool), [stats.data]);
  const filters = useMemo<FilterDef[]>(
    () => [
      { type: "select", id: "status", label: "Status", allLabel: "Any status", options: [{ value: "ACTIVE", label: "Active" }, { value: "ARCHIVED", label: "Archived" }] },
      { type: "select", id: "escalated", label: "Escalated", allLabel: "Any", options: [{ value: "true", label: "Escalated to a human" }, { value: "false", label: "Not escalated" }] },
      { type: "select", id: "hasError", label: "Tool errors", allLabel: "Any", options: [{ value: "true", label: "Had a tool error" }, { value: "false", label: "No tool errors" }] },
      { type: "select", id: "tool", label: "Tool used", allLabel: "Any tool", options: tools.map((t) => ({ value: t, label: t })) },
      { type: "dateRange", label: "Started" },
    ],
    [tools],
  );

  const columns = useMemo<Column<ConversationRow>[]>(
    () => [
      { id: "kitchen", header: "Kitchen", mobile: "title", cell: (c) => <Stack primary={c.kitchen.kitchenId ? <KitchenLink id={c.kitchen.kitchenId}>{c.kitchen.name}</KitchenLink> : c.kitchen.name || c.kitchen.ownerName || "Partner"} secondary={[c.kitchen.ownerName, c.kitchen.phone].filter(Boolean).join(" · ")} /> },
      { id: "lastQuestion", header: "Last question", cell: (c) => (c.lastQuestion ? <span className="line-clamp-2 max-w-[320px] text-[13px] text-[#3D4D47]">{c.lastQuestion}</span> : <span className="text-[#8A9791]">—</span>) },
      { id: "tools", header: "Tools used", cell: (c) => (c.toolsUsed.length ? <div className="flex max-w-[260px] flex-wrap gap-1">{c.toolsUsed.map((t) => <code key={t} className="rounded bg-[#EEF2F0] px-1.5 py-0.5 text-[11.5px] font-semibold text-[#2B3A35]">{t}</code>)}</div> : <span className="text-[#8A9791]">None</span>) },
      { id: "messages", header: "Messages", sortable: true, align: "right", cell: (c) => <span className="tabular-nums">{c.messageCount}</span> },
      { id: "flags", header: "Flags", cell: (c) => (
        <div className="flex flex-wrap gap-1">
          {c.escalated && <StatusBadge status="ESCALATED" label={c.openEscalation ? "Escalated · open" : "Escalated"} tone={c.openEscalation ? "amber" : "gray"} />}
          {c.toolErrors > 0 && <StatusBadge status="ERROR" label={`${c.toolErrors} tool error${c.toolErrors > 1 ? "s" : ""}`} tone="red" />}
          {!c.escalated && c.toolErrors === 0 && <span className="text-[#8A9791]">—</span>}
        </div>
      ) },
      { id: "status", header: "Status", cell: (c) => <StatusBadge status={c.status} /> },
      { id: "updatedAt", header: "Last activity", sortable: true, cell: (c) => <DateTime value={c.updatedAt} relative className="!whitespace-normal md:!whitespace-nowrap" /> },
      { id: "createdAt", header: "Started", sortable: true, defaultHidden: true, mobile: "hide", cell: (c) => <DateTime value={c.createdAt} className="!whitespace-normal md:!whitespace-nowrap" /> },
    ],
    [],
  );
  const actions = useMemo(() => (c: ConversationRow) => [{ label: "Read conversation", icon: <Eye />, onClick: () => url.set({ open: c.id }, { push: true }) }], [url]);

  const s = stats.data;
  const series = useMemo(() => (s?.daily ?? []).map((d) => ({ x: d.date.slice(5), conversations: d.conversations, messages: d.userMessages })), [s]);
  const filtered = !!(url.get("q") || url.get("status") || url.get("escalated") || url.get("hasError") || url.get("tool") || url.get("from"));

  return (
    <>
      <PageHeader title="BhojAI" description="What kitchen partners ask BhojAI, which tools it used and where it fell short. Read-only; phone numbers are masked and every conversation you open is written to the audit log." />
      <FilterBar filters={filters} values={url.params} onChange={url.set} search={{ placeholder: "Search kitchen, owner or phone…" }} />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard loading={stats.isLoading} label="Conversations" icon={<Bot />} value={formatNumber(s?.totals.conversations)} hint={`${formatNumber(s?.totals.activeKitchens)} ${s?.totals.activeKitchens === 1 ? "kitchen" : "kitchens"}`} />
        <StatCard loading={stats.isLoading} label="Questions asked" icon={<MessageSquare />} value={formatNumber(s?.totals.userMessages)} hint={`${s?.totals.avgUserMessagesPerConversation ?? 0} per conversation`} />
        <StatCard loading={stats.isLoading} label="Tool calls" icon={<Wrench />} value={formatNumber(s?.totals.toolCalls)} hint={`${formatNumber(s?.totals.toolErrors)} failed`} />
        <StatCard loading={stats.isLoading} label="Tool error rate" icon={<AlertTriangle />} value={pct(s?.totals.errorRate ?? 0)} hint="Failed lookups / all lookups" />
        <StatCard loading={stats.isLoading} label="Escalated to a human" icon={<ShieldAlert />} value={pct(s?.totals.escalationRate ?? 0)} hint={`${formatNumber(s?.totals.escalations)} tickets`} />
      </div>

      <div className="mb-5 grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card title="Usage per day (IST)">
          {stats.error && !s ? <ErrorState message={stats.error.message} onRetry={stats.refetch} /> : !s ? <Skeleton className="h-[220px]" /> : (
            <BarChart data={series} series={[{ key: "conversations", label: "Conversations" }, { key: "messages", label: "Questions" }]} height={220} label="BhojAI conversations and questions per day" />
          )}
          <p className="mt-2 text-[12px] text-[#8A9791]">{s ? `${s.range.from} to ${s.range.to}. ` : ""}Token counts are not recorded by BhojAI, so usage is measured in questions and tool calls. The customer assistant (Bhoju) keeps no history, so only kitchen BhojAI appears here.</p>
        </Card>
        <Card title="Top intents (tools called)">
          {!s ? <Skeleton className="h-[220px]" /> : s.topIntents.length === 0 ? <EmptyState title="No tool calls yet" description="Intents appear once partners ask BhojAI about orders, payouts and so on." className="py-8" /> : (
            <ul className="flex flex-col gap-2.5" aria-label="Top tools">
              {s.topIntents.slice(0, 8).map((t) => (
                <li key={t.tool} className="min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[13px]">
                    <code className="truncate font-semibold text-[#2B3A35]">{t.tool}</code>
                    <span className="shrink-0 tabular-nums text-[#5B6B65]">{t.calls}{t.errors > 0 && <span className="ml-1.5 text-[#B42323]">· {t.errors} failed</span>}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#EEF2F0]"><div className="h-full rounded-full bg-[#12865F]" style={{ width: `${Math.max(4, (t.calls / s.topIntents[0].calls) * 100)}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <DataTable
        columns={columns} rows={list.data?.items} rowKey={(c) => c.id} loading={list.isLoading} fetching={list.isFetching} error={list.error} onRetry={list.refetch}
        meta={list.data?.meta} onPageChange={(p) => url.set({ page: p }, { push: true })} onPageSizeChange={(l) => url.set({ limit: l })}
        sort={sort} onSortChange={onSortChange} onRowClick={(c) => url.set({ open: c.id }, { push: true })} rowActions={actions} storageKey="bhojai"
        emptyTitle={filtered ? "No conversations match" : "No BhojAI conversations yet"} emptyDescription={filtered ? "Try a wider date range or clear the filters." : "They show up here as soon as a partner chats with BhojAI."}
      />
      <ConversationDrawer id={open} onClose={() => url.set({ open: null })} />
    </>
  );
}
