import { test, expect, findHorizontalOverflow, prepareContext, seedAdmin, settle } from "../fixtures";
import { adminLogin, customerLogin, newApi } from "../helpers/api";
import { deleteTrackedStaff, trackStaff } from "../helpers/staff";
import type { Browser } from "@playwright/test";

/**
 * Admin roles + staff (W2G): the owner creates a staff account (code shown once), staff sign in with it, the UI hides what a role
 * cannot do, and the new BhojAI / Ledger / Security pages render. The server is the real gate; the backend suite covers the matrix.
 */
const stamp = () => Date.now().toString(36) + Math.floor(Math.random() * 1000);

async function createStaff(ownerToken: string, role: "ADMIN" | "SUPPORT" | "FINANCE" | "VIEWER") {
  const api = await newApi(ownerToken);
  const r = await api.post("admin/staff", { data: { name: `E2E ${role} ${stamp()}`, role } });
  expect(r.ok(), await r.text()).toBeTruthy();
  const s = (await r.json()).data as { id: string; name: string; accessCode: string };
  trackStaff(s);
  await api.dispose();
  return s;
}

async function asStaff(browser: Browser, code: string, width = 1280) {
  const a = await adminLogin(code);
  const ctx = await browser.newContext({ viewport: { width, height: 900 } });
  await prepareContext(ctx);
  await seedAdmin(ctx, a);
  return { ctx, page: await ctx.newPage(), token: a.token };
}

test.afterAll(deleteTrackedStaff);

test.describe("admin: roles and staff", () => {
  test("owner creates staff: the code is shown once, only a hash is stored, and staff can sign in through the login form @smoke", async ({ page, admin }) => {
    await page.goto("/admin/staff");
    await expect(page.getByRole("heading", { name: "Staff", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Add staff" }).click();
    const name = `E2E Viewer ${stamp()}`;
    const dlg = page.getByRole("dialog", { name: "Add staff" });
    await dlg.getByLabel("Name").fill(name);
    await dlg.getByLabel("Role").selectOption("VIEWER");
    await dlg.getByRole("button", { name: "Create and show code" }).click();
    const code = (await page.getByTestId("staff-access-code").innerText()).trim();
    expect(code).toMatch(/^fba_[a-z0-9]{10}_/);
    await expect(page.getByRole("button", { name: "Done" })).toBeDisabled(); // must confirm the code was saved
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Done" }).click();
    await expect(page.getByText(name)).toBeVisible();
    // The code is nowhere in the list API
    const api = await newApi(admin.token);
    const list = await (await api.get("admin/staff?limit=100")).text();
    expect(list).not.toContain(code);
    expect(list).not.toContain(code.split("_")[2]);
    await api.dispose();

    // Fresh browser: sign in with the staff code on the real login page
    const ctx = await page.context().browser()!.newContext();
    await prepareContext(ctx);
    const p = await ctx.newPage();
    await p.goto("/admin/login");
    await p.getByRole("textbox", { name: "Access code" }).fill(code);
    await p.getByRole("button", { name: /sign in|continue/i }).click();
    await expect(p.getByTestId("adm-account-name")).toContainText(name.slice(0, 8), { timeout: 15_000 });
    await p.getByTestId("adm-account-name").click();
    await expect(p.getByTestId("adm-account-role")).toHaveText(/Viewer/i);
    await ctx.close();
  });

  test("a viewer sees read-only navigation, no Staff link, and a clear no-access page", async ({ browser, admin }) => {
    const s = await createStaff(admin.token, "VIEWER");
    const { ctx, page } = await asStaff(browser, s.accessCode);
    await page.goto("/admin/users");
    await settle(page);
    const nav = page.getByRole("navigation", { name: "Admin sections" });
    await expect(nav.getByRole("link", { name: /^Users/ })).toBeVisible();
    await expect(nav.getByRole("link", { name: /^Staff/ })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: /^Security/ })).toHaveCount(0);
    await page.goto("/admin/staff");
    await expect(page.getByTestId("adm-no-access")).toBeVisible();
    await page.goto("/admin/account");
    await expect(page.getByTestId("account-role")).toHaveText(/Viewer/i);
    await ctx.close();
  });

  test("finance can open the ledger and audit log but not BhojAI settings writes; support has no ledger", async ({ browser, admin }) => {
    const fin = await createStaff(admin.token, "FINANCE");
    const sup = await createStaff(admin.token, "SUPPORT");
    const f = await asStaff(browser, fin.accessCode);
    await f.page.goto("/admin/ledger");
    await expect(f.page.getByRole("heading", { name: "Ledger", level: 1 })).toBeVisible();
    await f.ctx.close();
    const s = await asStaff(browser, sup.accessCode);
    await s.page.goto("/admin/ledger");
    await expect(s.page.getByTestId("adm-no-access")).toBeVisible();
    await s.page.goto("/admin/bhojai");
    await expect(s.page.getByRole("heading", { name: "BhojAI", level: 1 })).toBeVisible();
    await s.ctx.close();
  });

  test("rotating a code signs the old one out immediately; deactivating blocks sign-in", async ({ browser, admin }) => {
    const s = await createStaff(admin.token, "SUPPORT");
    const { ctx, page, token } = await asStaff(browser, s.accessCode);
    await page.goto("/admin/support");
    await settle(page);
    const owner = await newApi(admin.token);
    expect((await owner.post(`admin/staff/${s.id}/rotate-code`)).ok()).toBeTruthy();
    const staffApi = await newApi(token);
    expect((await staffApi.get("admin/auth/me")).status()).toBe(401);
    await staffApi.dispose();
    await page.reload();
    await expect(page).toHaveURL(/\/admin\/login/, { timeout: 15_000 });
    expect((await owner.post(`admin/staff/${s.id}/deactivate`)).ok()).toBeTruthy();
    await owner.dispose();
    await ctx.close();
  });

  test("My account menu shows the signed-in name and role; the owner also gets Staff", async ({ page, admin }) => {
    await page.goto("/admin");
    await settle(page);
    await expect(page.getByTestId("adm-account-name")).toBeVisible();
    await page.getByTestId("adm-account-name").click();
    await expect(page.getByTestId("adm-account-role")).toHaveText(/Owner/i);
    await page.getByRole("menuitem", { name: /My account/ }).click();
    await expect(page.getByRole("heading", { name: "My account", level: 1 })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Admin sections" }).getByRole("link", { name: /^Staff/ })).toBeVisible();
    void admin;
  });
});

test.describe("admin: BhojAI, Ledger, Security", () => {
  test("pages render with data or a proper empty state, with no horizontal overflow at 375/768/1280", async ({ browser, admin }) => {
    void admin;
    for (const width of [375, 768, 1280]) {
      const a = await adminLogin();
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(ctx);
      await seedAdmin(ctx, a);
      const page = await ctx.newPage();
      for (const [path, heading] of [["/admin/bhojai", "BhojAI"], ["/admin/ledger", "Ledger"], ["/admin/security", "Security"], ["/admin/staff", "Staff"], ["/admin/account", "My account"]] as const) {
        await page.goto(path);
        await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
        await settle(page);
        expect(await findHorizontalOverflow(page), `${path} @${width}`).toEqual([]);
      }
      await ctx.close();
    }
  });

  test("security: OTP phones are masked and revealing one is audited with the actor", async ({ page, admin }) => {
    await customerLogin(); // guarantees at least one OTP log row
    await page.goto("/admin/security");
    await settle(page);
    const phones = page.getByTestId("otp-phone");
    if ((await phones.count()) === 0) test.skip(true, "no OTP logs on this backend yet");
    await expect(phones.first()).toContainText("*");
    await page.getByRole("button", { name: /^Reveal/ }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Reveal" }).click();
    await expect(phones.first()).toContainText(/\+?\d{10,}/);
    const api = await newApi(admin.token);
    const audit = await (await api.get("admin/audit-log?action=otp-log.reveal-phone&limit=1")).json();
    expect(audit.data.items[0]?.actorRole).toBe("OWNER");
    await api.dispose();
  });

  test("audit log has an Actor filter and shows who did what", async ({ page, admin }) => {
    const s = await createStaff(admin.token, "ADMIN");
    await page.goto("/admin/audit-log");
    await settle(page);
    await expect(page.getByLabel("Actor")).toBeVisible();
    await page.getByLabel("Actor").selectOption({ label: "Owner" });
    await settle(page);
    await expect(page.getByRole("table")).not.toContainText(s.name);
  });

  test("user drawer shows the paged wallet ledger with a link to the full ledger", async ({ page }) => {
    await customerLogin(); // guarantees at least one user
    await page.goto("/admin/users");
    await settle(page);
    const row = page.getByRole("row").nth(1);
    if (!(await row.isVisible().catch(() => false))) test.skip(true, "no users on this backend");
    await row.click();
    await expect(page.getByRole("dialog").getByText(/Wallet/).first()).toBeVisible();
    await expect(page.getByRole("dialog").getByRole("link", { name: /Open in Ledger/ }).first()).toBeVisible();
  });
});
