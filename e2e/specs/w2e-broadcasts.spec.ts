import { test, expect, findHorizontalOverflow, prepareContext, seedAdmin, settle } from "../fixtures";
import { adminLogin, customerLogin, newApi, uniquePhone } from "../helpers/api";

/**
 * Push + broadcasts (W2E): the owner composes a broadcast in /admin/broadcasts, customers see it in /notifications.
 * Push itself is not exercised here (no FCM credentials in tests; the backend suite covers it with a fake transport).
 */
const city = () => `E2ECity${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;

async function setCity(token: string, name: string) {
  const api = await newApi(token);
  const r = await api.patch("customer/profile/location", { data: { latitude: 26.9, longitude: 75.8, city: name } });
  expect(r.ok(), await r.text()).toBeTruthy();
  await api.dispose();
}

async function adminPage(browser: import("@playwright/test").Browser) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await prepareContext(ctx);
  await seedAdmin(ctx, await adminLogin());
  const page = await ctx.newPage();
  return { ctx, page };
}

test.describe("admin: Broadcasts", () => {
  // The backend caps broadcasts per 24 h (BROADCAST_MAX_PER_DAY, default 10). This suite sends ~5 per run, so on a backend
  // with the default cap and recent history it skips instead of failing. Start the test backend with BROADCAST_MAX_PER_DAY=1000.
  test.beforeAll(async () => {
    const a = await adminLogin();
    const api = await newApi(a.token);
    const res = await api.get("admin/broadcasts?limit=1");
    const summary = (await res.json()).data?.summary as { usedLast24h: number; dailyLimit: number } | undefined;
    await api.dispose();
    test.skip(!!summary && summary.dailyLimit - summary.usedLast24h < 6, "daily broadcast cap nearly reached: restart the backend with BROADCAST_MAX_PER_DAY=1000");
  });

  test("nav entry, validation and an empty audience cannot be sent @smoke", async ({ browser }) => {
    const { ctx, page } = await adminPage(browser);
    await page.goto("/admin/broadcasts");
    await expect(page.getByRole("heading", { name: "Broadcasts", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: /Broadcasts/ }).first()).toBeVisible();
    // City segment with a city nobody lives in -> zero reach, send disabled
    await page.getByLabel("Which customers").selectOption("CITY");
    await page.getByLabel("City", { exact: true }).fill("Nowhereville-zzz");
    await expect(page.getByTestId("audience-preview")).toContainText("0", { timeout: 15_000 });
    await expect(page.getByText("No one matches this audience yet.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Send broadcast" })).toBeDisabled();
    // Empty message shows field errors (use a real audience first)
    await page.getByLabel("Which customers").selectOption("ALL");
    await expect(page.getByRole("button", { name: "Send broadcast" })).toBeEnabled({ timeout: 15_000 });
    await page.getByRole("button", { name: "Send broadcast" }).click();
    await expect(page.getByText("Add a title (2-65 characters)")).toBeVisible();
    await expect(page.getByText("Write a message (2-240 characters)")).toBeVisible();
    await ctx.close();
  });

  test("compose -> live count -> confirm -> customer sees it with a deep link and can mark it read", async ({ browser, page, customer }) => {
    const name = city();
    await setCity(customer.tokens.accessToken, name);
    const { ctx, page: admin } = await adminPage(browser);
    await admin.goto("/admin/broadcasts");
    await admin.getByLabel("Which customers").selectOption("CITY");
    await admin.getByLabel("City", { exact: true }).fill(name);
    await expect(admin.getByTestId("audience-preview")).toContainText("1", { timeout: 15_000 });
    const title = `Weekend offer ${Date.now().toString(36)}`;
    await admin.getByLabel("Title").fill(title);
    await admin.getByLabel("Message").fill("Free dessert with every lunch order this weekend.");
    await admin.getByLabel("When tapped, open").selectOption("/explore");
    await expect(admin.getByText("Opens /explore")).toBeVisible();
    await admin.getByRole("button", { name: "Send broadcast" }).click();
    await expect(admin.getByRole("dialog")).toContainText("1 person");
    await admin.getByRole("button", { name: "Send now" }).click();
    await expect(admin.getByTestId("broadcast-done")).toContainText(/Sent\. 1 in-app/, { timeout: 20_000 });

    // Customer side (web): notification list, Offers tab, deep link, mark read
    await page.goto("/notifications");
    await settle(page);
    await expect(page.getByText(title)).toBeVisible();
    await page.getByRole("tab", { name: /Offers/ }).click().catch(async () => { await page.getByRole("button", { name: /Offers/ }).click(); });
    await expect(page.getByText(title)).toBeVisible();
    await page.getByText(title).click();
    await page.waitForURL(/\/explore/);
    await page.goto("/notifications");
    await settle(page);
    await expect(page.getByRole("img", { name: "Unread" })).toHaveCount(0);

    // History shows the stats
    await admin.goto("/admin/broadcasts?tab=history");
    const row = admin.getByRole("row").filter({ hasText: title });
    await expect(row).toContainText("Sent");
    await row.click();
    await expect(admin.getByRole("dialog")).toContainText("In-app created");
    await ctx.close();
  });

  test("schedule, then send now from History; cancel another; history filters", async ({ browser, customer }) => {
    const name = city();
    await setCity(customer.tokens.accessToken, name);
    const { ctx, page: admin } = await adminPage(browser);
    await admin.goto("/admin/broadcasts");
    await admin.getByLabel("Which customers").selectOption("CITY");
    await admin.getByLabel("City", { exact: true }).fill(name);
    await expect(admin.getByTestId("audience-preview")).toContainText("1", { timeout: 15_000 });
    const mk = async (title: string) => {
      await admin.getByLabel("Title").fill(title);
      await admin.getByLabel("Message").fill("Scheduled announcement for testing.");
      await admin.getByRole("radio", { name: /Schedule for later/ }).click();
      await admin.getByRole("button", { name: "Schedule broadcast" }).click();
      await admin.getByRole("button", { name: "Schedule", exact: true }).click();
      await expect(admin.getByTestId("broadcast-done")).toContainText("Scheduled for", { timeout: 15_000 });
      await admin.getByTestId("broadcast-done").getByRole("button", { name: "Dismiss" }).click();
    };
    const t1 = `Send later ${Date.now().toString(36)}`;
    const t2 = `Cancel me ${Date.now().toString(36)}`;
    await mk(t1);
    await mk(t2);

    await admin.getByRole("tab", { name: /History/ }).click();
    const r1 = admin.getByRole("row").filter({ hasText: t1 });
    await expect(r1).toContainText("Scheduled");
    await r1.getByRole("button", { name: /actions|more/i }).click();
    await admin.getByRole("menuitem", { name: "Send now" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Send now" }).click();
    await expect(admin.getByRole("row").filter({ hasText: t1 })).toContainText("Sent", { timeout: 20_000 });

    const r2 = admin.getByRole("row").filter({ hasText: t2 });
    await r2.getByRole("button", { name: /actions|more/i }).click();
    await admin.getByRole("menuitem", { name: "Cancel" }).click();
    await admin.getByRole("dialog").getByRole("button", { name: "Cancel broadcast" }).click();
    await expect(admin.getByRole("row").filter({ hasText: t2 })).toContainText("Cancelled", { timeout: 20_000 });
    await expect(admin.getByTestId("broadcast-summary")).toContainText("daily broadcasts used");
    // Status filter narrows the list and is kept in the URL
    await admin.getByLabel("Status", { exact: true }).selectOption("CANCELLED");
    await expect(admin).toHaveURL(/status=CANCELLED/);
    await expect(admin.getByRole("row").filter({ hasText: t2 })).toBeVisible();
    await expect(admin.getByRole("row").filter({ hasText: t1 })).toHaveCount(0);
    await ctx.close();
  });

  test("test-send reaches one account and says what happened", async ({ browser, page, customer }) => {
    const { ctx, page: admin } = await adminPage(browser);
    await admin.goto("/admin/broadcasts");
    await admin.getByLabel("Title").fill("Test ping");
    await admin.getByLabel("Message").fill("Just checking the plumbing.");
    await admin.getByLabel("Phone number of your test account").fill(customer.phone);
    await admin.getByRole("button", { name: "Send test" }).click();
    await expect(admin.getByTestId("test-note")).toContainText(/notification list/, { timeout: 15_000 });
    await page.goto("/notifications");
    await settle(page);
    await expect(page.getByText("[Test] Test ping")).toBeVisible();
    await ctx.close();
  });

  test("no horizontal overflow at 375 / 768 / 1280 (compose and history)", async ({ browser }) => {
    const { ctx, page } = await adminPage(browser);
    for (const [w, h] of [[375, 812], [768, 1024], [1280, 800]] as const) {
      await page.setViewportSize({ width: w, height: h });
      for (const path of ["/admin/broadcasts", "/admin/broadcasts?tab=history"]) {
        await page.goto(path);
        await settle(page);
        await expect(page.getByRole("heading", { name: "Broadcasts", level: 1 })).toBeVisible();
        expect(await findHorizontalOverflow(page), `${path} @${w}`).toEqual([]);
      }
    }
    await ctx.close();
  });
});

test.describe("customer: broadcast notifications", () => {
  test("a broadcast deep link that is not a same-site path is never followed", async ({ page, customer }) => {
    // Simulate a hostile payload at the network layer: the page must treat it as "no link".
    await page.route(/\/customer\/notifications(\?.*)?$/, async (route) => {
      const alt = process.env.E2E_API_URL?.match(/localhost:(\d+)\//)?.[1] ?? "4021";
      const res = await route.fetch({ url: route.request().url().replace("localhost:4021", `localhost:${alt}`) });
      const body = await res.json();
      body.data.items = [{ id: "broadcast:x1", category: "BROADCAST", title: "Evil link", body: "do not follow", data: { deepLink: "https://evil.example/phish" }, isRead: false, createdAt: new Date().toISOString() }];
      body.data.meta = { page: 1, limit: 20, total: 1, totalPages: 1, hasNextPage: false };
      await route.fulfill({ response: res, json: body });
    });
    await page.route(/\/customer\/notifications\/broadcast(:|%3A)x1\/read/, (r) => r.fulfill({ json: { success: true, statusCode: 200, data: { notificationId: "broadcast:x1", category: "BROADCAST", readAt: new Date().toISOString(), unreadCount: 0, categoryUnreadCount: 0, unreadByCategory: { ORDER: 0, SUBSCRIPTION: 0, WALLET: 0, BROADCAST: 0 } } } }));
    await page.goto("/notifications");
    await settle(page);
    await page.getByText("Evil link").click();
    await page.waitForTimeout(500);
    expect(new URL(page.url()).pathname).toBe("/notifications");
    void customer;
  });
});
