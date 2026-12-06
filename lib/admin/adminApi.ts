// Owner admin API client. Contract: `${NEXT_PUBLIC_BASE_URL}/api/v1`, envelope { success, statusCode, message, data }.
// Token lives in localStorage (`fb_admin_token` + `fb_admin_token_exp`). A 401 on any authed call clears it and
// sends the owner to /admin/login. See app/admin/README.md.

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;
export const ADMIN_TOKEN_KEY = "fb_admin_token";
export const ADMIN_EXP_KEY = "fb_admin_token_exp";
export const ADMIN_ME_KEY = "fb_admin_me";
export const ADMIN_AUTH_EVENT = "fb-admin-auth-change";
const TIMEOUT_MS = 30_000;

export class AdminApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly retryAfterSeconds?: number;
  readonly payload?: unknown;
  constructor(status: number, message: string, extra?: { code?: string; retryAfterSeconds?: number; payload?: unknown }) {
    super(message);
    this.name = "AdminApiError";
    this.status = status;
    this.code = extra?.code;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.payload = extra?.payload;
  }
  get isNetworkError() {
    return this.status === 0;
  }
  get isUnauthorized() {
    return this.status === 401;
  }
  get isRateLimited() {
    return this.status === 429;
  }
  /** 403: signed in, but the role is not allowed to do this (message says which role/action). */
  get isForbidden() {
    return this.status === 403;
  }
  get isAbort() {
    return this.name === "AdminApiError" && this.code === "ABORTED";
  }
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}
export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}

export type QueryValue = string | number | boolean | null | undefined | Array<string | number>;
export type QueryParams = Record<string, QueryValue>;

// ── Session (SSR-safe) ──────────────────────────────────────────────────────

const hasWindow = () => typeof window !== "undefined";

export const adminSession = {
  getToken(): string | null {
    if (!hasWindow()) return null;
    try {
      const token = window.localStorage.getItem(ADMIN_TOKEN_KEY);
      if (!token) return null;
      const exp = Number(window.localStorage.getItem(ADMIN_EXP_KEY) || 0);
      if (exp && exp <= Date.now()) {
        adminSession.clear(false);
        return null;
      }
      return token;
    } catch {
      return null;
    }
  },
  /** Epoch ms or null. */
  getExpiry(): number | null {
    if (!hasWindow()) return null;
    const n = Number(window.localStorage.getItem(ADMIN_EXP_KEY) || 0);
    return n || null;
  },
  /** Cached `/admin/auth/me` (role + permissions) so the nav renders the right items on first paint. */
  getMeRaw(): string {
    if (!hasWindow()) return "";
    try {
      return window.localStorage.getItem(ADMIN_ME_KEY) ?? "";
    } catch {
      return "";
    }
  },
  setMe(me: AdminMe | null) {
    if (!hasWindow()) return;
    if (me) window.localStorage.setItem(ADMIN_ME_KEY, JSON.stringify(me));
    else window.localStorage.removeItem(ADMIN_ME_KEY);
    window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  },
  set(token: string, expiresAt?: string | number | null, expiresInSeconds?: number) {
    if (!hasWindow()) return;
    let exp = 0;
    if (expiresAt) exp = typeof expiresAt === "number" ? expiresAt : Date.parse(expiresAt);
    if (!exp || Number.isNaN(exp)) exp = expiresInSeconds ? Date.now() + expiresInSeconds * 1000 : 0;
    window.localStorage.setItem(ADMIN_TOKEN_KEY, token);
    if (exp) window.localStorage.setItem(ADMIN_EXP_KEY, String(exp));
    else window.localStorage.removeItem(ADMIN_EXP_KEY);
    window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  },
  clear(notify = true) {
    if (!hasWindow()) return;
    window.localStorage.removeItem(ADMIN_TOKEN_KEY);
    window.localStorage.removeItem(ADMIN_EXP_KEY);
    window.localStorage.removeItem(ADMIN_ME_KEY);
    if (notify) window.dispatchEvent(new Event(ADMIN_AUTH_EVENT));
  },
};

/** Called on any 401 from an authed call. The provider swaps this for a router redirect. */
let onUnauthorized: (() => void) | null = null;
export function setAdminUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

// ── Core request ────────────────────────────────────────────────────────────

export interface AdminRequestOptions {
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  query?: QueryParams;
  signal?: AbortSignal;
  /** Login only: no bearer header and a 401 does not trigger auto-logout. */
  skipAuth?: boolean;
}

export function buildQuery(query?: QueryParams): string {
  if (!query) return "";
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v === undefined || v === null || v === "") continue;
    if (Array.isArray(v)) {
      if (v.length) sp.set(k, v.join(","));
    } else sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

function url(path: string, query?: QueryParams) {
  const p = path.startsWith("/") ? path : `/${path}`;
  return `${BASE_URL ?? ""}/api/v1${p}${buildQuery(query)}`;
}

function linkSignals(external: AbortSignal | undefined, ms: number) {
  const ctrl = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    ctrl.abort();
  }, ms);
  const onAbort = () => ctrl.abort();
  if (external) {
    if (external.aborted) ctrl.abort();
    else external.addEventListener("abort", onAbort, { once: true });
  }
  return {
    signal: ctrl.signal,
    timedOut: () => timedOut,
    done: () => {
      clearTimeout(timer);
      external?.removeEventListener("abort", onAbort);
    },
  };
}

function abortError() {
  return new AdminApiError(0, "Request cancelled", { code: "ABORTED" });
}

async function parseError(res: Response): Promise<AdminApiError> {
  let body: { message?: string; errors?: unknown; code?: string; retryAfterSeconds?: number } | null = null;
  try {
    body = await res.json();
  } catch {
    /* non-JSON error */
  }
  // Validation failures carry the real reasons in `errors`; "Validation failed" alone tells the owner nothing.
  const reasons = Array.isArray(body?.errors) ? body.errors.filter((x): x is string => typeof x === "string").slice(0, 3).join("; ") : "";
  const message = body?.message === "Validation failed" && reasons ? reasons : body?.message || `Request failed (${res.status})`;
  return new AdminApiError(res.status, message, {
    code: body?.code,
    retryAfterSeconds: body?.retryAfterSeconds,
    payload: body,
  });
}

function handleUnauthorized(opts: AdminRequestOptions) {
  if (opts.skipAuth) return;
  adminSession.clear();
  onUnauthorized?.();
}

async function send(path: string, opts: AdminRequestOptions, accept?: string): Promise<Response> {
  const headers: Record<string, string> = {};
  if (accept) headers.Accept = accept;
  if (opts.body !== undefined && !(opts.body instanceof FormData)) headers["Content-Type"] = "application/json";
  if (!opts.skipAuth) {
    const token = adminSession.getToken();
    if (!token) {
      handleUnauthorized(opts);
      throw new AdminApiError(401, "Session expired. Please sign in again.");
    }
    headers.Authorization = `Bearer ${token}`;
  }
  const link = linkSignals(opts.signal, TIMEOUT_MS);
  try {
    const res = await fetch(url(path, opts.query), {
      method: opts.method ?? "GET",
      headers,
      body: opts.body === undefined ? undefined : opts.body instanceof FormData ? opts.body : JSON.stringify(opts.body),
      signal: link.signal,
      cache: "no-store",
    });
    if (res.status === 401) {
      handleUnauthorized(opts);
      throw await parseError(res);
    }
    if (!res.ok) throw await parseError(res);
    return res;
  } catch (e) {
    if (e instanceof AdminApiError) throw e;
    if (opts.signal?.aborted) throw abortError();
    if (link.timedOut()) throw new AdminApiError(0, "The request timed out. Please try again.");
    throw new AdminApiError(0, "Cannot reach the server. Check your connection.");
  } finally {
    link.done();
  }
}

export async function adminRequest<T>(path: string, opts: AdminRequestOptions = {}): Promise<T> {
  const res = await send(path, opts, "application/json");
  if (res.status === 204) return undefined as T;
  let json: { data?: T } | null = null;
  try {
    json = await res.json();
  } catch {
    return undefined as T;
  }
  return (json && "data" in json ? json.data : json) as T;
}

type Opts = Pick<AdminRequestOptions, "signal" | "query">;
export const adminGet = <T>(path: string, query?: QueryParams, o?: Pick<AdminRequestOptions, "signal">) =>
  adminRequest<T>(path, { method: "GET", query, signal: o?.signal });
export const adminPost = <T>(path: string, body?: unknown, o?: Opts) => adminRequest<T>(path, { method: "POST", body: body ?? {}, ...o });
export const adminPatch = <T>(path: string, body?: unknown, o?: Opts) => adminRequest<T>(path, { method: "PATCH", body: body ?? {}, ...o });
export const adminPut = <T>(path: string, body?: unknown, o?: Opts) => adminRequest<T>(path, { method: "PUT", body: body ?? {}, ...o });
export const adminDelete = <T>(path: string, body?: unknown, o?: Opts) => adminRequest<T>(path, { method: "DELETE", body, ...o });

/** CSV export: same list endpoint with `format=csv`, saved through a blob download (bearer header, so no plain <a href>). */
export async function adminDownload(path: string, params: QueryParams = {}, filename = "export.csv"): Promise<void> {
  const res = await send(path, { method: "GET", query: { ...params, format: "csv", page: undefined } }, "text/csv");
  const blob = await res.blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 2000);
}

// ── Auth endpoints ──────────────────────────────────────────────────────────

export type AdminRole = "OWNER" | "ADMIN" | "SUPPORT" | "FINANCE" | "VIEWER";
export interface AdminLoginResult {
  token: string;
  expiresAt: string;
  expiresInSeconds: number;
  role: AdminRole;
  name: string;
}
export interface AdminMe {
  adminId: string | null;
  name: string;
  role: AdminRole;
  isOwner: boolean;
  /** `resource:action` strings, e.g. "users:money". */
  permissions: string[];
  expiresAt: string;
  account: { note: string | null; createdAt: string; lastLoginAt: string | null; lastLoginIp: string | null } | null;
}

export const adminAuthApi = {
  login: (code: string) => adminRequest<AdminLoginResult>("/admin/auth/login", { method: "POST", body: { code }, skipAuth: true }),
  me: (signal?: AbortSignal) => adminRequest<AdminMe>("/admin/auth/me", { signal }),
  logout: () => adminRequest<{ ok: true }>("/admin/auth/logout", { method: "POST", body: {} }),
  logoutAll: () => adminRequest<{ ok: true }>("/admin/auth/logout-all", { method: "POST", body: {} }),
  ping: (signal?: AbortSignal) => adminRequest<{ ok: true }>("/admin/dashboard/ping", { signal }),
};
