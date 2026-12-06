"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { cartApi } from "./commerceApi";
import { CustomerApiError } from "./customerApi";
import { useCustomerAuth } from "./CustomerAuthProvider";
import type { Cart } from "./commerceTypes";
import { GUEST_CART_EVENT, buildGuestCart, clearGuestCart, guestItemCount, hasGuestCart, mergeGuestCartIntoAccount, setGuestQuantity } from "./guestCart";
import { hasSession, requireSignIn } from "./guestGate";

/**
 * Shared cart store (module-level, one per tab). The top-bar badge, /cart and /checkout all read
 * from it, so any mutation (here or from the browse pages) updates every consumer.
 *
 * Other code that changes the cart (e.g. `addToCart` in lib/browseApi.ts) should either call
 * `refreshCart()` / `setCart(cart)` after the request. Any non-GET `customerFetch` to `/customer/cart*` already
 * dispatches `CART_CHANGED_EVENT`, so `addToCart` in browseApi updates the badge with no extra code.
 */
export const CART_CHANGED_EVENT = "fb-cart-changed";

interface CartState {
  cart: Cart | null;
  count: number;
  /** True once the first server answer (count or full cart) has arrived. */
  loaded: boolean;
  /** True while a full-cart fetch is in flight and we have nothing to show yet. */
  loading: boolean;
  error: string | null;
}

const INITIAL: CartState = { cart: null, count: 0, loaded: false, loading: false, error: null };
let state: CartState = INITIAL;
const listeners = new Set<() => void>();
let inflightFull: Promise<Cart | null> | null = null;
let inflightCount: Promise<void> | null = null;

function set(next: Partial<CartState>) {
  state = { ...state, ...next };
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function messageOf(err: unknown): string {
  return err instanceof CustomerApiError ? err.message : "Could not load your cart. Please try again.";
}

/** Replace the cached cart with a server response (every cart mutation returns the new cart). */
export function setCart(cart: Cart) {
  set({ cart, count: cart.itemCount, loaded: true, loading: false, error: null });
}

/** Forget everything (sign-out). */
export function resetCart() {
  state = INITIAL;
  listeners.forEach((l) => l());
}

/** Re-fetch the full cart and update every consumer. */
export function refreshCart(): Promise<Cart | null> {
  if (inflightFull) return inflightFull;
  if (!state.cart) set({ loading: true });
  inflightFull = (hasSession() ? cartApi.get() : buildGuestCart())
    .then((cart) => {
      setCart(cart);
      return cart;
    })
    .catch((err) => {
      set({ loading: false, loaded: true, error: messageOf(err) });
      return null;
    })
    .finally(() => {
      inflightFull = null;
    });
  return inflightFull;
}

/** Cheap badge refresh. */
export function refreshCartCount(): Promise<void> {
  if (!hasSession()) {
    set({ count: guestItemCount(), loaded: true });
    return Promise.resolve();
  }
  if (inflightCount) return inflightCount;
  inflightCount = cartApi
    .count()
    .then((r) => set({ count: r.itemCount, loaded: true }))
    .catch(() => {
      /* badge is best-effort */
    })
    .finally(() => {
      inflightCount = null;
    });
  return inflightCount;
}

/** Run a cart mutation; on success the store is updated with the returned cart. Throws on failure. */
let selfMutations = 0;
async function mutateCart(run: () => Promise<Cart>): Promise<Cart> {
  selfMutations += 1; // our own writes already update the store, so ignore the change event they fire
  try {
    const cart = await run();
    setCart(cart);
    return cart;
  } finally {
    selfMutations -= 1;
  }
}

/** Signed-out edits go to the local guest cart; the result is re-priced through the public quote. */
function mutateGuest(run: () => void): Promise<Cart> {
  return mutateCart(async () => {
    run();
    return buildGuestCart();
  });
}
const needSignIn = () => {
  requireSignIn({ kind: "generic", reason: "Sign in to use coupons and coins." });
  return Promise.reject(new CustomerApiError(401, "Sign in to use coupons and coins."));
};

export const cartActions = {
  setQuantity: (itemId: string, quantity: number) =>
    hasSession() ? mutateCart(() => (quantity <= 0 ? cartApi.removeItem(itemId) : cartApi.updateItem(itemId, quantity))) : mutateGuest(() => setGuestQuantity(itemId, quantity)),
  removeItem: (itemId: string) => (hasSession() ? mutateCart(() => cartApi.removeItem(itemId)) : mutateGuest(() => setGuestQuantity(itemId, 0))),
  clear: () => (hasSession() ? mutateCart(() => cartApi.clear()) : mutateGuest(() => clearGuestCart())),
  applyCoupon: (code: string) => (hasSession() ? mutateCart(() => cartApi.applyCoupon(code)) : needSignIn()),
  removeCoupon: () => mutateCart(() => cartApi.removeCoupon()),
  applyCoins: () => (hasSession() ? mutateCart(() => cartApi.applyCoins()) : needSignIn()),
  removeCoins: () => mutateCart(() => cartApi.removeCoins()),
};

const getSnapshot = () => state;
const getServerSnapshot = () => INITIAL;

/** Keeps the store in sync with the session and with cart changes made elsewhere. Mount once (the shell does via useCartCount). */
function useCartSync() {
  const { status } = useCustomerAuth();
  useEffect(() => {
    if (status === "authenticated") {
      // Anything added while signed out joins the account cart first (conflicts: the new cart wins, like the app).
      if (hasGuestCart()) void mergeGuestCartIntoAccount().then(() => void refreshCart());
      else void refreshCartCount();
    } else if (status === "anonymous") {
      resetCart();
      void refreshCartCount();
    }
  }, [status]);

  useEffect(() => {
    const onChange = () => {
      if (selfMutations > 0) return;
      void (state.cart ? refreshCart() : refreshCartCount());
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") onChange();
    };
    window.addEventListener(CART_CHANGED_EVENT, onChange);
    window.addEventListener(GUEST_CART_EVENT, onChange);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener(CART_CHANGED_EVENT, onChange);
      window.removeEventListener(GUEST_CART_EVENT, onChange);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
}

/** Number of items in the cart (0 = no badge). Used by the top bar. */
export function useCartCount(): number {
  useCartSync();
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot).count;
}

/** Full cart for /cart and /checkout. Fetches on mount. */
export function useCart() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  const { status } = useCustomerAuth();
  useEffect(() => {
    if (status === "authenticated" && !hasGuestCart()) void refreshCart();
    else if (status === "anonymous") void refreshCart();
  }, [status]);
  const refresh = useCallback(() => refreshCart(), []);
  return {
    cart: snap.cart,
    count: snap.count,
    isLoading: status === "loading" || (snap.cart === null && snap.error === null),
    error: snap.error,
    refresh,
    ...cartActions,
  };
}
