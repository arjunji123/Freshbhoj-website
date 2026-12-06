"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CustomerApiError,
  customerAuthApi,
  customerSession,
  setOnCustomerSessionExpired,
  type CustomerUser,
  type CustomerVerifyResult,
} from "./customerApi";
import { isGuestBrowsable } from "./guestGate";

/**
 * - `loading`        first client render / restoring a stored session (SSR always renders this)
 * - `anonymous`      no valid session
 * - `pending`        signed in, but the profile is not completed yet (`PENDING_PROFILE`): send to /signup/details
 * - `authenticated`  signed in with a completed profile
 */
export type CustomerAuthStatus = "loading" | "anonymous" | "pending" | "authenticated";

export interface CustomerAuthState {
  user: CustomerUser | null;
  status: CustomerAuthStatus;
  /** True for `authenticated` and `pending` (there is a live session either way). */
  isSignedIn: boolean;
  /** Set when restoring the session failed for a non-auth reason (offline, 5xx). The session is kept. */
  loadError: string | null;
  /** Store the result of `customerAuthApi.verifyOtp` (tokens + user). Resolves with where the user should go next. */
  login: (result: CustomerVerifyResult) => CustomerAuthStatus;
  /** Re-fetch `/auth/me`. Use after profile / location edits. */
  refreshUser: () => Promise<CustomerUser | null>;
  /** Patch the cached user locally (e.g. with the response of a profile update). */
  setUser: (user: CustomerUser) => void;
  logout: () => Promise<void>;
}

const CustomerAuthContext = createContext<CustomerAuthState | null>(null);

function statusFor(user: CustomerUser | null): CustomerAuthStatus {
  if (!user) return "anonymous";
  return user.status === "PENDING_PROFILE" ? "pending" : "authenticated";
}

/**
 * Mounted once in the root layout, so every page (marketing header, /signin,
 * /signup and the whole customer area) shares one session. It only calls the
 * server when a token is already stored.
 */
export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUserState] = useState<CustomerUser | null>(null);
  const [status, setStatus] = useState<CustomerAuthStatus>("loading");
  const [loadError, setLoadError] = useState<string | null>(null);
  // login() seeds the user directly; the restore effect must not overwrite it with a stale fetch.
  const seeded = useRef(false);

  const apply = useCallback((next: CustomerUser | null) => {
    setUserState(next);
    setStatus(statusFor(next));
    customerSession.setUserSnapshot(next);
  }, []);

  const refreshUser = useCallback(async () => {
    if (!customerSession.getTokens()) {
      apply(null);
      return null;
    }
    try {
      const me = await customerAuthApi.me();
      setLoadError(null);
      apply(me);
      return me;
    } catch (err) {
      const sessionLost = (err instanceof CustomerApiError && err.status === 401) || !customerSession.getTokens();
      if (sessionLost) {
        customerSession.clear();
        apply(null);
      } else {
        setLoadError(err instanceof CustomerApiError ? err.message : "Could not load your account, please try again");
        setStatus((s) => (s === "loading" ? "anonymous" : s));
      }
      return null;
    }
  }, [apply]);

  useEffect(() => {
    setOnCustomerSessionExpired(() => {
      apply(null);
      // Public browsing pages just continue as a guest; everything else needs a fresh sign-in.
      if (!isGuestBrowsable(window.location.pathname)) router.replace("/signin");
    });
    // Deferred a tick: restoring a stored session is an async sync with an external system (localStorage + API).
    if (!seeded.current) queueMicrotask(() => void refreshUser());
    return () => setOnCustomerSessionExpired(null);
  }, [apply, refreshUser, router]);

  // Sign-out / sign-in in another tab.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== customerSession.KEYS.tokens) return;
      if (!e.newValue) apply(null);
      else void refreshUser();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [apply, refreshUser]);

  const login = useCallback(
    (result: CustomerVerifyResult) => {
      seeded.current = true;
      customerSession.setTokens(result.tokens);
      setLoadError(null);
      // A brand-new account is always routed through the profile steps, like the app.
      const user: CustomerUser = result.isNewUser ? { ...result.user, status: "PENDING_PROFILE" } : result.user;
      apply(user);
      return statusFor(user);
    },
    [apply],
  );

  const logout = useCallback(async () => {
    const tokens = customerSession.getTokens();
    // Clear locally first so the UI flips immediately; revoke server-side best-effort.
    customerSession.clear();
    apply(null);
    if (tokens) {
      try {
        // Needs the access token, so send it explicitly after the local clear.
        await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/v1/auth/logout`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${tokens.accessToken}` },
          body: JSON.stringify({ refreshToken: tokens.refreshToken }),
        });
      } catch {
        // Offline: the local session is gone, which is what matters here.
      }
    }
    router.replace("/");
  }, [apply, router]);

  const value = useMemo<CustomerAuthState>(
    () => ({
      user,
      status,
      isSignedIn: status === "authenticated" || status === "pending",
      loadError,
      login,
      refreshUser,
      setUser: apply,
      logout,
    }),
    [user, status, loadError, login, refreshUser, apply, logout],
  );

  return <CustomerAuthContext.Provider value={value}>{children}</CustomerAuthContext.Provider>;
}

export function useCustomerAuth(): CustomerAuthState {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error("useCustomerAuth must be used within CustomerAuthProvider");
  return ctx;
}
