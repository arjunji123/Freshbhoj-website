import { adminGet } from "../adminApi";

export type DashRange = "today" | "7d" | "30d" | "90d";
export type DashMetric = "orders" | "gmv" | "users" | "commission";
export type TopBy = "kitchens" | "meals" | "customers";

export interface Kpi {
  current: number;
  previous: number;
  delta: number;
  /** null when the previous period was 0. */
  deltaPct: number | null;
}
export type KpiKey =
  | "gmvRs" | "tipsRs" | "orders" | "deliveredOrders" | "cancellationRatePct" | "avgOrderValueRs" | "newUsers"
  | "activeUsers" | "newKitchens" | "platformCommissionRs" | "walletTopupsRs" | "refundsRs" | "refundedOrders";

export interface DashAttention {
  kitchensAwaitingReview: number;
  pendingWithdrawals: number;
  pendingPayouts: number;
  openSupportEscalations: number;
  pendingFssaiRequests: number;
  ordersStuck: number;
  ordersStuckThresholdMinutes: number;
  reviewsHidden: number;
}
export interface DashOverview {
  range: DashRange;
  period: { from: string; to: string; previousFrom: string; previousTo: string; days: number };
  commissionPercent: number;
  definitions: Record<string, string>;
  kpis: Record<KpiKey, Kpi>;
  attention: DashAttention;
}
export interface DashSeries {
  metric: DashMetric;
  range: DashRange;
  unit: "INR" | "count";
  total: number;
  points: { date: string; value: number }[];
}
export interface TopKitchen { id: string; name: string; city: string | null; orders: number; deliveredOrders: number; gmvRs: number }
export interface TopMeal { mealId: string; name: string; kitchen: string; quantity: number; orders: number; revenueRs: number }
export interface TopCustomer { id: string; name: string | null; phone: string; city: string | null; orders: number; spendRs: number }
export interface DashTop<T> { by: TopBy; range: DashRange; limit: number; items: T[] }

export interface DashRecent {
  orders: { id: string; orderNumber: string; status: string; totalRs: number; paymentMethod: string; createdAt: string; user: { id: string; fullName: string | null } | null; kitchen: { id: string; name: string } | null }[];
  signups: { id: string; fullName: string | null; phone: string; city: string | null; status: string; createdAt: string }[];
  kitchenApplications: { id: string; phone: string; ownerName: string | null; status: string; submittedAt: string | null; kitchen: { id: string; name: string; city: string | null } | null }[];
}
export interface DashBreakdowns {
  range: DashRange;
  ordersByStatus: { status: string; count: number }[];
  ordersByPaymentMethod: { method: string; count: number; amountRs: number }[];
  ordersByCity: { city: string; count: number; gmvRs: number }[];
  orderItemsByMealSlot: { slot: string; items: number }[];
  userGrowthByCity: { city: string; newUsers: number }[];
  notes?: Record<string, string>;
}

export const dashboardApi = {
  overview: (range: DashRange, signal?: AbortSignal) => adminGet<DashOverview>("/admin/dashboard/overview", { range }, { signal }),
  timeseries: (metric: DashMetric, range: DashRange, signal?: AbortSignal) => adminGet<DashSeries>("/admin/dashboard/timeseries", { metric, range }, { signal }),
  top: <T>(by: TopBy, range: DashRange, limit = 8, signal?: AbortSignal) => adminGet<DashTop<T>>("/admin/dashboard/top", { by, range, limit }, { signal }),
  recent: (signal?: AbortSignal) => adminGet<DashRecent>("/admin/dashboard/recent", undefined, { signal }),
  breakdowns: (range: DashRange, signal?: AbortSignal) => adminGet<DashBreakdowns>("/admin/dashboard/breakdowns", { range }, { signal }),
};
