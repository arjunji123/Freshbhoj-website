"use client";

import { useEffect, useRef } from "react";
import { AlertTriangle, CheckCircle2, ShieldCheck, Wrench } from "lucide-react";
import { useAdminQuery } from "../../../../lib/admin/useAdminQuery";
import { bhojaiApi, type ConversationDetail, type ConversationMessage } from "../../../../lib/admin/api/bhojai";
import { DateTime, Drawer, ErrorState, KeyValueGrid, Skeleton, StatusBadge } from "../../_ui";
import { cn } from "../../_ui/cn";
import { SectionTitle } from "../../_content/shared";
import { KitchenLink } from "../../_ui/links";

function Json({ value }: { value: unknown }) {
  const text = JSON.stringify(value, null, 2);
  return <pre className="adm-scroll mt-1.5 max-h-[220px] overflow-auto whitespace-pre-wrap break-all rounded-lg border border-[#E6ECE9] bg-white p-2.5 font-mono text-[11.5px] leading-relaxed text-[#2B3A35]">{text}</pre>;
}

function Bubble({ m, partner }: { m: ConversationMessage; partner: string }) {
  if (m.kind === "tool_call" || m.kind === "tool_result") {
    const calls = m.kind === "tool_call";
    const items = calls ? m.toolCalls : m.toolResults;
    return (
      <div className="flex flex-col items-start gap-1.5 pl-2">
        {items.map((t, i) => {
          const failed = !calls && !(t as ConversationMessage["toolResults"][number]).ok;
          const payload = calls ? (t as ConversationMessage["toolCalls"][number]).args : (t as ConversationMessage["toolResults"][number]).response;
          return (
            <details key={i} className={cn("w-full max-w-[92%] rounded-xl border px-3 py-2 text-[12.5px]", failed ? "border-[#F3C9C9] bg-[#FDF3F3]" : "border-[#DDE5E1] bg-[#F1F5F3]")}>
              <summary className="flex cursor-pointer list-none items-center gap-2 font-semibold text-[#2B3A35]">
                {failed ? <AlertTriangle className="h-3.5 w-3.5 text-[#B42323]" /> : calls ? <Wrench className="h-3.5 w-3.5 text-[#5B6B65]" /> : <CheckCircle2 className="h-3.5 w-3.5 text-[#12865F]" />}
                <span>{calls ? "Called tool" : failed ? "Tool failed" : "Tool result"}</span>
                <code className="rounded bg-white px-1.5 py-0.5 text-[11.5px]">{t.name}</code>
                <DateTime value={m.createdAt} seconds className="ml-auto text-[11px] font-normal text-[#8A9791]" />
              </summary>
              <Json value={payload} />
            </details>
          );
        })}
      </div>
    );
  }
  const user = m.kind === "user";
  return (
    <div className={cn("flex flex-col gap-1", user ? "items-end" : "items-start")}>
      <span className="px-1 text-[11.5px] font-semibold text-[#8A9791]">{user ? partner : "BhojAI"}</span>
      <div className={cn("max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-[13.5px] leading-relaxed", user ? "rounded-br-md bg-[#12865F] text-white" : "rounded-bl-md border border-[#E6ECE9] bg-white text-[#1F2E29]")}>{m.text}</div>
      {m.card ? <details className="max-w-[88%] text-[12px] text-[#5B6B65]"><summary className="cursor-pointer font-semibold">Card shown to the partner</summary><Json value={m.card} /></details> : null}
      <DateTime value={m.createdAt} className="px-1 text-[11px] text-[#8A9791]" />
    </div>
  );
}

export default function ConversationDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  // staleTime 0 so every open is a real (audited) read.
  const q = useAdminQuery<ConversationDetail>(id ? `bhojai/detail/${id}` : null, (signal) => bhojaiApi.detail(id!, signal), { staleTime: 0 });
  const d = q.data && q.data.id === id ? q.data : undefined;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [d?.id, d?.messages.length]);
  const partner = d?.kitchen.name || d?.kitchen.ownerName || "Partner";
  return (
    <Drawer open={!!id} onClose={onClose} width="xl" title={d?.kitchen.name ?? "Conversation"} description={d ? `${d.kitchen.ownerName || "Partner"} · ${d.kitchen.phone}` : undefined} headerExtra={d && <StatusBadge status={d.status} />}>
      {q.error && !d ? <ErrorState message={q.error.message} onRetry={q.refetch} /> : !d ? (
        <div className="flex flex-col gap-3"><Skeleton className="h-20" /><Skeleton className="h-72" /></div>
      ) : (
        <>
          <p className="mb-4 flex items-center gap-2 rounded-lg bg-[#F1F5F3] px-3 py-2 text-[12.5px] text-[#4A5A54]"><ShieldCheck className="h-4 w-4 shrink-0 text-[#12865F]" />Read-only. Phone numbers are masked, and opening this conversation was recorded in the audit log.</p>
          <KeyValueGrid items={[
            { label: "Kitchen", value: d.kitchen.kitchenId ? <KitchenLink id={d.kitchen.kitchenId}>{d.kitchen.name}</KitchenLink> : d.kitchen.name },
            { label: "Messages", value: d.messageCount },
            { label: "Started", value: <DateTime value={d.createdAt} /> },
            { label: "Last activity", value: <DateTime value={d.updatedAt} /> },
          ]} />
          {d.escalations.length > 0 && (
            <>
              <SectionTitle>Escalations</SectionTitle>
              <ul className="flex flex-col gap-2">
                {d.escalations.map((e) => (
                  <li key={e.id} className="rounded-xl bg-[#FFF9E8] px-3.5 py-2.5 text-[13px] text-[#5C4300]">
                    <div className="mb-0.5 flex items-center gap-2"><StatusBadge status={e.status} tone={e.status === "OPEN" ? "amber" : "green"} /><DateTime value={e.createdAt} relative className="text-[11.5px]" />{e.assignedTo && <span className="text-[11.5px]">· {e.assignedTo}</span>}</div>
                    {e.reason}
                  </li>
                ))}
              </ul>
            </>
          )}
          <SectionTitle>Conversation</SectionTitle>
          <div ref={box} className="adm-scroll flex max-h-[56dvh] flex-col gap-3 overflow-y-auto rounded-xl border border-[#E6ECE9] bg-[#F6F8F7] p-3 sm:p-4" role="log" aria-label="BhojAI conversation">
            {d.messages.length === 0 ? <p className="py-6 text-center text-[13px] text-[#6B7A74]">No messages.</p> : d.messages.map((m) => <Bubble key={m.id} m={m} partner={partner} />)}
          </div>
          {d.truncated && <p className="mt-2 text-[12px] text-[#8A9791]">Showing the first {d.messages.length} of {d.messageCount} messages.</p>}
        </>
      )}
    </Drawer>
  );
}
