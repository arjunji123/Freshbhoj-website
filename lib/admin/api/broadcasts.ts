import { adminGet, adminPost, type Paged } from "../adminApi";

export type BroadcastAudience = "CUSTOMERS" | "KITCHENS" | "BOTH";
export type CustomerSegment = "ALL" | "CITY" | "ORDERED_RECENT" | "NEVER_ORDERED" | "SUBSCRIBERS";
export type KitchenSegment = "ALL" | "STATUS";
export type KitchenAccountStatus = "PENDING_VERIFICATION" | "ONBOARDING" | "UNDER_REVIEW" | "ACTIVE" | "REJECTED" | "SUSPENDED";
export type BroadcastStatus = "SCHEDULED" | "SENDING" | "SENT" | "FAILED" | "CANCELLED";
export type BroadcastKind = "PROMOTION" | "SERVICE";

/** The flat "who gets it" fields; the same shape is the GET preview query and part of the POST body. */
export interface AudienceInput {
  audience: BroadcastAudience;
  customerSegment?: CustomerSegment;
  customerCity?: string;
  customerDays?: number;
  kitchenSegment?: KitchenSegment;
  kitchenStatus?: KitchenAccountStatus;
  kitchenCity?: string;
}
export interface BroadcastInput extends AudienceInput {
  title: string;
  body: string;
  deepLink?: string;
  kind?: BroadcastKind;
  /** ISO time; omit to send immediately. */
  sendAt?: string;
  /** Echo of the audience size, required above 100 people. */
  confirmAudience?: number;
}
export interface AudiencePreview {
  audience: BroadcastAudience;
  customers: { count: number; devices: number };
  kitchens: { count: number; devices: number };
  total: number;
  confirmThreshold: number;
  requiresConfirm: boolean;
  pushEnabled: boolean;
}
export interface Broadcast {
  id: string;
  title: string;
  body: string;
  deepLink: string | null;
  audience: BroadcastAudience;
  segment: { customers?: { type: CustomerSegment; city?: string; days?: number }; kitchens?: { type: KitchenSegment; status?: string; city?: string } };
  kind: BroadcastKind;
  status: BroadcastStatus;
  scheduledAt: string;
  startedAt: string | null;
  sentAt: string | null;
  createdAt: string;
  error: string | null;
  stats: { targeted: number; inApp: number; pushSent: number; pushFailed: number; pushSkipped: number };
}
export interface BroadcastList extends Paged<Broadcast> {
  summary: { usedLast24h: number; dailyLimit: number; scheduled: number; pushEnabled: boolean };
}
export interface TestSendResult {
  customer: { inApp: boolean; push: { sent: number; skipped: number; failed: number } } | null;
  kitchen: { inApp: boolean; push: { sent: number; skipped: number; failed: number } } | null;
  pushEnabled: boolean;
}

export const CUSTOMER_SEGMENT_LABEL: Record<CustomerSegment, string> = {
  ALL: "All customers",
  CITY: "Customers in a city",
  ORDERED_RECENT: "Ordered recently",
  NEVER_ORDERED: "Never ordered",
  SUBSCRIBERS: "Meal plan subscribers",
};

/** One line describing who a stored broadcast went to. */
export function describeSegment(b: Pick<Broadcast, "audience" | "segment">): string {
  const parts: string[] = [];
  const c = b.segment.customers;
  if (c) {
    parts.push(c.type === "CITY" ? `Customers in ${c.city}` : c.type === "ORDERED_RECENT" ? `Customers who ordered in the last ${c.days} days` : CUSTOMER_SEGMENT_LABEL[c.type]);
  }
  const k = b.segment.kitchens;
  if (k) {
    const status = k.type === "STATUS" ? `kitchens: ${String(k.status).toLowerCase().replace(/_/g, " ")}` : "Live kitchens";
    parts.push(k.city ? `${status} in ${k.city}` : status);
  }
  return parts.join(" + ") || b.audience;
}

export const broadcastsApi = {
  list: (query: Record<string, string | number | undefined>, signal?: AbortSignal) => adminGet<BroadcastList>("/admin/broadcasts", query, { signal }),
  audience: (input: AudienceInput, signal?: AbortSignal) => adminGet<AudiencePreview>("/admin/broadcasts/audience", { ...input }, { signal }),
  create: (dto: BroadcastInput) => adminPost<Broadcast>("/admin/broadcasts", dto),
  sendNow: (id: string) => adminPost<Broadcast>(`/admin/broadcasts/${id}/send-now`),
  cancel: (id: string) => adminPost<Broadcast>(`/admin/broadcasts/${id}/cancel`),
  test: (dto: { phone: string; title: string; body: string; deepLink?: string }) => adminPost<TestSendResult>("/admin/broadcasts/test", dto),
};
