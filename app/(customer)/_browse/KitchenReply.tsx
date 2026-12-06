import { formatDay } from "../../../lib/timing";

/** The kitchen's public reply shown under a customer review. */
export function KitchenReply({ reply }: { reply?: { text: string; kitchenName: string | null } | null }) {
  if (!reply?.text) return null;
  return (
    <div className="mt-3 rounded-xl bg-slate-50 border border-slate-100 px-3.5 py-3" data-testid="kitchen-reply">
      <p className="text-[11px] font-extrabold uppercase tracking-wide text-[#12865F]">Reply from {reply.kitchenName ?? "the kitchen"}</p>
      <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap break-words">{reply.text}</p>
    </div>
  );
}

/** "Closed until 14 Nov" + the kitchen's message, for a kitchen on a scheduled closure (holiday mode). */
export function ClosedNotice({ closure, className = "" }: { closure?: { until: string; message: string | null } | null; className?: string }) {
  if (!closure) return null;
  return (
    <div role="status" data-testid="closed-notice" className={`rounded-2xl bg-amber-50 border border-amber-100 px-4 py-3 ${className}`}>
      <p className="text-sm font-extrabold text-amber-800">Closed until {formatDay(closure.until)}</p>
      {closure.message ? <p className="text-sm text-amber-800/90 mt-0.5 break-words">{closure.message}</p> : null}
    </div>
  );
}
