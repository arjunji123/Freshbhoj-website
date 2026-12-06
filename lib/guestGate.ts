// Guest browsing: public pages can be viewed signed out, but account actions (favourite, follow, like, save)
// need a session; add-to-cart instead builds a local guest cart (lib/guestCart.ts). The API wrappers call `requireSignIn(intent)` first; for a guest that opens the
// "Sign in to continue" prompt, remembers what they were doing (sessionStorage) and throws `LoginRequiredError`
// so the caller's existing catch/revert path runs. After sign-in `ResumeGate` (CustomerShell) replays the intent.
import { customerSession } from "./customerApi";
import type { AddCartItemInput } from "./browseApi";

export type PendingIntent =
  | { kind: "favorite-meal"; mealId: string }
  | { kind: "follow-kitchen"; kitchenId: string }
  | { kind: "like-reel"; reelId: string }
  | { kind: "save-reel"; reelId: string }
  | { kind: "like-story"; storyId: string }
  | { kind: "add-to-cart"; input: AddCartItemInput }
  | { kind: "generic"; reason?: string };

export const SIGNIN_REQUIRED_EVENT = "fb-signin-required";
const PENDING_KEY = "fb_pending_action";
/** A remembered action older than this is dropped (nobody expects a stale like to fire half an hour later). */
const PENDING_TTL_MS = 30 * 60_000;

export class LoginRequiredError extends Error {
  constructor() {
    super("Sign in to continue");
    this.name = "LoginRequiredError";
  }
}

export interface SignInRequiredDetail {
  intent: PendingIntent;
  /** Page to come back to (path + query). */
  next: string;
}

export const REASONS: Record<PendingIntent["kind"], string> = {
  "favorite-meal": "Sign in to save dishes to your favourites.",
  "follow-kitchen": "Sign in to follow kitchens and see their new dishes.",
  "like-reel": "Sign in to like reels.",
  "save-reel": "Sign in to save reels for later.",
  "like-story": "Sign in to like stories.",
  "add-to-cart": "Sign in to add this dish to your cart and order.",
  generic: "Sign in to continue.",
};

export const hasSession = () => customerSession.getTokens() !== null;

function currentPath(): string {
  return `${window.location.pathname}${window.location.search}`;
}

/** Opens the sign-in prompt (guests only) and remembers the intent. Returns true when the user is signed in. */
export function requireSignIn(intent: PendingIntent = { kind: "generic" }): boolean {
  if (typeof window === "undefined" || hasSession()) return true;
  const next = currentPath();
  try {
    window.sessionStorage.setItem(PENDING_KEY, JSON.stringify({ intent, path: window.location.pathname, at: Date.now() }));
  } catch {
    /* private mode: the prompt still works, the action just is not replayed */
  }
  window.dispatchEvent(new CustomEvent<SignInRequiredDetail>(SIGNIN_REQUIRED_EVENT, { detail: { intent, next } }));
  return false;
}

/** Runs `run` for a signed-in user; for a guest opens the prompt and rejects with `LoginRequiredError` (callers already revert optimistic UI on rejection). */
export function whenSignedIn<T>(intent: PendingIntent, run: () => Promise<T>): Promise<T> {
  return requireSignIn(intent) ? run() : Promise.reject(new LoginRequiredError());
}

/** Reads and clears the remembered action if it is fresh and belongs to the page the user landed on. */
export function takePendingIntent(pathname: string): PendingIntent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PENDING_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw) as { intent?: PendingIntent; path?: string; at?: number };
    if (!p.intent || p.intent.kind === "generic" || p.path !== pathname || Date.now() - (p.at ?? 0) > PENDING_TTL_MS) {
      if (p.path === pathname || Date.now() - (p.at ?? 0) > PENDING_TTL_MS) window.sessionStorage.removeItem(PENDING_KEY);
      return null;
    }
    window.sessionStorage.removeItem(PENDING_KEY);
    return p.intent;
  } catch {
    return null;
  }
}

export function hasPendingIntent(): boolean {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(PENDING_KEY) !== null;
  } catch {
    return false;
  }
}

/**
 * Pages a signed-out visitor may browse (SEO-friendly). Everything else under the customer area
 * (checkout, orders, wallet, profile, favourites, following, notifications, subscriptions, referral)
 * still sends guests to `/signin?next=`.
 */
const GUEST_PREFIXES = ["/cart", "/explore", "/feed", "/my-fit", "/meal/", "/k/", "/category/"];
export function isGuestBrowsable(pathname: string | null): boolean {
  if (!pathname) return false;
  return GUEST_PREFIXES.some((p) => (p.endsWith("/") ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`)));
}
