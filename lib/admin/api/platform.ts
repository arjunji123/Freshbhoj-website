import { adminDelete, adminGet, adminPost, adminPut, type QueryParams } from "../adminApi";

// ── App availability (maintenance + force update) ───────────────────────────
export type UpdateMode = "SOFT" | "FORCE";
export interface PlatformVersions {
  minVersion: string | null;
  latestVersion: string | null;
  updateMode: UpdateMode;
  storeUrl: string | null;
}
export interface AppAvailability {
  maintenance: { enabled: boolean; message: string; endsAt: string | null };
  android: PlatformVersions;
  ios: PlatformVersions;
}
export interface AppAvailabilityResponse {
  settings: AppAvailability;
  maintenanceActive: boolean;
  defaultMessage: string;
}
export const availabilityApi = {
  get: (signal?: AbortSignal) => adminGet<AppAvailabilityResponse>("/admin/platform/app-availability", undefined, { signal }),
  save: (settings: AppAvailability) => adminPut<AppAvailabilityResponse>("/admin/platform/app-availability", settings),
};

// ── Legal text ──────────────────────────────────────────────────────────────
export interface LegalListItem {
  key: string;
  title: string;
  edited: boolean;
  version: number;
  updatedAt: string | null;
}
export interface LegalRevisionMeta {
  id: string;
  version: number;
  title: string;
  createdAt: string;
}
export interface LegalDoc {
  key: string;
  edited: boolean;
  version: number;
  title: string;
  body: string;
  updatedAt: string | null;
  defaultTitle: string;
  revisions: LegalRevisionMeta[];
}
export const legalApi = {
  list: (signal?: AbortSignal) => adminGet<{ items: LegalListItem[] }>("/admin/legal", undefined, { signal }),
  get: (key: string, signal?: AbortSignal) => adminGet<LegalDoc>(`/admin/legal/${key}`, undefined, { signal }),
  revision: (key: string, id: string, signal?: AbortSignal) => adminGet<LegalRevisionMeta & { body: string }>(`/admin/legal/${key}/revisions/${id}`, undefined, { signal }),
  save: (key: string, body: { title: string; body: string; expectedVersion: number }) => adminPut<LegalDoc>(`/admin/legal/${key}`, body),
  restore: (key: string, id: string) => adminPost<LegalDoc>(`/admin/legal/${key}/revisions/${id}/restore`),
  reset: (key: string) => adminDelete<{ ok: true }>(`/admin/legal/${key}`, undefined, { query: { confirm: "true" } }),
};

// ── Reports ─────────────────────────────────────────────────────────────────
export const REPORT_TYPES = [
  { id: "sales", label: "Sales / GMV" },
  { id: "orders-by-status", label: "Orders by status" },
  { id: "commission", label: "Commission" },
  { id: "refunds", label: "Refunds" },
  { id: "payouts", label: "Payouts" },
  { id: "signups", label: "New users & kitchens" },
  { id: "top-kitchens", label: "Top kitchens" },
  { id: "top-dishes", label: "Top dishes" },
] as const;
export type ReportTypeId = (typeof REPORT_TYPES)[number]["id"];

export interface ReportSummary {
  range: { from: string; to: string };
  city: string | null;
  sales: { orders: number; gmv: number; tips: number };
  ordersByStatus: { status: string; orders: number; value: number }[];
  commission: { deliveredOrders: number; base: number; earned: number; kitchenNet: number };
  refunds: { walletCount: number; walletAmount: number; owedCount: number; owedAmount: number };
  payouts: { paid: number; pending: number; pendingCount: number };
  newUsers: number;
  newKitchens: number;
  topKitchens: { kitchen: string; city: string | null; orders: number; gmv: number; tips?: number }[];
  topDishes: { dish: string; kitchen: string; units: number; revenue: number }[];
  notes: string[];
}
export interface ReportTable {
  type: ReportTypeId;
  title: string;
  range: { from: string; to: string };
  city: string | null;
  columns: { header: string; key: string }[];
  items: Record<string, string | number | null>[];
  meta: { total: number; truncated: boolean; csvRowCap: number };
}
export const reportsApi = {
  summary: (q: QueryParams, signal?: AbortSignal) => adminGet<ReportSummary>("/admin/reports/summary", q, { signal }),
  table: (type: ReportTypeId, q: QueryParams, signal?: AbortSignal) => adminGet<ReportTable>(`/admin/reports/${type}`, q, { signal }),
  cities: (signal?: AbortSignal) => adminGet<{ items: string[] }>("/admin/reports/cities", undefined, { signal }),
};
