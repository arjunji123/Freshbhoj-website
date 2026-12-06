// Typed wrappers for /admin/content/{fssai,support,waitlist}.
import { adminDelete, adminGet, adminPost, type Paged, type QueryParams } from "../adminApi";

const B = "/admin/content";

// ── FSSAI assistance ───────────────────────────────────────────────────────
export type FssaiStatus = "PENDING_PAYMENT" | "DOCUMENTS_SUBMITTED" | "APPLICATION_FILED" | "GOVT_REVIEW_IN_PROGRESS" | "APPROVED" | "REJECTED" | string;
export interface FssaiRow {
  id: string;
  status: FssaiStatus;
  paymentStatus: string;
  totalFee: number;
  licenseNumber: string | null;
  validFrom: string | null;
  validTill: string | null;
  rejectionReason: string | null;
  submittedAt: string | null;
  filedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  account: { id: string; phone: string; ownerName: string | null; kitchen: { id: string; name: string; city: string | null } | null };
}
export interface FssaiDocument {
  id: string;
  type: string;
  status: string;
  remarks: string | null;
  createdAt: string;
  fileUrl: string | null;
}
export interface FssaiDetail extends Omit<FssaiRow, "account"> {
  certificateUrl?: string | null;
  documents: FssaiDocument[];
  account: { id: string; phone: string; ownerName: string | null; email: string | null; kitchen: { id: string; name: string; city: string | null; fssaiLicense?: string | null } | null };
  [k: string]: unknown;
}
export type FssaiTarget = "APPLICATION_FILED" | "GOVT_REVIEW_IN_PROGRESS" | "APPROVED" | "REJECTED";
export interface FssaiStatusInput {
  status: FssaiTarget;
  note?: string;
  licenseNumber?: string;
  validFrom?: string;
  validTill?: string;
  certificateUrl?: string;
}
export const fssaiApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<FssaiRow>>(`${B}/fssai`, q, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<FssaiDetail>(`${B}/fssai/${id}`, undefined, { signal }),
  setStatus: (id: string, b: FssaiStatusInput) => adminPost<FssaiDetail>(`${B}/fssai/${id}/status`, b),
};

// ── Support escalations ────────────────────────────────────────────────────
export type EscalationStatus = "OPEN" | "RESOLVED" | string;
export interface Escalation {
  id: string;
  reason: string;
  status: EscalationStatus;
  createdAt: string;
  resolvedAt: string | null;
  assignedTo: string | null;
  assignedAt: string | null;
  resolutionNote: string | null;
  conversationId: string | null;
  /** BHOJAI = a kitchen partner escalated from BhojAI; ORDER_HELP = a customer asked for help with an order. */
  source?: "BHOJAI" | "ORDER_HELP";
  issueType?: SupportIssueType | null;
  orderId?: string | null;
  /** Null for customer order-help tickets. */
  account: { id: string; phone: string; ownerName: string | null; kitchen: { id: string; name: string } | null } | null;
  user?: { id: string; fullName: string | null; phone: string } | null;
  order?: { id: string; orderNumber: string; status: string; totalAmount: number; paymentStatus: string; paymentMethod: string; kitchen: { id: string; name: string } } | null;
  _count?: { messages: number };
}
export type SupportIssueType = "LATE" | "MISSING_ITEM" | "WRONG_ITEM" | "QUALITY" | "PAYMENT_REFUND" | "OTHER";
export const ISSUE_LABEL: Record<SupportIssueType, string> = { LATE: "Late order", MISSING_ITEM: "Missing item", WRONG_ITEM: "Wrong item", QUALITY: "Food quality", PAYMENT_REFUND: "Payment or refund", OTHER: "Something else" };
export interface EscalationDetail extends Escalation {
  conversation: { id: string | null; messages: Array<{ id: string; role: "USER" | "MODEL"; text: string; createdAt: string }> };
  thread?: Array<{ id: string; sender: "CUSTOMER" | "SUPPORT"; body: string; createdAt: string }>;
  order?: (NonNullable<Escalation["order"]> & {
    itemsTotal: number; discount: number; tipAmount: number; taxes: number; deliveryFee: number; slotType: string; scheduledFor: string | null; cancelReason: string | null;
    items: Array<{ name: string; quantity: number; lineTotal: number }>; kitchen: { id: string; name: string; contactPhone: string | null };
  }) | null;
  adminOrderPath?: string | null;
}
export const supportApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<Escalation>>(`${B}/support`, q, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<EscalationDetail>(`${B}/support/${id}`, undefined, { signal }),
  assign: (id: string, assignee: string) => adminPost<EscalationDetail>(`${B}/support/${id}/assign`, { assignee }),
  resolve: (id: string, note: string) => adminPost<EscalationDetail>(`${B}/support/${id}/resolve`, { note }),
  reply: (id: string, body: string) => adminPost<EscalationDetail>(`${B}/support/${id}/reply`, { body }),
  reopen: (id: string) => adminPost<EscalationDetail>(`${B}/support/${id}/reopen`),
};

// ── Waitlist ───────────────────────────────────────────────────────────────
export interface WaitlistUser {
  id: string;
  fullName: string;
  mobileNo: string;
  email: string | null;
  city: string | null;
  state: string | null;
  areaPincode: string | null;
  role: string | null;
  aboutYourself: string | null;
  taste: string | null;
  lookingFor: string[] | string | null;
  isVerified: boolean;
  createdAt: string;
  [k: string]: unknown;
}
export interface WaitlistKitchen {
  id: string;
  kitchenName: string;
  contactPerson: string | null;
  mobileNo: string;
  email: string | null;
  city: string | null;
  state: string | null;
  vendorType: string | null;
  avgMealPrice: number | string | null;
  fssaiStatus: string | null;
  fssaiLicenseNo: string | null;
  deliveryCapability: string | null;
  serviceTiming: string[];
  interestedInReels: boolean;
  isVerified: boolean;
  createdAt: string;
  [k: string]: unknown;
}
export interface WaitlistSummary {
  users: { total: number; byCity: Array<{ city: string; count: number }> };
  kitchens: { total: number; byCity: Array<{ city: string; count: number }> };
}
export const waitlistApi = {
  summary: (signal?: AbortSignal) => adminGet<WaitlistSummary>(`${B}/waitlist/summary`, undefined, { signal }),
  users: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<WaitlistUser>>(`${B}/waitlist/users`, q, { signal }),
  kitchens: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<WaitlistKitchen>>(`${B}/waitlist/kitchens`, q, { signal }),
  removeUser: (id: string) => adminDelete<{ ok: true }>(`${B}/waitlist/users/${id}`, undefined, { query: { confirm: "true" } }),
  removeKitchen: (id: string) => adminDelete<{ ok: true }>(`${B}/waitlist/kitchens/${id}`, undefined, { query: { confirm: "true" } }),
};
