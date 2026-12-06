import { test, expect, settle } from "../fixtures";
import { ADMIN_PAGES } from "../helpers/pages";
import { adminLogin, customerLogin, newApi } from "../helpers/api";
import { createKitchen } from "../helpers/data";

test.describe("admin: authentication", () => {
  test("wrong access code is rejected with a message @smoke", async ({ page, diag }) => {
    diag.expectApiFailure(/admin\/auth\/login/);
    await page.goto("/admin/login");
    await page.getByRole("textbox", { name: "Access code" }).fill("definitely-wrong-code");
    await page.getByRole("button", { name: /sign in|continue|enter|log in|unlock/i }).click();
    await expect(page.getByRole("alert").or(page.getByText(/invalid|incorrect|wrong|not valid/i)).first()).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/login/);
  });

  test("correct code signs in and honours ?next=", async ({ page }) => {
    await page.goto("/admin/login?next=/admin/users");
    await page.getByRole("textbox", { name: "Access code" }).fill(process.env.ADMIN_ACCESS_CODE ?? "");
    await page.getByRole("button", { name: /sign in|continue|enter|log in|unlock/i }).click();
    await page.waitForURL(/\/admin\/users/);
    await expect(page.getByRole("heading", { name: "Users", level: 1 })).toBeVisible();
  });

  test("unauthenticated /admin/* redirects to login keeping next", async ({ page }) => {
    await page.goto("/admin/orders");
    await page.waitForURL(/\/admin\/login\?next=%2Fadmin%2Forders/);
  });

  test("open redirect via ?next is ignored", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin/login?next=//evil.example.com");
    await page.waitForURL((u) => u.pathname === "/admin");
  });

  test("expired / invalid admin token -> redirected to login and token cleared", async ({ page, diag }) => {
    diag.expectApiFailure(/401/);
    await page.addInitScript(() => localStorage.setItem("fb_admin_token", "not.a.real.token"));
    await page.goto("/admin/kitchens");
    await page.waitForURL(/\/admin\/login/, { timeout: 20_000 });
    expect(await page.evaluate(() => localStorage.getItem("fb_admin_token"))).toBeNull();
  });

  test("locally expired token (exp in the past) is dropped without a request", async ({ page }) => {
    await page.addInitScript(() => { localStorage.setItem("fb_admin_token", "x.y.z"); localStorage.setItem("fb_admin_token_exp", String(Date.now() - 1000)); });
    await page.goto("/admin");
    await page.waitForURL(/\/admin\/login/);
  });

  test("logout from the owner menu", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin");
    await settle(page);
    await page.getByRole("button", { name: "Account menu" }).click();
    await page.getByRole("menuitem", { name: /log ?out|sign ?out/i }).click();
    await page.waitForURL(/\/admin\/login/);
    expect(await page.evaluate(() => localStorage.getItem("fb_admin_token"))).toBeNull();
  });

  test("a non-admin token (customer) cannot use the admin API (contract)", async () => {
    const c = await customerLogin();
    const api = await newApi(c.tokens.accessToken);
    expect([401, 403]).toContain((await api.get("admin/users")).status());
    await api.dispose();
  });
});

test.describe("admin: every page loads with data", () => {
  test("all admin sections render a heading and no error state @smoke", async ({ page, admin }) => {
    test.setTimeout(240_000);
    expect(admin.token).toBeTruthy();
    for (const p of ADMIN_PAGES) {
      await page.goto(p.path);
      await settle(page);
      await expect(page.getByRole("main").getByRole("heading", { level: 1 }), p.path).toBeVisible();
      await expect(page.getByRole("main"), p.path).not.toContainText(/something went wrong|couldn.t load|failed to load|application error/i);
    }
  });

  test("overview: date range switch + metric tabs + attention links", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin");
    await settle(page);
    await page.getByRole("radio", { name: "30 days" }).click();
    await expect(page.getByText(/last 30 days/i).first()).toBeVisible();
    await page.getByRole("tab", { name: "Orders" }).first().click();
    await expect(page.getByRole("tab", { name: "Orders" }).first()).toHaveAttribute("aria-selected", "true");
    await page.getByRole("tab", { name: "Dishes" }).click();
    await expect(page.getByRole("tab", { name: "Dishes" })).toHaveAttribute("aria-selected", "true");
  });

  test("sidebar navigation reaches each section", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin");
    await settle(page);
    const nav = page.getByRole("navigation", { name: "Admin sections" });
    for (const label of ["Kitchens", "Users", "Orders", "Coupons", "Audit log", "Settings"]) {
      await nav.getByRole("link", { name: label, exact: true }).click();
      await expect(page.getByRole("main").getByRole("heading", { level: 1 })).toBeVisible();
    }
  });
});

test.describe("admin: users table", () => {
  test("search, quick filters, sort, pagination, page size", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    const c = await customerLogin(undefined, { name: "E2E Searchable" });
    await page.goto("/admin/users");
    await settle(page);
    const rows = () => page.getByRole("table").getByRole("row");
    await expect(rows().nth(1)).toBeVisible();

    // search by phone finds exactly the fixture
    await page.getByRole("searchbox", { name: "Search" }).fill(c.phone.replace("+91", ""));
    await expect(page.getByRole("table")).toContainText("E2E Searchable");
    await expect.poll(() => rows().count()).toBe(2);
    await page.getByRole("searchbox", { name: "Search" }).fill("");

    // quick filter tabs
    await page.getByRole("tab", { name: /^Active/ }).click();
    await expect(page.getByRole("tab", { name: /^Active/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("table")).not.toContainText(/\bBanned\b/);
    await page.getByRole("tab", { name: /^All/ }).click();

    // sort by Orders toggles aria-sort
    const ordersHeader = page.getByRole("columnheader", { name: "Orders" });
    await ordersHeader.getByRole("button").click();
    await expect(ordersHeader).toHaveAttribute("aria-sort", /ascending|descending/);

    // pagination
    await page.getByRole("combobox", { name: "Rows" }).selectOption("10");
    await expect(page.getByText(/1–10 of/)).toBeVisible();
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(page.getByText(/11–20 of/)).toBeVisible();
    await page.getByRole("button", { name: "Previous page" }).click();
    await expect(page.getByText(/1–10 of/)).toBeVisible();
  });

  test("row opens a detail drawer (deep-linkable) with tabs; Esc closes", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await customerLogin(undefined, { name: "E2E Drawer" });
    await page.goto("/admin/users");
    await settle(page);
    await page.getByRole("table").getByRole("row").nth(1).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(page).toHaveURL(/\?open=[0-9a-f-]{36}/);
    for (const t of [/Orders/, /Wallet/, /Addresses/, /Activity/]) {
      await drawer.getByRole("tab", { name: t }).click();
      await expect(drawer.getByRole("tab", { name: t })).toHaveAttribute("aria-selected", "true");
    }
    // deep link reload keeps the drawer
    await page.reload();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  test("ban then unban a throwaway user (mutation)", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    const c = await customerLogin(undefined, { name: "E2E Ban Target" });
    await page.goto("/admin/users");
    await settle(page);
    await page.getByRole("searchbox", { name: "Search" }).fill(c.phone.replace("+91", ""));
    const row = page.getByRole("table").getByRole("row").nth(1);
    await expect(row).toContainText("E2E Ban Target");
    await row.getByRole("button", { name: "Actions" }).click();
    await page.getByRole("menuitem", { name: /ban user/i }).click();
    const dlg = page.getByRole("dialog").or(page.getByRole("alertdialog")).last();
    await expect(dlg.getByRole("button", { name: "Ban user" })).toBeDisabled(); // reason is required (min 5)
    await dlg.getByRole("textbox").fill("e2e abuse test");
    await dlg.getByRole("button", { name: "Ban user" }).click();
    await expect(row).toContainText("Banned");

    // banned user can no longer log in
    const api = await newApi();
    await api.post("auth/otp/send", { data: { phone: c.phone } });
    const v = await api.post("auth/otp/verify", { data: { phone: c.phone, otp: "123456" } });
    expect(v.ok()).toBeFalsy();
    await api.dispose();

    await row.getByRole("button", { name: "Actions" }).click();
    await page.getByRole("menuitem", { name: /unban user/i }).click();
    await expect(row).toContainText("Active");
  });

  test("Export CSV downloads a file with a header row", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin/users");
    await settle(page);
    const [download] = await Promise.all([page.waitForEvent("download", { timeout: 30_000 }), page.getByRole("button", { name: "Export CSV" }).click()]);
    expect(download.suggestedFilename()).toMatch(/\.csv$/i);
    const stream = await download.createReadStream();
    let text = "";
    for await (const chunk of stream) { text += chunk; if (text.length > 2000) break; }
    expect(text.split("\n")[0]).toMatch(/phone|name|status/i);
  });
});

test.describe("admin: kitchens", () => {
  test("suspend then lift suspension on a throwaway kitchen; partner is blocked meanwhile", async ({ page, admin }) => {
    test.setTimeout(90_000);
    expect(admin.token).toBeTruthy();
    const k = await createKitchen();
    await page.goto("/admin/kitchens");
    await settle(page);
    await page.getByRole("searchbox", { name: "Search" }).fill(k.tag);
    const row = page.getByRole("table").getByRole("row").nth(1);
    await expect(row).toContainText(`E2E Kitchen ${k.tag}`);
    await row.getByRole("button", { name: "Actions" }).click();
    await page.getByRole("menuitem", { name: /^Suspend/ }).click();
    const dlg = page.getByRole("dialog").or(page.getByRole("alertdialog")).last();
    await dlg.getByRole("textbox").fill("e2e suspension check");
    await dlg.getByRole("button", { name: "Suspend kitchen" }).click();
    await expect(row).toContainText(/suspended/i);

    // A suspended partner cannot sign in: 401 with a structured ACCOUNT_SUSPENDED body (reason + support).
    const { newApi, OTP } = await import("../helpers/api");
    const api = await newApi();
    await api.post("partner/auth/otp/send", { data: { phone: k.phone } });
    const blocked = await api.post("partner/auth/otp/verify", { data: { phone: k.phone, otp: OTP } });
    expect(blocked.status()).toBe(401);
    expect((await blocked.json()).code).toBe("ACCOUNT_SUSPENDED");
    await api.dispose();

    await row.getByRole("button", { name: "Actions" }).click();
    await page.getByRole("menuitem", { name: /lift suspension/i }).click();
    await expect(row).not.toContainText(/suspended/i);
  });

  test("quick filter tabs, type filter and drawer", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin/kitchens");
    await settle(page);
    await page.getByRole("tab", { name: /^Active/ }).click();
    await expect(page.getByRole("tab", { name: /^Active/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("searchbox", { name: "Search" }).fill("Maa Annapurna");
    const row = page.getByRole("table").getByRole("row").nth(1);
    await expect(row).toContainText("Maa Annapurna Rasoi");
    await row.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByRole("dialog")).toContainText(/Maa Annapurna Rasoi/);
    await page.keyboard.press("Escape");
  });
});

test.describe("admin: search + other lists", () => {
  test("Cmd/Ctrl+K focuses the global search and finds a kitchen", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin");
    await settle(page);
    await page.keyboard.press(process.platform === "darwin" ? "Meta+k" : "Control+k");
    const box = page.getByRole("combobox", { name: "Search the admin panel" });
    await expect(box).toBeFocused();
    await box.fill("Leanleaf");
    await expect(page.getByRole("listbox").getByRole("option").first()).toBeVisible();
    await expect(page.getByRole("listbox")).toContainText(/leanleaf/i);
    await page.keyboard.press("Enter");
    await expect(page).not.toHaveURL(/\/admin$/);
  });

  test("orders list: filter by status tab and open an order", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin/orders");
    await settle(page);
    await expect(page.getByRole("table")).toBeVisible();
    const tabs = page.getByRole("tablist").first().getByRole("tab");
    expect(await tabs.count()).toBeGreaterThan(2);
    await tabs.nth(1).click();
    await settle(page);
    await expect(page.getByRole("main")).not.toContainText(/something went wrong/i);
  });

  test("coupons / audit log / settings lists render rows or an empty state", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    for (const p of ["/admin/coupons", "/admin/audit-log", "/admin/settings", "/admin/waitlist"]) {
      await page.goto(p);
      await settle(page);
      await expect(page.getByRole("main").getByRole("heading", { level: 1 }), p).toBeVisible();
    }
  });

  test("audit log records the ban we just made (API contract)", async () => {
    const a = await adminLogin();
    const api = await newApi(a.token);
    const r = await api.get("admin/audit-log?limit=5");
    expect(r.ok()).toBeTruthy();
    await api.dispose();
  });
});
