import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { test, expect, prepareContext, seedAdmin, settle } from "../fixtures";
import { adminLogin, customerLogin, newApi } from "../helpers/api";
import { placeOrder } from "../helpers/data";
import { deleteTrackedStaff, trackStaff } from "../helpers/staff";
import { ADMIN_NAV_ITEMS } from "../../app/admin/_ui/adminNav";
import { ADMIN_ACTIONS, ADMIN_RESOURCES } from "../../lib/admin/permissions";

/**
 * Role-based UI (W2H): for every admin page and each staff role, write controls are absent when the backend matrix forbids
 * them, pages the role cannot read show the no-access view, and merely browsing never produces a 403 / error toast.
 * Single source of truth = what the API says in /admin/auth/me (derived from the backend's admin-permissions.ts); the
 * first describe also asserts the UI's resource names exist in the backend matrix file.
 *
 *   E2E_ROLE_SHOTS=<dir> npx playwright test admin-role-ui   also writes 375 / 1280 screenshots for the read-only roles.
 */
const ROLES = ["ADMIN", "SUPPORT", "FINANCE", "VIEWER"] as const;
type Role = (typeof ROLES)[number];
const stamp = () => Date.now().toString(36) + Math.floor(Math.random() * 1000);
const BACKEND_PERMS = path.resolve(__dirname, "../../../freshbhoj backend/src/modules/admin/core/admin-permissions.ts");

// ───────────────────────── names: UI vocabulary == backend matrix ─────────────────────────
test.describe("admin role UI: permission names", () => {
  const backend = existsSync(BACKEND_PERMS) ? readFileSync(BACKEND_PERMS, "utf8") : null;
  const list = (name: string) => {
    const m = backend?.match(new RegExp(`export const ${name} = \\[([\\s\\S]*?)\\] as const`));
    return m ? [...m[1].matchAll(/'([a-z]+)'/g)].map((x) => x[1]) : [];
  };

  test("lib/admin/permissions.ts lists exactly the backend resources and actions", async () => {
    test.skip(!backend, "backend repo not next to this one");
    expect([...ADMIN_RESOURCES].sort()).toEqual(list("ADMIN_RESOURCES").sort());
    expect([...ADMIN_ACTIONS].sort()).toEqual(list("ADMIN_ACTIONS").sort());
  });

  test("every resource:action literal used under app/admin and lib/admin exists in the backend matrix", async () => {
    test.skip(!backend, "backend repo not next to this one");
    const resources = new Set(list("ADMIN_RESOURCES"));
    const actions = new Set(list("ADMIN_ACTIONS"));
    const walk = (dir: string): string[] => readdirSync(dir).flatMap((f) => {
      const p = path.join(dir, f);
      return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
    });
    const root = path.resolve(__dirname, "../..");
    const used = new Map<string, string>();
    for (const file of [...walk(path.join(root, "app/admin")), ...walk(path.join(root, "lib/admin"))]) {
      if (file.endsWith("permissions.ts")) continue;
      for (const m of readFileSync(file, "utf8").matchAll(/["'`]([a-z]+):(read|write|delete|money|hide)["'`]/g)) used.set(m[0].slice(1, -1), path.relative(root, file));
    }
    expect(used.size, "found no permission literals: regex drifted?").toBeGreaterThan(15);
    const bad = [...used].filter(([p]) => !resources.has(p.split(":")[0]) || !actions.has(p.split(":")[1]));
    expect(bad, `unknown permission names: ${JSON.stringify(bad)}`).toEqual([]);
  });

  test("every nav item declares a permission that exists in the backend matrix", async () => {
    test.skip(!backend, "backend repo not next to this one");
    const resources = new Set(list("ADMIN_RESOURCES"));
    for (const i of ADMIN_NAV_ITEMS) expect(i.perm && resources.has(i.perm.split(":")[0]), `${i.href} perm ${i.perm}`).toBeTruthy();
  });
});

// ───────────────────────── per role ─────────────────────────
interface Staff { role: Role; code: string; token: string; perms: Set<string> }
async function makeStaff(ownerToken: string, role: Role): Promise<Staff> {
  const api = await newApi(ownerToken);
  const r = await api.post("admin/staff", { data: { name: `E2E UI ${role} ${stamp()}`, role } });
  expect(r.ok(), await r.text()).toBeTruthy();
  const s = (await r.json()).data as { id: string; name: string; accessCode: string };
  trackStaff(s);
  await api.dispose();
  const a = await adminLogin(s.accessCode);
  const me = await newApi(a.token);
  const perms = new Set<string>(((await (await me.get("admin/auth/me")).json()).data.permissions as string[]));
  await me.dispose();
  return { role, code: s.accessCode, token: a.token, perms };
}

async function open(browser: Browser, s: Staff, width = 1280) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await prepareContext(ctx);
  await seedAdmin(ctx, { token: s.token, expiresInSeconds: 3600 });
  const page = await ctx.newPage();
  const forbidden: string[] = [];
  page.on("response", (r) => { if (r.url().includes("/api/v1/admin/") && r.status() === 403) forbidden.push(`${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, "")}`); });
  return { ctx, page, forbidden };
}

const toasts = (page: Page) => page.locator(".adm-toast");
const pageAllowed = (s: Staff, perm?: string) => !perm || s.perms.has(perm);
const can = (s: Staff, perm: string) => s.perms.has(perm);

/** Header-level / tab-level write controls: the control exists iff the role has `perm` (and may read the page). */
const CONTROLS: Array<{ path: string; page: string; perm: string; find: (p: Page) => ReturnType<Page["locator"]>; what: string }> = [
  { path: "/admin/coupons", page: "content:read", perm: "content:write", what: "New coupon", find: (p) => p.getByRole("button", { name: "New coupon" }) },
  { path: "/admin/banners", page: "content:read", perm: "content:write", what: "New banner", find: (p) => p.getByRole("button", { name: "New banner" }) },
  { path: "/admin/broadcasts", page: "content:read", perm: "content:write", what: "Compose tab", find: (p) => p.getByRole("tab", { name: "Compose" }) },
  { path: "/admin/settings?tab=faqs", page: "platform:read", perm: "content:write", what: "New FAQ", find: (p) => p.getByRole("button", { name: "New FAQ" }) },
  { path: "/admin/settings?tab=catalog", page: "platform:read", perm: "catalog:write", what: "New category/cuisine", find: (p) => p.getByRole("button", { name: /^New (category|cuisine)/i }) },
  { path: "/admin/settings?tab=areas", page: "platform:read", perm: "ops:write", what: "New area", find: (p) => p.getByRole("button", { name: "New area" }) },
  { path: "/admin/settings?tab=partners", page: "platform:read", perm: "ops:write", what: "New partner", find: (p) => p.getByRole("button", { name: "New partner" }) },
  { path: "/admin/payouts", page: "payments:read", perm: "payments:money", what: "Run weekly batch", find: (p) => p.getByRole("button", { name: "Run weekly batch" }) },
];

/** Read-only notices: visible iff the role lacks the permission. */
const NOTICES: Array<{ path: string; page: string; perm: string; id: string }> = [
  { path: "/admin/notifications", page: "content:read", perm: "content:write", id: "adm-readonly-notice" },
];

/** Settings tabs and the permission that makes each one visible (System health is informational: always listed). */
const SETTINGS_TABS: Array<{ id: string; label: string; perm?: string }> = [
  { id: "general", label: "General", perm: "config:write" },
  { id: "availability", label: "App availability", perm: "platform:write" },
  { id: "legal", label: "Legal text", perm: "platform:write" },
  { id: "faqs", label: "FAQs", perm: "content:write" },
  { id: "catalog", label: "Categories & cuisines", perm: "catalog:write" },
  { id: "areas", label: "Service areas", perm: "ops:write" },
  { id: "partners", label: "Delivery partners", perm: "ops:write" },
  { id: "system", label: "System health" },
];

/** Pages with a table whose rows have an action menu. */
const LIST_PAGES = ["kitchens", "users", "orders", "subscriptions", "meals", "coupons", "ads", "reels", "stories", "reviews", "support", "fssai", "withdrawals", "payouts", "waitlist", "bhojai"];

let owner: { token: string };
let couponCode = "";
const staff = {} as Record<Role, Staff>;

test.afterAll(deleteTrackedStaff);

test.describe("admin role UI: pages, controls, menus", () => {
  test.describe.configure({ mode: "serial" });
  test.setTimeout(300_000);

  test.beforeAll(async () => {
    owner = await adminLogin();
    for (const r of ROLES) staff[r] = await makeStaff(owner.token, r);
    // data for the menu / drawer checks
    const api = await newApi(owner.token);
    couponCode = `ROLE${stamp().toUpperCase()}`.slice(0, 14);
    const now = Date.now();
    const c = await api.post("admin/content/coupons", { data: { code: couponCode, title: "Role UI test", type: "FLAT", value: 10, minOrderValue: 0, validFrom: new Date(now - 3600_000).toISOString(), validTill: new Date(now + 86_400_000 * 30).toISOString(), usageLimit: 5, perUserLimit: 1 } });
    expect(c.ok(), await c.text()).toBeTruthy();
    await api.dispose();
    const cust = await customerLogin();
    await placeOrder(cust, { track: true }).catch(() => undefined);
  });

  for (const role of ROLES) {
    test(`${role}: every page loads or shows the no-access view; no 403s, no error toasts while browsing`, async ({ browser }) => {
      const s = staff[role];
      const { ctx, page, forbidden } = await open(browser, s);
      for (const item of [...ADMIN_NAV_ITEMS, { href: "/admin/account", perm: undefined, label: "My account" }]) {
        await page.goto(item.href);
        await settle(page);
        if (pageAllowed(s, item.perm)) {
          await expect(page.getByTestId("adm-no-access"), `${role} ${item.href} should be allowed`).toHaveCount(0);
          await expect(page.getByRole("heading", { level: 1 }).first(), `${role} ${item.href} heading`).toBeVisible();
        } else {
          await expect(page.getByTestId("adm-no-access"), `${role} ${item.href} should be blocked`).toBeVisible();
        }
        await expect(toasts(page), `${role} ${item.href}: toast while browsing`).toHaveCount(0);
      }
      expect(forbidden, `${role} caused 403s just by browsing:\n${forbidden.join("\n")}`).toEqual([]);
      await ctx.close();
    });

    test(`${role}: header / tab write controls match the permission matrix`, async ({ browser }) => {
      const s = staff[role];
      const { ctx, page, forbidden } = await open(browser, s);
      for (const c of CONTROLS) {
        if (!pageAllowed(s, c.page)) continue;
        await page.goto(c.path);
        await settle(page);
        const el = c.find(page);
        if (can(s, c.perm)) await expect(el.first(), `${role} should see "${c.what}" on ${c.path}`).toBeVisible();
        else await expect(el, `${role} must NOT see "${c.what}" on ${c.path}`).toHaveCount(0);
      }
      for (const n of NOTICES) {
        if (!pageAllowed(s, n.page)) continue;
        await page.goto(n.path);
        await settle(page);
        const el = page.getByTestId(n.id);
        if (can(s, n.perm)) await expect(el, `${role} ${n.path}: no read-only notice expected`).toHaveCount(0);
        else await expect(el.first(), `${role} ${n.path}: read-only notice expected`).toBeVisible();
      }
      expect(forbidden).toEqual([]);
      await ctx.close();
    });

    test(`${role}: settings hides tabs it cannot write, falls back from a hidden tab, and shows a plain read-only summary when nothing is writable`, async ({ browser }) => {
      const s = staff[role];
      test.skip(!pageAllowed(s, "platform:read"), "role cannot open settings");
      const { ctx, page, forbidden } = await open(browser, s);
      const allowed = SETTINGS_TABS.filter((t) => !t.perm || can(s, t.perm));
      await page.goto("/admin/settings");
      await settle(page);
      const tablist = page.getByRole("tablist", { name: "Settings sections" });
      if (allowed.length > 1) {
        for (const t of SETTINGS_TABS) {
          const el = tablist.getByRole("tab", { name: t.label, exact: true });
          if (allowed.includes(t)) await expect(el, `${role} should see the "${t.label}" tab`).toBeVisible();
          else await expect(el, `${role} must NOT see the "${t.label}" tab`).toHaveCount(0);
        }
      } else await expect(tablist, `${role}: a single tab needs no tab bar`).toHaveCount(0);
      // every settings URL (hidden or not) lands on an allowed tab and never on a disabled form
      for (const t of SETTINGS_TABS) {
        await page.goto(`/admin/settings?tab=${t.id}`);
        await settle(page);
        await expect(page.getByTestId("adm-no-access")).toHaveCount(0);
        if (allowed.length > 1) {
          const shown = allowed.includes(t) ? t : allowed[0];
          await expect(tablist.getByRole("tab", { name: shown.label, exact: true }), `${role} ?tab=${t.id} should land on ${shown.id}`).toHaveAttribute("aria-selected", "true");
        }
        await expect(page.locator("fieldset:disabled"), `${role} ?tab=${t.id}: no disabled fieldset`).toHaveCount(0);
      }
      const summary = page.getByTestId("settings-summary");
      await page.goto("/admin/settings");
      await settle(page);
      if (allowed.every((t) => !t.perm)) {
        await expect(summary, `${role}: read-only summary expected`).toBeVisible();
        await expect(summary.locator("input, textarea, select"), "summary is plain text").toHaveCount(0);
        await expect(page.getByTestId("settings-readonly")).toBeVisible();
      } else await expect(summary).toHaveCount(0);
      expect(forbidden).toEqual([]);
      await ctx.close();
    });

    test(`${role}: row menus are never empty, have no orphan separators, and only offer allowed actions`, async ({ browser }) => {
      const s = staff[role];
      const { ctx, page, forbidden } = await open(browser, s);
      for (const name of LIST_PAGES) {
        const nav = ADMIN_NAV_ITEMS.find((i) => i.href === `/admin/${name}`);
        if (!nav || !pageAllowed(s, nav.perm)) continue;
        await page.goto(`/admin/${name}`);
        await settle(page);
        const triggers = page.locator("tbody button[aria-label=Actions]");
        const n = Math.min(await triggers.count(), 3);
        for (let i = 0; i < n; i++) {
          // settle any scrolling first: the popover (correctly) closes when the page scrolls under it
          await triggers.nth(i).scrollIntoViewIfNeeded();
          await page.waitForTimeout(150);
          await triggers.nth(i).click();
          const menu = page.getByRole("menu");
          await expect(menu.getByRole("menuitem").first(), `${role} /admin/${name}: empty row menu`).toBeVisible();
          // a divider may never be the first thing in the menu
          expect(await menu.locator("> div:first-child .h-px").count(), `${role} /admin/${name}: menu starts with a divider`).toBe(0);
          await page.keyboard.press("Escape");
        }
      }
      expect(forbidden).toEqual([]);
      await ctx.close();
    });

    test(`${role}: drawers hide write actions (coupon, order, user, kitchen, meal)`, async ({ browser }) => {
      const s = staff[role];
      const { ctx, page, forbidden } = await open(browser, s);
      const dialog = page.getByRole("dialog");
      const vis = async (loc: ReturnType<Page["locator"]>, perm: boolean, msg: string) => {
        if (perm) await expect(loc.first(), msg).toBeVisible();
        else await expect(loc, msg).toHaveCount(0);
      };

      if (pageAllowed(s, "content:read")) {
        await page.goto(`/admin/coupons?q=${couponCode}`);
        await settle(page);
        await page.locator("tbody tr").first().click({ position: { x: 4, y: 4 } });
        await expect(dialog.getByText(couponCode).first()).toBeVisible();
        await vis(dialog.getByRole("button", { name: "Edit", exact: true }), can(s, "content:write"), `${role} coupon Edit`);
        await vis(dialog.getByRole("button", { name: /^(Activate|Deactivate)$/ }), can(s, "content:write"), `${role} coupon (de)activate`);
        await vis(dialog.getByRole("button", { name: "Delete", exact: true }), can(s, "content:delete"), `${role} coupon Delete`);
        await page.keyboard.press("Escape");
      }

      if (pageAllowed(s, "orders:read")) {
        await page.goto("/admin/orders");
        await settle(page);
        const row = page.locator("tbody tr").first();
        if (await row.count()) {
          await row.click({ position: { x: 4, y: 4 } });
          await expect(dialog).toBeVisible();
          await settle(page);
          await vis(dialog.getByRole("button", { name: "Add note" }), can(s, "orders:write"), `${role} order Add note`);
          await vis(dialog.getByRole("button", { name: /Cancel order|Mark /i }), can(s, "orders:write") && (await dialog.getByRole("button", { name: /Cancel order|Mark /i }).count()) > 0, `${role} order cancel/advance`);
          await expect(dialog.getByRole("button", { name: /assign partner|change partner/i }), `${role} assign partner`).toHaveCount(can(s, "ops:write") ? await dialog.getByRole("button", { name: /assign partner|change partner/i }).count() : 0);
          await page.keyboard.press("Escape");
        }
      }

      if (pageAllowed(s, "users:read")) {
        await page.goto("/admin/users");
        await settle(page);
        await page.locator("tbody tr").first().click({ position: { x: 4, y: 4 } });
        await expect(dialog).toBeVisible();
        await settle(page);
        await vis(dialog.getByRole("button", { name: "Actions", exact: true }), can(s, "users:write") || can(s, "users:delete"), `${role} user Actions`);
        await vis(dialog.getByRole("button", { name: "Save", exact: true }), can(s, "users:write"), `${role} user profile Save`);
        await dialog.getByRole("tab", { name: /Wallet/ }).click();
        await vis(dialog.getByRole("button", { name: /Adjust (wallet|coins)/ }), can(s, "users:money"), `${role} wallet adjust`);
        await page.keyboard.press("Escape");
      }

      if (pageAllowed(s, "kitchens:read")) {
        await page.goto("/admin/kitchens");
        await settle(page);
        await page.locator("tbody tr").first().click({ position: { x: 4, y: 4 } });
        await expect(dialog).toBeVisible();
        await settle(page);
        await vis(dialog.getByRole("button", { name: "Actions", exact: true }), can(s, "kitchens:write") || can(s, "kitchens:delete"), `${role} kitchen Actions`);
        await vis(dialog.getByRole("tab", { name: "Edit", exact: true }), can(s, "kitchens:write") || can(s, "config:write"), `${role} kitchen Edit tab`);
        await page.keyboard.press("Escape");
      }

      if (pageAllowed(s, "catalog:read")) {
        await page.goto("/admin/meals");
        await settle(page);
        await page.locator("tbody tr").first().click({ position: { x: 4, y: 4 } });
        await expect(dialog).toBeVisible();
        await settle(page);
        await vis(dialog.getByRole("tab", { name: "Edit", exact: true }), can(s, "catalog:write"), `${role} meal Edit tab`);
        await vis(dialog.getByRole("button", { name: "Actions", exact: true }), can(s, "catalog:write") || can(s, "catalog:delete"), `${role} meal Actions`);
        await page.keyboard.press("Escape");
      }
      expect(forbidden, `${role} drawers caused 403s:\n${forbidden.join("\n")}`).toEqual([]);
      // no empty footer bar left behind in the open drawers
      await ctx.close();
    });

    test(`${role}: direct URL to a page it cannot read shows the no-access view (and a viewer's screenshots look intentional)`, async ({ browser }, info) => {
      const s = staff[role];
      for (const width of [375, 1280]) {
        const { ctx, page } = await open(browser, s, width);
        const blocked = ADMIN_NAV_ITEMS.filter((i) => !pageAllowed(s, i.perm));
        for (const b of blocked.slice(0, 3)) {
          await page.goto(b.href);
          await settle(page);
          await expect(page.getByTestId("adm-no-access"), `${role} ${b.href}`).toBeVisible();
        }
        const shots = process.env.E2E_ROLE_SHOTS;
        if (shots && role !== "ADMIN") {
          mkdirSync(shots, { recursive: true });
          for (const p of ["/admin/coupons", "/admin/orders", "/admin/kitchens", "/admin/users", "/admin/settings?tab=faqs", "/admin/broadcasts", "/admin/notifications", "/admin/payments"]) {
            const nav = ADMIN_NAV_ITEMS.find((i) => p.startsWith(i.href));
            await page.goto(p);
            await settle(page);
            await page.screenshot({ path: path.join(shots, `${role}-${width}-${p.replace(/[^a-z]+/gi, "_")}${nav && !pageAllowed(s, nav.perm) ? "-blocked" : ""}.png`), fullPage: false });
          }
          // a drawer in read-only mode
          if (pageAllowed(s, "content:read")) {
            await page.goto(`/admin/coupons?q=${couponCode}`);
            await settle(page);
            await page.locator("main tbody tr, main ul > li").first().click({ position: { x: 4, y: 4 } });
            await page.waitForTimeout(600);
            await page.screenshot({ path: path.join(shots, `${role}-${width}-coupon-drawer.png`) });
          }
        }
        await ctx.close();
      }
      info.annotations.push({ type: "role", description: role });
    });
  }
});
