// Typings for /admin/subscriptions. Amounts are whole RUPEES.
export type SubscriptionStatus = "PENDING" | "ACTIVE" | "PAUSED" | "CANCELLED" | "REJECTED";
export const SUBSCRIPTION_STATUSES: SubscriptionStatus[] = ["PENDING", "ACTIVE", "PAUSED", "CANCELLED", "REJECTED"];
export type Weekday = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
export interface SubscriptionRow {
  id: string;
  planName: string;
  planId: string | null;
  foodType: string;
  mealsPerDay: number;
  deliveryDays: Weekday[];
  deliveryTime: string;
  billingCycle: string;
  pricePerCycle: number;
  paymentMethod: string;
  status: SubscriptionStatus;
  startDate: string;
  approvedAt: string | null;
  pausedAt: string | null;
  pausedUntil: string | null;
  cancelledAt: string | null;
  createdAt: string;
  customer: { id: string; fullName: string | null; phone: string };
  kitchen: { id: string; name: string };
  plan: { id: string; name: string } | null;
  deliveries: { scheduled: number; dispatched: number; skipped: number; total: number };
  billing: { cycles: number; totalBilled: number; lastCycleStart: string | null };
}
export interface SubscriptionDelivery {
  id: string;
  date: string;
  status: "SCHEDULED" | "DISPATCHED" | "SKIPPED";
  dispatchedAt: string | null;
  skipReason: string | null;
  meal: { id: string; name: string } | null;
}
export interface SubscriptionDetail extends Omit<SubscriptionRow, "customer" | "deliveries" | "billing"> {
  customer: { id: string; fullName: string | null; phone: string; email: string | null };
  kitchen: { id: string; name: string; slug: string; contactPhone: string | null };
  schedule: { deliveryDays: Weekday[]; deliveryTime: string; mealsPerDay: number; startDate: string };
  pauseExpired: boolean;
  deliveries: SubscriptionDelivery[];
  deliveryCounts: { scheduled: number; dispatched: number; skipped: number; total: number };
  billingEvents: Array<{ id: string; cycleStart: string; amount: number; paymentStatus: string; createdAt: string }>;
  billing: { cycles: number; totalBilled: number; refunded: number };
  walletTransactions: Array<{ id: string; type: "CREDIT" | "DEBIT"; reason: string; amountRs: number; description: string | null; createdAt: string }>;
  adminHistory: Array<{ action: string; at: string; until?: string | null; reason?: string; previousStatus?: string; refunded?: number; date?: string }>;
}
export interface PlanRow {
  id: string;
  name: string;
  billingCycle: string;
  deliveryDays: Weekday[];
  mealsPerDay: number;
  priceRs: number;
  originalPriceRs: number | null;
  dietOptions: string[];
  slotOptions: string[];
  jainAvailable: boolean;
  isPopular: boolean;
  isActive: boolean;
  createdAt: string;
  kitchen: { id: string; name: string };
  subscribers: { total: number; open: number };
}
