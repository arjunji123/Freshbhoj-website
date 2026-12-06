import { test as base, expect, type Page, type BrowserContext } from "@playwright/test";
import { addToCart, placeOrder, sweepOrders } from "./helpers/data";
import { adminLogin, customerLogin, getJson, kitchenLoginCached, type CustomerSession, type KitchenSession } from "./helpers/api";

/** Console / network noise that is known and harmless in the local demo environment. */
export const KNOWN_NOISE: RegExp[] = [
  /Failed to load resource.*(404|403)/i, // seed demo images that do not exist
  /\/_next\/image\?url=.*(404|400)/i,
  /favicon/i,
  /Download the React DevTools/i,
  /\[HMR\]|\[Fast Refresh\]/i,
  /ERR_BLOCKED_BY_CLIENT|ERR_NAME_NOT_RESOLVED|ERR_INTERNET_DISCONNECTED/i, // offline third-party/CDN assets
  /assets\.calendly\.com|calendly/i, // Calendly widget CSS is CORS-blocked from localhost origins
  /tile\.openstreetmap|basemaps|googleapis|gstatic|unsplash|picsum|cloudinary|res\.cloudinary/i, // 3rd party assets
];

export interface Diagnostics {
  consoleErrors: string[];
  pageErrors: string[];
  badApi: string[];
  /** Ignore matching console/page/api messages for the rest of this test. */
  allow: (...re: RegExp[]) => void;
  /** Expect exactly this API failure (e.g. a deliberate 401/400) so it does not fail the test. */
  expectApiFailure: (...re: RegExp[]) => void;
  assertClean: () => void;
}

export function attachDiagnostics(page: Page): Diagnostics {
  const allowed: RegExp[] = [...KNOWN_NOISE];
  const d: Diagnostics = {
    consoleErrors: [], pageErrors: [], badApi: [],
    allow: (...re) => { allowed.push(...re); },
    expectApiFailure: (...re) => { allowed.push(...re); },
    assertClean() {
      const ok = (s: string) => !allowed.some((r) => r.test(s));
      const problems = [
        ...d.pageErrors.filter(ok).map((s) => `pageerror: ${s}`),
        ...d.consoleErrors.filter(ok).map((s) => `console.error: ${s}`),
        ...d.badApi.filter(ok).map((s) => `api: ${s}`),
      ];
      expect(problems, `unexpected runtime problems:\n${problems.join("\n")}`).toEqual([]);
    },
  };
  page.on("console", (m) => { if (m.type() === "error") d.consoleErrors.push(`${m.text()} @ ${m.location().url}`.slice(0, 400)); });
  page.on("pageerror", (e) => d.pageErrors.push(String(e.message).slice(0, 8000)));
  page.on("response", (r) => {
    const u = r.url();
    if (!u.includes("/api/v1/")) return;
    if (r.status() >= 400) d.badApi.push(`${r.request().method()} ${u.replace(/^https?:\/\/[^/]+/, "")} -> ${r.status()}`);
  });
  page.on("requestfailed", (r) => {
    const u = r.url();
    if (u.includes("/api/v1/") && !/ERR_ABORTED/.test(r.failure()?.errorText ?? "")) d.badApi.push(`${r.method()} ${u.replace(/^https?:\/\/[^/]+/, "")} FAILED ${r.failure()?.errorText}`);
  });
  return d;
}

export async function prepareContext(context: BrowserContext) {
  await context.addInitScript(() => {
    try { window.sessionStorage.setItem("hasSeenSplash", "true"); window.localStorage.setItem("fb_splash_seen", "1"); } catch { /* opaque origin */ }
  });
  // Safety net: the suite must never talk to the :4000 backend.
  await context.route(/^https?:\/\/(localhost|127\.0\.0\.1):4000\//, (r) => r.abort());
  // Running against a private backend (E2E_API_URL=http://localhost:40xx/api/v1) while the shared dev server is built for :4021:
  // re-point the browser's API calls (the Node-side helpers already use E2E_API_URL).
  const alt = process.env.E2E_API_URL?.match(/^https?:\/\/localhost:(\d+)\//)?.[1];
  if (alt && alt !== "4021") await context.route(/^https?:\/\/localhost:4021\//, (r) => r.continue({ url: r.request().url().replace("localhost:4021", `localhost:${alt}`) }));
}

export async function seedCustomer(context: BrowserContext, s: CustomerSession) {
  await context.addInitScript(({ tokens, user }) => {
    if (window.sessionStorage.getItem("e2e_seeded_c")) return; // seed once per tab so logout tests stay logged out
    window.sessionStorage.setItem("e2e_seeded_c", "1");
    window.localStorage.setItem("fb_customer_tokens", JSON.stringify(tokens));
    window.localStorage.setItem("fb_customer_user", JSON.stringify({ fullName: user.fullName ?? null, profileImage: user.profileImage ?? null }));
  }, { tokens: s.tokens, user: s.user as { fullName?: string; profileImage?: string } });
}
export async function seedKitchen(context: BrowserContext, s: KitchenSession) {
  await context.addInitScript((tokens) => {
    if (window.sessionStorage.getItem("e2e_seeded_k")) return;
    window.sessionStorage.setItem("e2e_seeded_k", "1");
    window.localStorage.setItem("fb_kitchen_tokens", JSON.stringify(tokens));
  }, s.tokens);
}
export async function seedAdmin(context: BrowserContext, a: { token: string; expiresAt?: string; expiresInSeconds?: number }) {
  const exp = a.expiresAt ? new Date(a.expiresAt).getTime() : a.expiresInSeconds ? Date.now() + a.expiresInSeconds * 1000 : 0;
  await context.addInitScript(({ token, exp }) => {
    if (window.sessionStorage.getItem("e2e_seeded_a")) return;
    window.sessionStorage.setItem("e2e_seeded_a", "1");
    window.localStorage.setItem("fb_admin_token", token);
    if (exp) window.localStorage.setItem("fb_admin_token_exp", String(exp));
  }, { token: a.token, exp });
}

type WorkerFixtures = {
  /** One customer per worker with an address, a delivered-less open order and an item in the cart (used by sweeps). */
  richCustomer: { session: CustomerSession; orderId: string };
};

type Fixtures = {
  diag: Diagnostics;
  /** Fresh API-registered, profile-complete customer; context already signed in. */
  customer: CustomerSession;
  /** Signed-in demo partner (phone index 0..4 via test.use({ partnerIndex })). */
  partner: KitchenSession;
  /** Signed-in owner of the always-open throwaway kitchen that orders are placed on (use when a UI test must act on its own orders). */
  livePartner: KitchenSession;
  partnerIndex: number;
  admin: { token: string };
  /** When true (default) a test fails on console errors / page errors / unexpected 4xx-5xx API calls. */
  strict: boolean;
  janitor: void;
};

export const test = base.extend<Fixtures, WorkerFixtures>({
  richCustomer: [async ({}, run) => {
    const session = await customerLogin();
    const order = await placeOrder(session, { track: false });
    await addToCart(session);
    // Pre-create the wallet: concurrent first reads race in the backend (see specs/known-backend-issues.spec.ts).
    await getJson(session.tokens.accessToken, "customer/wallet");
    await run({ session, orderId: order.id });
    await sweepOrders([order.id]);
  }, { scope: "worker" }],
  strict: [true, { option: true }],
  partnerIndex: [0, { option: true }],
  context: async ({ context }, run) => { await prepareContext(context); await run(context); },
  janitor: [async ({}, run) => { await run(); await sweepOrders(); }, { auto: true }],
  diag: [async ({ page, strict }, run) => {
    const d = attachDiagnostics(page);
    await run(d);
    if (strict) d.assertClean();
  }, { auto: true }],
  customer: async ({ context }, run) => {
    const s = await customerLogin();
    await getJson(s.tokens.accessToken, "customer/wallet").catch(() => undefined); // avoid the backend's first-read wallet race
    await seedCustomer(context, s);
    await run(s);
  },
  partner: async ({ context, partnerIndex }, run) => {
    const phones = ["+919999900101", "+919999900102", "+919999900103", "+919999900104", "+919999900105"];
    const s = await kitchenLoginCached(phones[partnerIndex]);
    await seedKitchen(context, s);
    await run(s);
  },
  livePartner: async ({ context }, run) => {
    const { createLiveKitchen } = await import("./helpers/data");
    const s = await kitchenLoginCached((await createLiveKitchen()).phone);
    await seedKitchen(context, s);
    await run(s);
  },
  admin: async ({ context }, run) => {
    const a = await adminLogin();
    await seedAdmin(context, a);
    await run({ token: a.token });
  },
});

export { expect };

/**
 * Elements whose box extends past the viewport. `html{overflow-x:clip}` hides scrollWidth, so measure boxes.
 * Skips elements inside intentionally scrollable containers and fixed/hidden/offscreen-by-design nodes.
 */
export async function findHorizontalOverflow(page: Page, tolerance = 1.5): Promise<string[]> {
  return page.evaluate((tol) => {
    const vw = document.documentElement.clientWidth;
    const out: string[] = [];
    const isScroller = (n: Element) => /(auto|scroll)/.test(getComputedStyle(n).overflowX);
    // Inside (or being) an intentional horizontal scroller / clipped box / fixed layer: its overflow is by design.
    const scrollable = (el: Element | null): boolean => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const cs = getComputedStyle(n);
        if (cs.position === "fixed") return true;
        if (isScroller(n) || (/(hidden|clip)/.test(cs.overflowX) && n !== el)) {
          const r = n.getBoundingClientRect();
          if (r.left >= -16 && r.right <= vw + 16) return true; // allows full-bleed -mx gutters
        }
      }
      return false;
    };
    for (const el of Array.from(document.body.querySelectorAll("*"))) {
      if (out.length >= 8) break;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.position === "fixed") continue;
      if (el.closest("svg, [aria-hidden='true'], .leaflet-container, canvas")) continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (r.right > vw + tol || r.left < -tol) {
        if (scrollable(el)) continue;
        const cls = (el.getAttribute("class") || "").toString().slice(0, 60);
        out.push(`${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""}.${cls} [${Math.round(r.left)}..${Math.round(r.right)}] vw=${vw} text="${(el.textContent || "").trim().slice(0, 30)}"`);
      }
    }
    return out;
  }, tolerance);
}

/** Wait for client-side loading spinners / skeletons to settle. */
export async function settle(page: Page) {
  await page.waitForLoadState("domcontentloaded");
  await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
  await page.locator("[role=status][aria-label=Loading]").first().waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
}
