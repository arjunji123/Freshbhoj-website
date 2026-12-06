"use client";
import { AlertTriangle, Clock } from "lucide-react";
import { formatDateTime } from "../../../../lib/admin/format";
import { ACTIVE_ORDER_STATUSES, ORDER_STATUS_LABEL, type OrderRow, type OrderStatus, type PaymentStatus } from "../../../../lib/admin/api/orders";
import { DateTime, StatusBadge, cn } from "../../_ui";

/** Payment status tones/labels (the shared StatusBadge only knows generic words). */
export function PaymentBadge({ status }: { status: PaymentStatus | string }) {
  const tone = status === "PAID" ? "green" : status === "REFUNDED" ? "blue" : status === "FAILED" ? "red" : "amber";
  return <StatusBadge status={status} tone={tone} />;
}
export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const tone = status === "DELIVERED" ? "green" : status === "CANCELLED" ? "red" : status === "PENDING_PAYMENT" ? "gray" : status === "PLACED" ? "amber" : status === "SCHEDULED" ? "purple" : "blue";
  return <StatusBadge status={status} label={ORDER_STATUS_LABEL[status]} tone={tone} />;
}

export function fmtDuration(ms: number): string {
  const m = Math.max(1, Math.round(ms / 60000));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
}

export interface OrderFlag {
  kind: "late" | "stuck";
  label: string;
}
/** Late: an active order past its promised time. Stuck: not accepted for 15+ min, or unpaid for 30+ min. */
export function orderFlags(o: Pick<OrderRow, "status" | "eta" | "placedAt" | "createdAt" | "type" | "scheduledFor">, now = Date.now()): OrderFlag[] {
  const out: OrderFlag[] = [];
  const placed = new Date(o.placedAt ?? o.createdAt).getTime();
  if (o.status === "PENDING_PAYMENT") {
    if (now - placed > 30 * 60_000) out.push({ kind: "stuck", label: `Unpaid ${fmtDuration(now - placed)}` });
    return out;
  }
  if (!ACTIVE_ORDER_STATUSES.includes(o.status)) return out;
  if (o.status === "PLACED" && now - placed > 15 * 60_000) out.push({ kind: "stuck", label: `Not accepted ${fmtDuration(now - placed)}` });
  const expected = new Date(o.type === "scheduled" && o.scheduledFor ? o.scheduledFor : o.eta.expectedAt).getTime();
  if (now > expected + 60_000) out.push({ kind: "late", label: `Late ${fmtDuration(now - expected)}` });
  return out;
}

export function FlagPills({ flags, className }: { flags: OrderFlag[]; className?: string }) {
  if (!flags.length) return null;
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-1", className)}>
      {flags.map((f) => (
        <span key={f.label} className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-1.5 py-[2px] text-[11px] font-bold", f.kind === "stuck" ? "bg-[#FDECEC] text-[#B42323]" : "bg-[#FFF1E0] text-[#A35200]")}>
          {f.kind === "stuck" ? <AlertTriangle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
          {f.label}
        </span>
      ))}
    </span>
  );
}

/** "Expected 7:45 PM" / "Delivered 7:30 PM" style cell for the ETA column. */
export function EtaCell({ o }: { o: OrderRow }) {
  if (o.status === "DELIVERED") return <span className="text-[#5B6B65]">Delivered <DateTime value={o.deliveredAt} relative /></span>;
  if (o.status === "CANCELLED") return <span className="text-[#8A9791]">—</span>;
  const when = o.type === "scheduled" && o.scheduledFor ? o.scheduledFor : o.eta.expectedAt;
  return (
    <div>
      <div className="whitespace-nowrap text-[13px]">{o.type === "scheduled" ? "Scheduled " : ""}{formatDateTime(when).replace(/ IST$/, "")}</div>
      <div className="text-[11.5px] text-[#8A9791]">{o.type === "scheduled" ? "slot" : `${o.etaMinutes} min promise`}</div>
    </div>
  );
}
