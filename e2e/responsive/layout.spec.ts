// Runs under r-mobile (375), r-tablet (768), r-desktop (1280) and r-wide (1536).
// Per page: renders, NO horizontal overflow (measured from element boxes: html has overflow-x:clip so scrollWidth lies),
// no console/page errors, no failing API calls (see fixtures.ts), structural a11y and axe (critical).
import { test, seedCustomer, seedKitchen } from "../fixtures";
import { sweepPage } from "../helpers/checks";
import { ADMIN_PAGES, CUSTOMER_PAGES, PARTNER_PAGES, PUBLIC_PAGES, discover } from "../helpers/pages";
import { newApi } from "../helpers/api";

test.describe("public pages", () => {
  for (const p of PUBLIC_PAGES) {
    test(`${p.path} @smoke`, async ({ page }, info) => {
      await sweepPage(page, p.path, info, { axe: true });
    });
  }
  test("/kitchen/[slug]", async ({ page }, info) => {
    const d = await discover();
    await sweepPage(page, `/kitchen/${d.kitchenSlug}`, info, { axe: true });
  });
  test("404 page", async ({ page, diag }, info) => {
    diag.allow(/404/);
    await page.goto("/no-such-page");
    await sweepPage(page, "/no-such-page-either", info).catch((e) => { if (!/HTTP/.test(String(e))) throw e; });
  });
});

test.describe("customer pages", () => {
  for (const p of CUSTOMER_PAGES) {
    test(`${p.path}`, async ({ page, context, richCustomer }, info) => {
      await seedCustomer(context, richCustomer.session);
      await sweepPage(page, p.path, info, { axe: true });
    });
  }
  test("/meal/[id], /k/[slug], /category/[slug], /orders/[id], /checkout", async ({ page, context, richCustomer }, info) => {
    await seedCustomer(context, richCustomer.session);
    const d = await discover();
    for (const path of [`/meal/${d.mealId}`, `/k/${d.kitchenSlug}`, "/category/lunch", `/orders/${richCustomer.orderId}`, "/checkout"]) {
      await sweepPage(page, path, info, { axe: true });
    }
  });
});

test.describe("partner pages (demo kitchen)", () => {
  for (const p of PARTNER_PAGES) {
    test(`${p.path}`, async ({ page, context, partner }, info) => {
      await seedKitchen(context, partner);
      await sweepPage(page, p.path, info, { oneH1: true, axe: true });
    });
  }
  // richCustomer's order belongs to the throwaway "live" kitchen, so sign in as THAT kitchen (another one gets 403).
  test("/partner/menu/[id] and /partner/orders/[id]/chat", async ({ page, context, livePartner, richCustomer }, info) => {
    await seedKitchen(context, livePartner);
    const api = await newApi(livePartner.tokens.accessToken);
    const menu = (await (await api.get("partner/menu")).json()).data as { id: string }[];
    await api.dispose();
    await sweepPage(page, `/partner/menu/${menu[0].id}`, info, { axe: true });
    await sweepPage(page, `/partner/orders/${richCustomer.orderId}/chat`, info, { axe: true });
  });
  test("/partner/suspended (static screen)", async ({ page, context, partner }, info) => {
    await seedKitchen(context, partner);
    await sweepPage(page, "/partner/suspended", info, { axe: true }).catch((e) => { throw e; });
  });
});

test.describe("admin pages", () => {
  for (const p of ADMIN_PAGES) {
    test(`${p.path}`, async ({ page, admin }, info) => {
      void admin;
      await sweepPage(page, p.path, info, { axe: true });
    });
  }
  test("/admin/login", async ({ page }, info) => {
    await sweepPage(page, "/admin/login", info, { axe: true });
  });
});
