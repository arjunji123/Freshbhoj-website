// Direct backend calls used to create fixtures / sessions quickly (no UI), so specs stay fast and independent.
import { request, type APIRequestContext } from "@playwright/test";
import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";

export const API = process.env.E2E_API_URL ?? "http://localhost:4021/api/v1";
export const OTP = process.env.E2E_DEV_OTP ?? "123456";
export const DEMO_PARTNER_PHONES = ["+919999900101", "+919999900102", "+919999900103", "+919999900104", "+919999900105"];

if (/:4000(\/|$)/.test(API)) throw new Error("Refusing to run against port 4000");

let counter = 0;
/** Unique valid Indian mobile per call: +919 + 9 digits derived from time + pid + counter. */
export function uniquePhone(): string {
  const n = (Date.now() % 100_000) * 1000 + ((process.pid % 10) * 100 + (counter++ % 100));
  const phone = `+919${String(n % 1_000_000_000).padStart(9, "0")}`;
  try { // remembered so global-teardown can delete the throwaway accounts again
    mkdirSync(PHONE_LOG_DIR, { recursive: true });
    appendFileSync(path.join(PHONE_LOG_DIR, "phones.log"), phone + "\n");
  } catch { /* logging is best effort */ }
  return phone;
}
export const PHONE_LOG_DIR = path.resolve(__dirname, "../.results");

export type Api = APIRequestContext;
export async function newApi(token?: string): Promise<Api> {
  return request.newContext({
    baseURL: API.replace(/\/?$/, "/"),
    extraHTTPHeaders: token ? { Authorization: `Bearer ${token}` } : {},
  });
}

async function unwrap<T>(res: import("@playwright/test").APIResponse, what: string): Promise<T> {
  const body = await res.json().catch(() => ({}));
  if (!res.ok()) throw new Error(`${what} -> ${res.status()} ${JSON.stringify(body).slice(0, 300)}`);
  return body.data as T;
}

export interface CustomerSession { phone: string; tokens: { accessToken: string; refreshToken: string }; user: Record<string, unknown> & { id: string }; isNewUser: boolean }
export async function customerLogin(phone = uniquePhone(), opts: { complete?: boolean; name?: string } = {}): Promise<CustomerSession> {
  const api = await newApi();
  await unwrap(await api.post("auth/otp/send", { data: { phone } }), "customer otp send");
  const s = await unwrap<CustomerSession>(await api.post("auth/otp/verify", { data: { phone, otp: OTP } }), "customer otp verify");
  let user = s.user;
  if (opts.complete !== false && user.status === "PENDING_PROFILE") {
    const authed = await newApi(s.tokens.accessToken);
    const res = await authed.post("customer/profile/complete", { multipart: { fullName: opts.name ?? "E2E Tester", email: `e2e.${Date.now()}.${Math.random().toString(36).slice(2, 8)}@example.com` } });
    user = await unwrap(res, "profile complete");
    await authed.dispose();
  }
  await api.dispose();
  return { ...s, phone, user };
}

export interface KitchenSession { phone: string; tokens: { accessToken: string; refreshToken: string }; account: Record<string, unknown> & { id: string }; isNewAccount: boolean }
/** Several workers may log in as the same demo phone at once; the OTP is per phone, so retry on a collision. */
async function withRetry<T>(fn: () => Promise<T>, attempts = 5): Promise<T> {
  let last: unknown;
  for (let i = 0; i < attempts; i++) {
    try { return await fn(); } catch (e) { last = e; await new Promise((r) => setTimeout(r, 150 + Math.random() * 500)); }
  }
  throw last;
}

const kitchenCache = new Map<string, { at: number; s: KitchenSession }>();
/** Demo partners are shared between tests: log in once per worker and reuse (tokens live ~15 min). */
export async function kitchenLoginCached(phone: string): Promise<KitchenSession> {
  const hit = kitchenCache.get(phone);
  if (hit && Date.now() - hit.at < 8 * 60_000) return hit.s;
  const s = await kitchenLogin(phone);
  kitchenCache.set(phone, { at: Date.now(), s });
  return s;
}

export async function kitchenLogin(phone: string): Promise<KitchenSession> {
  return withRetry(async () => {
    const api = await newApi();
    try {
      await unwrap(await api.post("partner/auth/otp/send", { data: { phone } }), "kitchen otp send");
      const s = await unwrap<KitchenSession>(await api.post("partner/auth/otp/verify", { data: { phone, otp: OTP } }), "kitchen otp verify");
      return { ...s, phone };
    } finally { await api.dispose(); }
  });
}

export async function adminLogin(code = process.env.ADMIN_ACCESS_CODE): Promise<{ token: string; expiresAt?: string; expiresInSeconds?: number }> {
  if (!code) throw new Error("ADMIN_ACCESS_CODE not available (set env var or keep ../freshbhoj backend/.env)");
  const api = await newApi();
  const r = await unwrap<{ token: string; expiresAt?: string; expiresInSeconds?: number }>(await api.post("admin/auth/login", { data: { code } }), "admin login");
  await api.dispose();
  return r;
}

/** Authenticated GET helper returning `data`. */
export async function getJson<T>(token: string | undefined, url: string): Promise<T> {
  const api = await newApi(token);
  const r = await unwrap<T>(await api.get(url), `GET ${url}`);
  await api.dispose();
  return r;
}
