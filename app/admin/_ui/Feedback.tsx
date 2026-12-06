import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { cn } from "./cn";
import { Button } from "./Button";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("adm-skel rounded-md", className)} />;
}

export function Spinner({ className }: { className?: string }) {
  return <span role="status" aria-label="Loading" className={cn("adm-spin inline-block h-4 w-4 rounded-full border-2 border-[#12865F]/20 border-t-[#12865F]", className)} />;
}

export function EmptyState({ icon, title, description, action, tone = "empty", className }: { icon?: ReactNode; title: string; description?: ReactNode; action?: ReactNode; tone?: "empty" | "error"; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-14 text-center", className)}>
      <div className={cn("mb-4 grid h-12 w-12 place-items-center rounded-2xl [&>svg]:h-6 [&>svg]:w-6", tone === "error" ? "bg-[#FDECEC] text-[#D14343]" : "bg-[#E6F6EF] text-[#12865F]")}>{icon ?? (tone === "error" ? <AlertTriangle /> : <Inbox />)}</div>
      <h3 className="text-[15px] font-bold text-[#0F1F1A]">{title}</h3>
      {description && <p className="mt-1 max-w-[380px] text-[13.5px] leading-relaxed text-[#5B6B65]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry, className }: { message?: string; onRetry?: () => void; className?: string }) {
  return <EmptyState tone="error" className={className} title="Could not load this" description={message || "Something went wrong. Please try again."} action={onRetry && <Button onClick={onRetry}>Try again</Button>} />;
}

// ── StatusBadge ─────────────────────────────────────────────────────────────

type Tone = "green" | "amber" | "red" | "blue" | "gray" | "purple";
const TONES: Record<Tone, { bg: string; fg: string; dot: string }> = {
  green: { bg: "bg-[#E6F6EF]", fg: "text-[#0C6446]", dot: "bg-[#12865F]" },
  amber: { bg: "bg-[#FFF4D9]", fg: "text-[#8A5A00]", dot: "bg-[#F2A900]" },
  red: { bg: "bg-[#FDECEC]", fg: "text-[#B42323]", dot: "bg-[#D14343]" },
  blue: { bg: "bg-[#E7F1FC]", fg: "text-[#1A5FA8]", dot: "bg-[#1E7BD8]" },
  gray: { bg: "bg-[#EEF2F0]", fg: "text-[#4A5A54]", dot: "bg-[#8A9791]" },
  purple: { bg: "bg-[#F0EAFB]", fg: "text-[#5B35A6]", dot: "bg-[#7C54D6]" },
};
const STATUS_TONE: Record<string, Tone> = {
  // generic
  ACTIVE: "green", ENABLED: "green", LIVE: "green", PUBLISHED: "green", APPROVED: "green", VERIFIED: "green", PAID: "green", SUCCESS: "green", SUCCEEDED: "green", COMPLETED: "green", DELIVERED: "green", CAPTURED: "green", RESOLVED: "green", SETTLED: "green", PROCESSED: "green", OPEN_NOW: "green",
  PENDING: "amber", PENDING_REVIEW: "amber", PENDING_APPROVAL: "amber", PENDING_PROFILE: "amber", IN_REVIEW: "amber", UNDER_REVIEW: "amber", PROCESSING: "amber", AWAITING_PAYMENT: "amber", PAUSED: "amber", SCHEDULED: "amber", DRAFT: "amber", NEW: "amber", INITIATED: "amber", REQUESTED: "amber", EXPIRING: "amber",
  CONFIRMED: "blue", ACCEPTED: "blue", PREPARING: "blue", READY: "blue", OUT_FOR_DELIVERY: "blue", DISPATCHED: "blue", IN_PROGRESS: "blue", ASSIGNED: "blue", OPEN: "blue", REFUNDED: "blue", PARTIALLY_REFUNDED: "blue",
  REJECTED: "red", FAILED: "red", CANCELLED: "red", CANCELED: "red", BANNED: "red", BLOCKED: "red", SUSPENDED: "red", EXPIRED: "red", DECLINED: "red", REMOVED: "red", DELETED: "red", FLAGGED: "red", REVERSED: "red",
  INACTIVE: "gray", DISABLED: "gray", ARCHIVED: "gray", CLOSED: "gray", UNVERIFIED: "gray", NOT_STARTED: "gray", UNKNOWN: "gray",
  PREMIUM: "purple", PRO: "purple", FEATURED: "purple",
};
const pretty = (s: string) => s.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

export function statusTone(status: string): Tone {
  return STATUS_TONE[status.toUpperCase().replace(/[\s-]+/g, "_")] ?? "gray";
}

/** Coloured pill for any status string (ORDER, PAYMENT, KITCHEN, KYC...). Override `tone` for custom ones. */
export function StatusBadge({ status, label, tone, dot = true, className }: { status: string | null | undefined; label?: string; tone?: Tone; dot?: boolean; className?: string }) {
  if (!status) return <span className="text-[#8A9791]">—</span>;
  const t = TONES[tone ?? statusTone(status)];
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-[3px] text-[12px] font-semibold leading-none", t.bg, t.fg, className)}>
      {dot && <span className={cn("h-1.5 w-1.5 rounded-full", t.dot)} aria-hidden />}
      {label ?? pretty(status)}
    </span>
  );
}
