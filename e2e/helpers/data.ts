// Higher-level API fixtures: addresses, carts and orders created through the backend (fast, no UI).
import { newApi, type CustomerSession } from "./api";
import { discover } from "./pages";

export async function addAddress(c: CustomerSession, over: Record<string, unknown> = {}) {
  const api = await newApi(c.tokens.accessToken);
  const r = await api.post("customer/addresses", { data: { label: "HOME", line1: "12 Test Street", city: "Jaipur", state: "Rajasthan", pincode: "302017", latitude: 26.9124, longitude: 75.7873, isDefault: true, ...over } });
  const j = await r.json();
  await api.dispose();
  if (!r.ok()) throw new Error(`addAddress ${r.status()} ${JSON.stringify(j).slice(0, 200)}`);
  return j.data as { id: string };
}

export async function addToCart(c: CustomerSession, mealId?: string, quantity = 1) {
  const api = await newApi(c.tokens.accessToken);
  const id = mealId ?? (await discover()).mealId;
  const r = await api.post("customer/cart/items", { data: { mealId: id, quantity } });
  const j = await r.json();
  await api.dispose();
  if (!r.ok()) throw new Error(`addToCart ${r.status()} ${JSON.stringify(j).slice(0, 200)}`);
  return j.data;
}

/** Address + cart + COD order on the demo kitchen "Maa Annapurna Rasoi". Returns the order. */
export async function placeOrder(c: CustomerSession, opts: { quantity?: number; mealId?: string; track?: boolean } = {}) {
  const addr = await addAddress(c);
  await addToCart(c, opts.mealId, opts.quantity ?? 1);
  const api = await newApi(c.tokens.accessToken);
  const r = await api.post("customer/orders", { data: { addressId: addr.id, paymentMethod: "COD" } });
  const j = await r.json();
  await api.dispose();
  if (!r.ok()) throw new Error(`placeOrder ${r.status()} ${JSON.stringify(j).slice(0, 300)}`);
  if (opts.track !== false) createdOrders.push(j.data.id);
  return j.data as { id: string; orderNumber: string; status: string; totalAmount: number; kitchen: { id: string; name: string } };
}

/** Orders placed by this worker's current test; swept (admin-cancelled if still open) after each test. */
export const createdOrders: string[] = [];
let adminToken: { token: string; at: number } | undefined;
export async function sweepOrders(extra: string[] = []) {
  if (!createdOrders.length && !extra.length) return;
  const ids = [...createdOrders.splice(0), ...extra];
  try {
    if (!adminToken || Date.now() - adminToken.at > 10 * 60_000) {
      const { adminLogin } = await import("./api");
      adminToken = { token: (await adminLogin()).token, at: Date.now() };
    }
    const api = await newApi(adminToken.token);
    for (const id of ids) await api.post(`admin/orders/${id}/cancel`, { data: { reason: "e2e cleanup", refund: true } }).catch(() => undefined);
    await api.dispose();
  } catch { /* best effort */ }
}

export async function cancelOrderApi(c: CustomerSession, orderId: string) {
  const api = await newApi(c.tokens.accessToken);
  await api.post(`customer/orders/${orderId}/cancel`, { data: { reason: "e2e cleanup" } });
  await api.dispose();
}

/** Advance an order as the owning kitchen (API). Returns final status. */
export async function kitchenSetStatus(kitchenToken: string, orderId: string, ...statuses: string[]) {
  const api = await newApi(kitchenToken);
  for (const status of statuses) {
    const r = await api.post(`partner/orders/${orderId}/status`, { data: { status } });
    if (!r.ok()) throw new Error(`kitchenSetStatus ${status} -> ${r.status()} ${(await r.text()).slice(0, 200)}`);
  }
  await api.dispose();
}

/** Admin-only transitions (the kitchen cannot mark DELIVERED). */
export async function adminSetStatus(orderId: string, status: string) {
  const { adminLogin } = await import("./api");
  const a = await adminLogin();
  const api = await newApi(a.token);
  const r = await api.post(`admin/orders/${orderId}/status`, { data: { status, note: "e2e" } });
  if (!r.ok()) throw new Error(`adminSetStatus ${status} -> ${r.status()} ${(await r.text()).slice(0, 200)}`);
  await api.dispose();
}

export async function kitchenApiCall(token: string, method: "post" | "get" | "patch", url: string, data?: unknown) {
  const api = await newApi(token);
  const r = await api[method](url, data === undefined ? {} : { data });
  const body = await r.json().catch(() => ({}));
  await api.dispose();
  if (!r.ok()) throw new Error(`${method.toUpperCase()} ${url} -> ${r.status()} ${JSON.stringify(body).slice(0, 300)}`);
  return body.data;
}

/**
 * Registers a brand new kitchen through the onboarding API (all steps) and approves it with the dev-only
 * simulate endpoint. Returns tokens + phone so a test can sign in as that kitchen.
 * `until` stops early so UI tests can finish the remaining onboarding steps themselves.
 */
export async function createKitchen(opts: { until?: "none" | "owner" | "details" | "location" | "documents" | "bank" | "submitted" | "approved"; allDay?: boolean; lat?: number; lng?: number; dishPrice?: number } = {}) {
  const { kitchenLogin, uniquePhone } = await import("./api");
  const until = opts.until ?? "approved";
  const phone = uniquePhone();
  const s = await kitchenLogin(phone);
  const t = s.tokens.accessToken;
  const tag = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
  const order = ["none", "owner", "details", "location", "documents", "bank", "submitted", "approved"];
  const reached = (step: string) => order.indexOf(until) >= order.indexOf(step);
  if (reached("owner")) await kitchenApiCall(t, "post", "partner/onboarding/owner-details", { ownerName: "E2E Owner", email: `e2e.k.${tag}@example.com` });
  if (reached("details")) await kitchenApiCall(t, "post", "partner/onboarding/kitchen-details", { name: `E2E Kitchen ${tag}`, username: `e2e.${tag}`.slice(0, 28), kitchenType: "HOME_KITCHEN", tagline: "e2e kitchen", prepTimeMins: 25, opensAt: opts.allDay ? "00:00" : "09:00", closesAt: opts.allDay ? "23:59" : "21:00", contactPhone: phone });
  if (reached("location")) await kitchenApiCall(t, "post", "partner/onboarding/location", { addressLine: "1 E2E Road", locality: "Malviya Nagar", city: "Jaipur", state: "Rajasthan", pincode: "302017", latitude: opts.lat ?? 26.8545, longitude: opts.lng ?? 75.8099, serviceRadiusKm: opts.lat ? 15 : 5 });
  if (reached("documents")) {
    const url = "https://example.com/doc.jpg";
    await kitchenApiCall(t, "post", "partner/onboarding/documents", { type: "FSSAI", number: "12345678901234", fileUrl: url });
    await kitchenApiCall(t, "post", "partner/onboarding/documents", { type: "KITCHEN_PHOTO_FRONT", fileUrl: url });
    await kitchenApiCall(t, "post", "partner/onboarding/documents", { type: "KITCHEN_PHOTO_MAIN", fileUrl: url });
  }
  if (reached("bank")) await kitchenApiCall(t, "post", "partner/onboarding/bank-details", { accountHolderName: "E2E Owner", accountNumber: "123456789012", ifsc: "HDFC0001234", bankName: "HDFC" });
  if (reached("submitted")) await kitchenApiCall(t, "post", "partner/menu", { name: "E2E Seed Dish", description: "seed", images: ["https://example.com/dish.jpg"], price: opts.dishPrice ?? 120, foodType: "VEG", categorySlug: "lunch", calories: 400, proteinG: 15, slots: ["BREAKFAST", "LUNCH", "DINNER", "SNACKS"] });
  if (reached("submitted")) await kitchenApiCall(t, "post", "partner/onboarding/submit");
  if (reached("approved")) await kitchenApiCall(t, "post", "partner/onboarding/simulate/approve");
  return { phone, tokens: s.tokens, tag, accountId: s.account.id };
}


/**
 * A throwaway kitchen that is always open (00:00-23:59), approved, with one orderable dish, located next to the default test
 * address. Fixtures that place orders use this instead of the seeded demo kitchens (which close at night and stay read-only).
 * One per worker process; swept by global teardown (name starts with "E2E Kitchen").
 */
let live: Promise<{ kitchenId: string; kitchenSlug: string; mealId: string; token: string; phone: string; reelId: string | null }> | undefined;
export function createLiveKitchen() {
  live ??= (async () => {
    const k = await createKitchen({ allDay: true, lat: 26.9124, lng: 75.7873, dishPrice: 249 });
    const t = k.tokens.accessToken;
    // new dishes start switched off: publish the seed dish
    const own = (await kitchenApiCall(t, "get", "partner/menu")) as { id: string }[] | { items?: { id: string }[] };
    const ownItems = (Array.isArray(own) ? own : own?.items) ?? [];
    if (!ownItems[0]) throw new Error(`live kitchen has no dish: ${JSON.stringify(own).slice(0, 200)}`);
    await kitchenApiCall(t, "patch", `partner/menu/${ownItems[0].id}/availability`, { isAvailable: true });
    const api = await newApi();
    const list = (await (await api.get("kitchens?limit=100&q=" + encodeURIComponent(k.tag))).json()).data.items as { id: string; slug: string }[];
    const kitchen = list[0];
    if (!kitchen) throw new Error(`live kitchen ${k.tag} not listed publicly`);
    const menu = (await (await api.get(`kitchens/${kitchen.id}/menu?limit=5`)).json()).data.items as { id: string }[];
    await api.dispose();
    if (!menu[0]) throw new Error("live kitchen dish not public");
    // a shoppable reel on the live dish (for the feed -> dish -> add-to-cart attribution test)
    await kitchenApiCall(t, "post", "partner/reels", { videoUrl: "https://example.com/e2e-reel.mp4", caption: "E2E reel", mealId: menu[0].id });
    const rapi = await newApi();
    const reels = (await (await rapi.get("reels?limit=50")).json()).data.items as { id: string; meal?: { id: string } | null }[];
    await rapi.dispose();
    const reelId = reels.find((r) => r.meal?.id === menu[0].id)?.id ?? null;
    return { kitchenId: kitchen.id, kitchenSlug: kitchen.slug, mealId: menu[0].id, token: t, phone: k.phone, reelId };
  })();
  return live;
}
