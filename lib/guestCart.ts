// Signed-out cart. Mirrors the app's guestCartStore: lines live in localStorage (mealId + add-on ids only, never
// prices), every price comes from the public `POST /cart/quote` so the guest sees exactly what the server would
// charge. After sign-in `mergeGuestCartIntoAccount` pushes the lines into the server cart.
import { customerFetch, CustomerApiError } from "./customerApi";
import type { Cart, CartLine } from "./commerceTypes";

const KEY = "fb_guest_cart_v1";
export const GUEST_CART_EVENT = "fb-guest-cart-changed";
const MAX_QTY = 20;
const MAX_LINES = 30;

export interface GuestLine {
  key: string;
  mealId: string;
  quantity: number;
  customizationIds: string[];
  specialInstructions?: string;
}

export interface GuestAddInput {
  mealId: string;
  quantity?: number;
  customizationIds?: string[];
  specialInstructions?: string;
  replaceCart?: boolean;
}

export const lineKey = (mealId: string, customizationIds: string[] = []) => `${mealId}|${[...customizationIds].sort().join(",")}`;

export function readGuestLines(): GuestLine[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((l): l is GuestLine => !!l && typeof l.mealId === "string" && Number.isInteger(l.quantity) && l.quantity > 0 && Array.isArray(l.customizationIds))
      .map((l) => ({ ...l, key: lineKey(l.mealId, l.customizationIds), quantity: Math.min(l.quantity, MAX_QTY) }))
      .slice(0, MAX_LINES);
  } catch {
    return [];
  }
}

function writeGuestLines(lines: GuestLine[]) {
  try {
    if (lines.length) window.localStorage.setItem(KEY, JSON.stringify(lines));
    else window.localStorage.removeItem(KEY);
  } catch {
    /* storage full / private mode: the cart simply will not persist */
  }
  window.dispatchEvent(new Event(GUEST_CART_EVENT));
}

export const guestItemCount = () => readGuestLines().reduce((s, l) => s + l.quantity, 0);
export const hasGuestCart = () => readGuestLines().length > 0;
export const clearGuestCart = () => writeGuestLines([]);

interface QuoteLine {
  mealId: string;
  name: string;
  image: string | null;
  foodType: CartLine["meal"]["foodType"];
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  isAvailable: boolean;
  customizations: Array<{ id: string; name: string; priceDelta: number }>;
}
interface Quote {
  kitchen: NonNullable<Cart["kitchen"]>;
  items: QuoteLine[];
  itemCount: number;
  pricing: Cart["pricing"];
  checkout: Cart["checkout"];
}

function quoteLines(lines: GuestLine[], kitchenId?: string): Promise<Quote> {
  return customerFetch<Quote>("/cart/quote", {
    method: "POST",
    skipAuth: true,
    body: { kitchenId, items: lines.map((l) => ({ mealId: l.mealId, quantity: l.quantity, customizationIds: l.customizationIds })) },
  });
}

/**
 * Adds a dish locally. The quote call validates the dish/add-ons and rejects with `CART_KITCHEN_CONFLICT`
 * (same code as the signed-in cart) when it belongs to a different kitchen than the lines already saved;
 * the caller then asks "Replace cart?" and calls again with `replaceCart: true`.
 */
export async function addGuestItem(input: GuestAddInput): Promise<void> {
  const base = input.replaceCart ? [] : readGuestLines();
  const ids = input.customizationIds ?? [];
  const key = lineKey(input.mealId, ids);
  const qty = Math.max(1, Math.min(input.quantity ?? 1, MAX_QTY));
  const next = base.map((l) => ({ ...l }));
  const existing = next.find((l) => l.key === key);
  if (existing) existing.quantity = Math.min(existing.quantity + qty, MAX_QTY);
  else {
    if (next.length >= MAX_LINES) throw new CustomerApiError(400, "Your cart is full. Remove something first.");
    next.push({ key, mealId: input.mealId, quantity: qty, customizationIds: ids, specialInstructions: input.specialInstructions });
  }
  await quoteLines(next); // throws on conflict / unavailable dish
  writeGuestLines(next);
}

export function setGuestQuantity(key: string, quantity: number) {
  const lines = readGuestLines();
  writeGuestLines(quantity <= 0 ? lines.filter((l) => l.key !== key) : lines.map((l) => (l.key === key ? { ...l, quantity: Math.min(quantity, MAX_QTY) } : l)));
}

/** Prices the saved lines and returns them in the same shape as the signed-in cart, so /cart renders either. */
export async function buildGuestCart(): Promise<Cart> {
  const lines = readGuestLines();
  const empty: Cart = {
    id: "guest",
    isEmpty: true,
    itemCount: 0,
    kitchen: null,
    items: [],
    coupon: { code: null, title: null, discount: 0, invalidReason: null },
    coins: { balance: 0, applied: 0, discount: 0, maxRedeemable: 0, minOrderValue: 0, maxPerOrder: 0, invalidReason: null },
    pricing: { itemsTotal: 0, deliveryFee: 0, taxes: 0, couponDiscount: 0, coinDiscount: 0, discount: 0, totalAmount: 0, freeDeliveryApplied: false, amountToFreeDelivery: 0, minOrderValue: 0, freeDeliveryAbove: 0, isQuoted: true },
    checkout: { canCheckout: false, blockers: [] },
    updatedAt: new Date().toISOString(),
  };
  if (!lines.length) return empty;
  let q: Quote;
  try {
    q = await quoteLines(lines);
  } catch (e) {
    // A dish was removed from the menu: drop the stale lines one by one instead of locking the cart.
    if (e instanceof CustomerApiError && e.status === 404) {
      const ok: GuestLine[] = [];
      for (const l of lines) {
        try {
          await quoteLines([l]);
          ok.push(l);
        } catch {
          /* gone */
        }
      }
      writeGuestLines(ok);
      return buildGuestCart();
    }
    throw e;
  }
  const items: CartLine[] = q.items.map((it, i) => {
    const src = lines[i];
    const extras = it.customizations.reduce((s, c) => s + c.priceDelta, 0);
    return {
      id: src.key,
      quantity: it.quantity,
      specialInstructions: src.specialInstructions ?? null,
      unitPrice: it.unitPrice,
      lineTotal: it.lineTotal,
      customizations: it.customizations,
      meal: { id: it.mealId, name: it.name, image: it.image, basePrice: it.unitPrice - extras, mrp: null, foodType: it.foodType, calories: null, proteinG: null, isAvailable: it.isAvailable },
    };
  });
  return { ...empty, isEmpty: false, itemCount: q.itemCount, kitchen: q.kitchen, items, pricing: { ...q.pricing, isQuoted: true }, checkout: q.checkout };
}

let merging: Promise<number> | null = null;

/**
 * Pushes the guest lines into the signed-in account's server cart, then clears the local cart.
 * Same semantics as the app: add each line; if the account cart holds another kitchen (`CART_KITCHEN_CONFLICT`)
 * the cart the visitor just built wins (the first line replaces it and the rest join it);
 * a line that fails for any other reason (dish gone) is skipped. Returns how many lines were merged.
 */
export function mergeGuestCartIntoAccount(): Promise<number> {
  if (merging) return merging;
  merging = (async () => {
    const lines = readGuestLines();
    if (!lines.length) return 0;
    let merged = 0;
    for (const l of lines) {
      const body = { mealId: l.mealId, quantity: l.quantity, customizationIds: l.customizationIds, specialInstructions: l.specialInstructions };
      try {
        await customerFetch("/customer/cart/items", { method: "POST", body });
        merged += 1;
      } catch (e) {
        if (e instanceof CustomerApiError && e.code === "CART_KITCHEN_CONFLICT") {
          try {
            await customerFetch("/customer/cart/items", { method: "POST", body: { ...body, replaceCart: true } });
            merged += 1;
          } catch {
            /* skip */
          }
        }
      }
    }
    clearGuestCart();
    return merged;
  })().finally(() => {
    merging = null;
  });
  return merging;
}
