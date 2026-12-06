// Customer-side API client for the website. Mirrors the mobile app's client
// (`freshbhoj app/src/api/client.ts` + `endpoints/auth.api.ts`) so both talk to
// the same backend with the same payloads. See lib/CUSTOMER_WEB_FOUNDATION.md.

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;
const TOKENS_KEY = "fb_customer_tokens";
const USER_KEY = "fb_customer_user";
const AUTH_EVENT = "fb-auth-change";
const REQUEST_TIMEOUT_MS = 20_000;

// ── Types ─────────────────────────────────────────────────────────────────

export interface CustomerTokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn?: number;
  tokenType?: string;
}

export interface CustomerUser {
  id: string;
  phone: string;
  fullName: string | null;
  email: string | null;
  profileImage: string | null;
  status: "ACTIVE" | "INACTIVE" | "BANNED" | "PENDING_PROFILE";
  city: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
}

export interface CustomerVerifyResult {
  isNewUser: boolean;
  user: CustomerUser;
  tokens: CustomerTokenPair;
}

/** Response of `POST /auth/identify`. */
export interface IdentifyResult {
  isUser: boolean;
  isKitchen: boolean;
}

interface ApiEnvelope<T> {
  success?: boolean;
  statusCode?: number;
  message?: string;
  data: T;
}

export class CustomerApiError extends Error {
  readonly status: number;
  /** Machine code from the backend, e.g. RATE_LIMITED, PAYMENTS_DISABLED, CART_KITCHEN_CONFLICT. */
  readonly code?: string;
  /** Seconds until a rate-limited action can be retried (429). */
  readonly retryAfterSeconds?: number;
  readonly errors?: string[];
  readonly payload?: unknown;

  constructor(status: number, message: string, extra?: { code?: string; retryAfterSeconds?: number; errors?: string[]; payload?: unknown }) {
    super(message);
    this.name = "CustomerApiError";
    this.status = status;
    this.code = extra?.code;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.errors = extra?.errors;
    this.payload = extra?.payload;
  }

  /** Offline, timed out, or the server could not be reached. */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
  get isUnauthorized(): boolean {
    return this.status === 401;
  }
  get isRateLimited(): boolean {
    return this.status === 429;
  }
}

// ── Token storage (localStorage, SSR-safe) ────────────────────────────────

function notifyAuthChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(AUTH_EVENT));
}

function readTokens(): CustomerTokenPair | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(TOKENS_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as CustomerTokenPair;
    return parsed?.accessToken ? parsed : null;
  } catch {
    return null;
  }
}

function writeTokens(tokens: CustomerTokenPair | null) {
  if (typeof window === "undefined") return;
  if (tokens) window.localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  else window.localStorage.removeItem(TOKENS_KEY);
  notifyAuthChange();
}

/** Small snapshot of the signed-in user so UI that has no provider (marketing header) can show an avatar. */
function writeUserSnapshot(user: CustomerUser | null) {
  if (typeof window === "undefined") return;
  if (user) {
    window.localStorage.setItem(USER_KEY, JSON.stringify({ fullName: user.fullName, profileImage: user.profileImage }));
  } else {
    window.localStorage.removeItem(USER_KEY);
  }
  notifyAuthChange();
}

export const customerSession = {
  getTokens: readTokens,
  setTokens: writeTokens,
  setUserSnapshot: writeUserSnapshot,
  /** Removes tokens + the user snapshot. Does not call the server. */
  clear() {
    if (typeof window === "undefined") return;
    window.localStorage.removeItem(TOKENS_KEY);
    window.localStorage.removeItem(USER_KEY);
    notifyAuthChange();
  },
  KEYS: { tokens: TOKENS_KEY, user: USER_KEY, event: AUTH_EVENT },
};

/** Set once by `CustomerAuthProvider` so a dead session (refresh also failed) can bounce to sign-in. */
let onSessionExpired: (() => void) | null = null;
export function setOnCustomerSessionExpired(handler: (() => void) | null) {
  onSessionExpired = handler;
}

// ── Helpers ───────────────────────────────────────────────────────────────

/** Backend validates with `IsMobilePhone('en-IN')`, which wants E.164. */
export function toE164(phone: string): string {
  return `+91${phone.replace(/\D/g, "").slice(-10)}`;
}

function formatRetry(seconds: number): string {
  if (seconds < 90) return `${seconds} second${seconds === 1 ? "" : "s"}`;
  const mins = Math.ceil(seconds / 60);
  if (mins < 90) return `${mins} minutes`;
  const hrs = Math.ceil(mins / 60);
  return `${hrs} hour${hrs === 1 ? "" : "s"}`;
}

function errorMessage(envelope: { message?: string; errors?: unknown } | null, status: number): string {
  if (Array.isArray(envelope?.errors) && envelope.errors.length > 0) {
    const joined = envelope.errors.filter((e): e is string => typeof e === "string").slice(0, 2).join(". ");
    if (joined) return joined;
  }
  if (typeof envelope?.message === "string" && envelope.message) return envelope.message;
  return status >= 500 ? "Something went wrong on our side. Please try again." : "Something went wrong, please try again";
}

function buildQuery(query?: Record<string, unknown>): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) {
      value.forEach((v) => {
        if (v !== undefined && v !== null && v !== "") params.append(key, String(v));
      });
    } else {
      params.append(key, String(value));
    }
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

// ── Single-flight refresh ─────────────────────────────────────────────────
// Refresh tokens rotate on every use, so concurrent 401s must share ONE refresh.
// `rejected` = server says the refresh token is dead (sign out); `unavailable` =
// network/5xx (keep the session, we just could not find out).
type RefreshOutcome = "ok" | "rejected" | "unavailable";
let refreshPromise: Promise<RefreshOutcome> | null = null;

async function refreshTokens(): Promise<RefreshOutcome> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async (): Promise<RefreshOutcome> => {
    const current = readTokens();
    if (!current?.refreshToken) return "rejected";

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(`${BASE_URL}/api/v1/auth/token/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
        signal: controller.signal,
      });
      if (res.status >= 500) return "unavailable";
      if (!res.ok) return "rejected";
      const body: ApiEnvelope<CustomerTokenPair> | null = await res.json().catch(() => null);
      if (!body?.data?.accessToken) return "rejected";
      writeTokens({ ...body.data, refreshToken: body.data.refreshToken ?? current.refreshToken });
      return "ok";
    } catch {
      return "unavailable";
    } finally {
      clearTimeout(timer);
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

// ── Generic fetch ─────────────────────────────────────────────────────────

export interface CustomerFetchOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** JSON-serialised unless it is a `FormData` (multipart; boundary header set by fetch). */
  body?: unknown;
  /** Query params; arrays repeat the key, empty values are dropped. */
  query?: Record<string, unknown>;
  /** Do not attach the access token and do not attempt a refresh on 401. */
  skipAuth?: boolean;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Typed call to `${NEXT_PUBLIC_BASE_URL}/api/v1${path}`. Unwraps the `{ message, data }`
 * envelope and resolves with `data`. Throws `CustomerApiError` on any failure.
 * Attaches the access token, and on a 401 does one single-flight refresh + retry.
 */
export async function customerFetch<T>(path: string, options: CustomerFetchOptions = {}, isRetry = false): Promise<T> {
  const { method = "GET", body, query, skipAuth = false, signal, timeoutMs = REQUEST_TIMEOUT_MS } = options;
  const tokens = skipAuth ? null : readTokens();
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);

  let res: Response;
  try {
    res = await fetch(`${BASE_URL}/api/v1${path}${buildQuery(query)}`, {
      method,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(body === undefined || isFormData ? {} : { "Content-Type": "application/json" }),
        ...(tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : {}),
      },
      body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new CustomerApiError(
      0,
      (err as Error)?.name === "AbortError"
        ? "That took too long. Check your connection and try again."
        : "Can't reach FreshBhoj right now. Check your connection and try again.",
    );
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }

  if (res.status === 401 && !skipAuth && !isRetry && tokens) {
    const outcome = await refreshTokens();
    if (outcome === "ok") return customerFetch<T>(path, options, true);
    if (outcome === "unavailable") {
      throw new CustomerApiError(0, "Can't reach FreshBhoj right now. Check your connection and try again.");
    }
    customerSession.clear();
    onSessionExpired?.();
    throw new CustomerApiError(401, "Your session expired. Please sign in again.");
  }

  const text = await res.text();
  let envelope: (ApiEnvelope<T> & { errors?: unknown; code?: unknown; retryAfterSeconds?: unknown }) | null = null;
  if (text) {
    try {
      envelope = JSON.parse(text);
    } catch {
      envelope = null;
    }
  }

  // The backend lazily creates per-user rows (e.g. the wallet) on first read; two concurrent first reads can make the
  // loser answer 409 "That record already exists." although the row now exists. A single delayed retry of a GET is safe.
  if (res.status === 409 && method === "GET" && !isRetry && /already exists/i.test(String(envelope?.message ?? ""))) {
    await new Promise((r) => setTimeout(r, 300));
    return customerFetch<T>(path, options, true);
  }

  if (!res.ok) {
    const code = typeof envelope?.code === "string" ? envelope.code : undefined;
    const retry =
      typeof envelope?.retryAfterSeconds === "number" && envelope.retryAfterSeconds > 0 ? Math.ceil(envelope.retryAfterSeconds) : undefined;
    let message = errorMessage(envelope, res.status);
    if (res.status === 429 && retry) message = `Too many attempts. Please try again in ${formatRetry(retry)}.`;
    else if (res.status === 429 && !envelope?.message) message = "Too many attempts. Please wait a bit and try again.";
    throw new CustomerApiError(res.status, message, {
      code,
      retryAfterSeconds: retry,
      errors: Array.isArray(envelope?.errors) ? (envelope.errors as string[]) : undefined,
      payload: envelope,
    });
  }

  // Cart writes from anywhere (browse pages included) tell the shared cart store to refresh (see lib/useCartCount.ts).
  if (method !== "GET" && path.startsWith("/customer/cart") && typeof window !== "undefined") {
    window.dispatchEvent(new Event("fb-cart-changed"));
  }

  return (envelope?.data ?? null) as T;
}

// ── Auth endpoints (same paths/payloads as the mobile app) ────────────────

export const customerAuthApi = {
  /**
   * NEW endpoint. `POST /auth/identify { phone }` -> `{ isUser, isKitchen }`.
   * Tells the sign-in screen which OTP flow(s) a phone belongs to.
   */
  identify: (phone: string) =>
    customerFetch<IdentifyResult>("/auth/identify", { method: "POST", body: { phone: toE164(phone) }, skipAuth: true }),

  sendOtp: (phone: string) =>
    customerFetch<{ expiresInMinutes: number; devOtp?: string }>("/auth/otp/send", {
      method: "POST",
      body: { phone: toE164(phone) },
      skipAuth: true,
    }),

  verifyOtp: (phone: string, otp: string) =>
    customerFetch<CustomerVerifyResult>("/auth/otp/verify", {
      method: "POST",
      body: { phone: toE164(phone), otp },
      skipAuth: true,
    }),

  logout: (refreshToken?: string) => customerFetch<null>("/auth/logout", { method: "POST", body: { refreshToken } }),

  me: () => customerFetch<CustomerUser>("/auth/me"),
};

// ── Profile / onboarding endpoints (mobile `usersApi` + `referralApi`) ────

export interface CustomerLocationInput {
  latitude: number;
  longitude: number;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

export const customerProfileApi = {
  get: () => customerFetch<CustomerUser>("/customer/profile"),

  /** Multipart like the app (the photo rides along; the web onboarding sends name/email only). */
  complete: (input: { fullName: string; email?: string; profileImage?: Blob }) => {
    const form = new FormData();
    form.append("fullName", input.fullName);
    if (input.email) form.append("email", input.email);
    if (input.profileImage) form.append("profileImage", input.profileImage);
    return customerFetch<CustomerUser>("/customer/profile/complete", { method: "POST", body: form });
  },

  updateLocation: (input: CustomerLocationInput) =>
    customerFetch<CustomerUser>("/customer/profile/location", { method: "PATCH", body: input }),

  redeemReferral: (code: string) =>
    customerFetch<{ coinsEarned: number }>("/referral/redeem", { method: "POST", body: { code } }),
};
