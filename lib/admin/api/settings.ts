import { adminDelete, adminGet, adminPatch, adminPost, type Paged } from "../adminApi";

// ── App config ──────────────────────────────────────────────────────────────
export interface ConfigField {
  key: string;
  group: string;
  label: string;
  type: "int" | "number" | "string";
  min?: number;
  max?: number;
  maxLength?: number;
  format?: string;
  value: number | string | null;
  default: number | string | null;
  source: "DB" | "DEFAULT";
  updatedAt: string | null;
}
export interface ConfigResponse {
  fields: ConfigField[];
  readOnly: { key: string; value: number | string; reason: string }[];
  notes: string[];
}
export const configApi = {
  get: (signal?: AbortSignal) => adminGet<ConfigResponse>("/admin/content/config", undefined, { signal }),
  /** `null` resets a key to its default. */
  update: (values: Record<string, number | string | null>) => adminPatch<ConfigResponse>("/admin/content/config", { values }),
};

// ── FAQs ────────────────────────────────────────────────────────────────────
export interface Faq {
  id: string;
  category: string;
  question: string;
  answer: string;
  sortOrder: number;
  isActive: boolean;
}
export type FaqList = Paged<Faq> & { usingBuiltInDefaults?: boolean };
export interface FaqInput {
  category?: string;
  question: string;
  answer: string;
  sortOrder?: number;
  isActive?: boolean;
}
export const faqApi = {
  list: (query: Record<string, string | number | boolean | undefined>, signal?: AbortSignal) => adminGet<FaqList>("/admin/content/faqs", query, { signal }),
  create: (dto: FaqInput) => adminPost<Faq>("/admin/content/faqs", dto),
  update: (id: string, dto: Partial<FaqInput>) => adminPatch<Faq>(`/admin/content/faqs/${id}`, dto),
  remove: (id: string) => adminDelete<{ ok: true }>(`/admin/content/faqs/${id}?confirm=true`),
  reorder: (ids: string[]) => adminPost<{ ok: true }>("/admin/content/faqs/reorder", { ids }),
};

// ── System health ───────────────────────────────────────────────────────────
export interface SystemSnapshot {
  status: string;
  time: string;
  node: { version: string; env: string; uptimeSeconds: number; pid: number };
  memoryMb: { rss: number; heapUsed: number };
  database: { reachable: boolean; latencyMs: number; migrations: { applied: number; unfinished: number; latest: string | null } };
  rowCounts: Record<string, number>;
  background: { cronJobs: unknown[]; note: string };
  features: { paymentsEnabled: boolean; redisEnabled: boolean };
}
export const systemApi = { get: (signal?: AbortSignal) => adminGet<SystemSnapshot>("/admin/content/system", undefined, { signal }) };

// ── Categories & cuisines ───────────────────────────────────────────────────
export interface Category {
  id: string;
  slug: string;
  name: string;
  iconUrl: string | null;
  slot: string | null;
  sortOrder: number;
  isActive: boolean;
  mealsCount: number;
}
export interface Cuisine {
  id: string;
  slug: string;
  name: string;
  iconUrl: string | null;
  imageUrl: string | null;
  sortOrder: number;
  isActive: boolean;
  mealsCount: number;
}
export type TaxonomyKind = "categories" | "cuisines";
export const taxonomyApi = {
  list: <T>(kind: TaxonomyKind, signal?: AbortSignal) => adminGet<{ items: T[] }>(`/admin/catalog/${kind}`, undefined, { signal }),
  create: (kind: TaxonomyKind, dto: Record<string, unknown>) => adminPost(`/admin/catalog/${kind}`, dto),
  update: (kind: TaxonomyKind, id: string, dto: Record<string, unknown>) => adminPatch(`/admin/catalog/${kind}/${id}`, dto),
  remove: (kind: TaxonomyKind, id: string) => adminDelete(`/admin/catalog/${kind}/${id}`),
};
