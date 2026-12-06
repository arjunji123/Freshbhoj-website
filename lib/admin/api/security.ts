// Typed wrappers for /admin/security (OTP logs + login sessions). Never carries OTP codes or token values.
import { adminGet, adminPost, type Paged, type QueryParams } from "../adminApi";

export type OtpStatus = "PENDING" | "USED" | "EXPIRED" | "LOCKED";
export interface OtpLogRow {
  id: string;
  phone: string; // masked: ******1234
  purpose: "LOGIN" | "VERIFY_PHONE" | "RESET" | "ACCOUNT_DELETION";
  status: OtpStatus;
  attempts: number;
  maxAttempts: number;
  ip: string | null;
  userId: string | null;
  createdAt: string;
  expiresAt: string;
}
export interface SessionRow {
  id: string;
  type: "customer" | "kitchen";
  subjectId: string;
  subjectName: string | null;
  phone: string;
  device: string | null;
  ip: string | null;
  issuedAt: string;
  expiresAt: string;
  revoked: boolean;
  state: "active" | "revoked" | "expired";
}

export const securityApi = {
  otpLogs: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<OtpLogRow>>("/admin/security/otp-logs", q, { signal }),
  revealPhone: (id: string) => adminPost<{ id: string; phone: string }>(`/admin/security/otp-logs/${id}/reveal-phone`, {}),
  sessions: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<SessionRow>>("/admin/security/sessions", q, { signal }),
  revoke: (type: SessionRow["type"], id: string) => adminPost<{ ok: true }>(`/admin/security/sessions/${type}/${id}/revoke`, {}),
  revokeSubject: (type: SessionRow["type"], subjectId: string) => adminPost<{ ok: true; revokedSessions: number }>("/admin/security/sessions/revoke-subject", { type, subjectId }),
  forceLogoutAll: (scope: "customers" | "kitchens" | "all") =>
    adminPost<{ ok: true; revokedCustomerSessions: number; revokedKitchenSessions: number }>("/admin/security/sessions/force-logout-all", { scope, confirm: "LOGOUT ALL" }),
};
