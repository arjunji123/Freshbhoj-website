// Typed wrappers for /admin/staff (owner only). The access code is only ever in the create / rotate response.
import { adminDelete, adminGet, adminPatch, adminPost, type Paged, type QueryParams } from "../adminApi";

export type StaffRole = "ADMIN" | "SUPPORT" | "FINANCE" | "VIEWER";
export interface StaffRow {
  id: string;
  name: string;
  role: StaffRole;
  note: string | null;
  isActive: boolean;
  codeId: string;
  lockedUntil: string | null;
  lastLoginAt: string | null;
  lastLoginIp: string | null;
  codeRotatedAt: string | null;
  createdByName: string | null;
  createdAt: string;
}
export type StaffWithCode = StaffRow & { accessCode: string; accessCodeShownOnce: true };

export const staffApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<StaffRow>>("/admin/staff", q, { signal }),
  create: (body: { name: string; role: StaffRole; note?: string }) => adminPost<StaffWithCode>("/admin/staff", body),
  update: (id: string, body: { name?: string; role?: StaffRole; note?: string }) => adminPatch<StaffRow>(`/admin/staff/${id}`, body),
  rotate: (id: string) => adminPost<StaffWithCode>(`/admin/staff/${id}/rotate-code`, {}),
  setActive: (id: string, active: boolean) => adminPost<StaffRow>(`/admin/staff/${id}/${active ? "activate" : "deactivate"}`, {}),
  remove: (id: string, name: string) => adminDelete<{ ok: true }>(`/admin/staff/${id}?confirm=${encodeURIComponent(name)}`),
};

export const ROLE_INFO: Record<StaffRole | "OWNER", { label: string; summary: string }> = {
  OWNER: { label: "Owner", summary: "Everything, including staff, commission and legal text. Signs in with the server access code." },
  ADMIN: { label: "Admin", summary: "Everything except managing staff, commission, app availability, legal text and deleting data." },
  SUPPORT: { label: "Support", summary: "Read users, orders and kitchens; work support tickets; hide reviews and reels. No money, no deletes." },
  FINANCE: { label: "Finance", summary: "Payments, payouts, withdrawals, refunds and reports. Read-only elsewhere." },
  VIEWER: { label: "Viewer", summary: "Read-only access to the panel." },
};
