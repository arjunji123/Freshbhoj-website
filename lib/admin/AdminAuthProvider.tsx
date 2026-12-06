"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import type { AdminPerm } from "./permissions";
import { ADMIN_AUTH_EVENT, AdminApiError, adminAuthApi, adminSession, setAdminUnauthorizedHandler, type AdminMe } from "./adminApi";

export type AdminAuthStatus = "loading" | "anonymous" | "authenticated";

interface AdminAuthValue {
  status: AdminAuthStatus;
  /** Epoch ms when the current token expires (or null). */
  expiresAt: number | null;
  /** Who is signed in (role + permissions); null until the first /me answer (cached across reloads). */
  me: AdminMe | null;
  /** `can("users:money")`. Always true for "self". While `me` is unknown nothing is allowed. */
  can: (permission?: AdminPerm | "self") => boolean;
  /** Exchange the access code for a token. Throws AdminApiError. */
  login: (code: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AdminAuthValue | null>(null);

const subscribe = (cb: () => void) => {
  window.addEventListener(ADMIN_AUTH_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(ADMIN_AUTH_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const noopSub = () => () => {};

export function loginUrl(pathname: string | null) {
  const next = pathname && pathname.startsWith("/admin") && !pathname.startsWith("/admin/login") && pathname !== "/admin" ? `?next=${encodeURIComponent(pathname + (typeof window !== "undefined" ? window.location.search : ""))}` : "";
  return `/admin/login${next}`;
}

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(noopSub, () => true, () => false);
  // Snapshot is a primitive string so React compares by value.
  const token = useSyncExternalStore(subscribe, () => adminSession.getToken() ?? "", () => "");
  const expiresAt = useSyncExternalStore(subscribe, () => adminSession.getExpiry() ?? 0, () => 0);

  const meRaw = useSyncExternalStore(subscribe, () => adminSession.getMeRaw(), () => "");
  const me = useMemo<AdminMe | null>(() => {
    if (!meRaw) return null;
    try {
      return JSON.parse(meRaw) as AdminMe;
    } catch {
      return null;
    }
  }, [meRaw]);
  const can = useCallback((perm?: AdminPerm | "self") => !perm || perm === "self" || !!me?.permissions.includes(perm), [me]);

  const status: AdminAuthStatus = !hydrated ? "loading" : token ? "authenticated" : "anonymous";

  // Any 401 from the API client: token is already cleared, go to login.
  useEffect(() => {
    setAdminUnauthorizedHandler(() => router.replace(loginUrl(window.location.pathname)));
    return () => setAdminUnauthorizedHandler(null);
  }, [router]);

  // Expire the session client-side when the token's time is up.
  useEffect(() => {
    if (!token || !expiresAt) return;
    const ms = expiresAt - Date.now();
    const t = setTimeout(() => adminSession.clear(), Math.max(0, Math.min(ms, 2 ** 31 - 1)) + 50);
    return () => clearTimeout(t);
  }, [token, expiresAt]);

  // Verify the stored token once per token (a 401 here triggers the handler above).
  useEffect(() => {
    if (!token) return;
    const ctrl = new AbortController();
    adminAuthApi.me(ctrl.signal).then(
      (m) => {
        if (!ctrl.signal.aborted && adminSession.getMeRaw() !== JSON.stringify(m)) adminSession.setMe(m);
      },
      () => {
        /* 401 handled globally; network errors keep the session */
      },
    );
    return () => ctrl.abort();
  }, [token]);

  const login = useCallback(async (code: string) => {
    const res = await adminAuthApi.login(code);
    adminSession.set(res.token, res.expiresAt, res.expiresInSeconds);
    // Fetch role + permissions before the first paint of the panel, so the nav is right immediately.
    try {
      adminSession.setMe(await adminAuthApi.me());
    } catch {
      /* the effect above retries */
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await adminAuthApi.logout();
    } catch (e) {
      if (!(e instanceof AdminApiError)) throw e;
    }
    adminSession.clear();
    router.replace("/admin/login");
  }, [router]);

  const value = useMemo(() => ({ status, expiresAt: expiresAt || null, me, can, login, logout }), [status, expiresAt, me, can, login, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAdminAuth(): AdminAuthValue {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAdminAuth must be used inside <AdminAuthProvider>");
  return v;
}

/** Guard: anonymous -> /admin/login?next=…, loading -> neutral splash (no content flash). */
export function RequireAdmin({ children, fallback }: { children: ReactNode; fallback?: ReactNode }) {
  const { status } = useAdminAuth();
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    if (status === "anonymous") router.replace(loginUrl(pathname));
  }, [status, router, pathname]);
  if (status !== "authenticated") {
    return (
      fallback ?? (
        <div className="grid min-h-dvh place-items-center bg-[#F6F8F7]" role="status" aria-label="Loading">
          <span className="adm-spin h-6 w-6 rounded-full border-2 border-[#12865F]/20 border-t-[#12865F]" />
        </div>
      )
    );
  }
  return <>{children}</>;
}
