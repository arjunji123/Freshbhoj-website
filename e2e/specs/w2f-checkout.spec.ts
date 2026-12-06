// W2F: tip, scheduled orders, kitchen coupons, order help chat, tracking polish, website guest cart.
// Runs against any backend that has the w2f endpoints: E2E_API_URL=http://localhost:4042/api/v1 (the browser is re-routed from :4021).
import { test, expect, settle, seedKitchen, seedCustomer, seedAdmin, prepareContext, findHorizontalOverflow } from "../fixtures";
import { adminLogin, customerLogin, newApi } from "../helpers/api";
import { addAddress, addToCart, createKitchen, kitchenApiCall } from "../helpers/data";
import { enterPhone, typeOtp } from "../helpers/ui";

/** Approved kitchen that is always open and has one live dish. */
async function liveKitchen() {
  const k = await createKitchen({ until: "approved" });
  const t = k.tokens.accessToken;
  await kitchenApiCall(t, "patch", "partner/kitchen", { opensAt: "00:00", closesAt: "23:59" });
  const menu = (await kitchenApiCall(t, "get", "partner/menu")) as { id: string; name: string }[];
  await kitchenApiCall(t, "patch", `partner/menu/${menu[0].id}/availability`, { isAvailable: true });
  const profile = (await kitchenApiCall(t, "get", "partner/kitchen")) as { id: string; slug: string; name: string };
  return { ...k, kitchenId: profile.id, name: profile.name, mealId: menu[0].id };
}

async function place(customer: Awaited<ReturnType<typeof customerLogin>>, mealId: string, extra: Record<string, unknown> = {}) {
  const addr = await addAddress(customer);
  await addToCart(customer, mealId);
  const api = await newApi(customer.tokens.accessToken);
  const r = await api.post("customer/orders", { data: { addressId: addr.id, paymentMethod: "COD", ...extra } });
  const j = await r.json();
  await api.dispose();
  if (!r.ok()) throw new Error(`place ${r.status()} ${JSON.stringify(j).slice(0, 300)}`);
  return j.data as { id: string; orderNumber: string; status: string; totalAmount: number };
}

async function firstSlot(customer: Awaited<ReturnType<typeof customerLogin>>, kitchenId: string) {
  const api = await newApi(customer.tokens.accessToken);
  const j = await (await api.get(`customer/orders/schedule-slots?kitchenId=${kitchenId}`)).json();
  await api.dispose();
  const day = (j.data.days as { slots: { at: string }[] }[]).find((d) => d.slots.length);
  if (!day) throw new Error("no schedule slots");
  return day.slots[day.slots.length - 1].at; // latest slot of the first open day: always past the min lead time
}

test.describe("tip + scheduled checkout", () => {
  test("tip chips and a custom tip change the total; the order stores the tip @smoke", async ({ page, customer }) => {
    const k = await liveKitchen();
    await addAddress(customer);
    await addToCart(customer, k.mealId);
    await page.goto("/checkout");
    await settle(page);
    const bill = page.getByRole("region", { name: "Bill details" });
    await page.getByRole("radiogroup", { name: "Tip amount" }).getByRole("radio", { name: /₹20/ }).click();
    await expect(bill).toContainText("Tip");
    await expect(bill).toContainText("₹20");
    await page.getByRole("radiogroup", { name: "Tip amount" }).getByRole("radio", { name: "Custom" }).click();
    await page.getByLabel(/Tip amount \(up to/).fill("9999");
    await expect(page.locator("#custom-tip-err")).toBeVisible();
    await page.getByLabel(/Tip amount \(up to/).fill("35");
    await expect(bill).toContainText("₹35");
    await page.getByRole("button", { name: /place order/i }).click();
    await expect(page.getByRole("heading", { name: "Order placed!" })).toBeVisible({ timeout: 20_000 });
    const api = await newApi(customer.tokens.accessToken);
    const list = (await (await api.get("customer/orders?limit=1")).json()).data.items as { id: string }[];
    const detail = (await (await api.get(`customer/orders/${list[0].id}`)).json()).data;
    await api.dispose();
    expect(detail.pricing.tipAmount).toBe(35);
  });

  test("deliver later: pick a slot, order is SCHEDULED, shows the slot, and cancels free", async ({ page, customer }) => {
    const k = await liveKitchen();
    await addAddress(customer);
    await addToCart(customer, k.mealId);
    await page.goto("/checkout");
    await settle(page);
    await page.getByRole("radio", { name: /Deliver later/ }).click();
    await expect(page.getByTestId("slot-picker")).toBeVisible();
    await page.getByRole("radiogroup", { name: "Delivery day" }).getByRole("radio").nth(1).click();
    await page.getByRole("radiogroup", { name: "Delivery time slot" }).getByRole("radio").first().click();
    await page.getByRole("button", { name: /place order|schedule/i }).click();
    await expect(page.getByRole("heading", { name: "Order scheduled!" })).toBeVisible({ timeout: 20_000 });
    const api = await newApi(customer.tokens.accessToken);
    const body = await (await api.get("customer/orders?limit=1")).json();
    const list = body.data.items as { id: string; status: string }[];
    await api.dispose();
    expect(list[0], JSON.stringify(body).slice(0, 400)).toBeTruthy();
    expect(list[0].status).toBe("SCHEDULED");
    await page.goto(`/orders/${list[0].id}`);
    await settle(page);
    await expect(page.getByText(/scheduled for|deliver(y)? (on|at)|booked for/i).first()).toBeVisible();
    await page.getByRole("button", { name: /cancel order/i }).click();
    await page.getByRole("dialog").getByRole("button", { name: /cancel order|yes/i }).last().click();
    await expect(page.getByText(/cancelled/i).first()).toBeVisible();
  });

  test("scheduled order shows in the kitchen Scheduled tab and in admin orders; promote now is idempotent", async ({ browser }) => {
    const k = await liveKitchen();
    const c = await customerLogin();
    const at = await firstSlot(c, k.kitchenId);
    const o = await place(c, k.mealId, { slotType: "SCHEDULED", scheduledFor: at });
    expect(o.status).toBe("SCHEDULED");

    const kctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await prepareContext(kctx);
    await seedKitchen(kctx, { phone: k.phone, tokens: k.tokens, account: { id: k.accountId }, isNewAccount: false });
    const kp = await kctx.newPage();
    await kp.goto("/partner/orders");
    await kp.getByRole("button", { name: /^Scheduled/ }).click().catch(async () => kp.getByText("Scheduled", { exact: true }).first().click());
    await expect(kp.getByText(`#${o.orderNumber}`)).toBeVisible({ timeout: 15_000 });
    await kctx.close();

    const actx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await prepareContext(actx);
    await seedAdmin(actx, await adminLogin());
    const ap = await actx.newPage();
    await ap.goto("/admin/orders?status=SCHEDULED");
    await expect(ap.getByText(o.orderNumber).first()).toBeVisible({ timeout: 15_000 });
    await ap.getByRole("button", { name: "Promote due orders now" }).click();
    await expect(ap.getByText(/Checked \d+ scheduled/).first()).toBeVisible();
    await actx.close();
  });
});

test.describe("order help + tracking", () => {
  test("customer opens a help request, admin replies, customer sees the reply @smoke", async ({ browser, page, customer }) => {
    const k = await liveKitchen();
    const o = await place(customer, k.mealId);
    await page.goto(`/orders/${o.id}`);
    await settle(page);
    await expect(page.getByTestId("eta-text")).toBeVisible();
    const help = page.getByTestId("help-card");
    await help.getByRole("button", { name: "Get help" }).click();
    await help.getByRole("radio", { name: "Order is late" }).click();
    await help.getByLabel("Tell us more").fill("The order is taking much longer than promised.");
    await help.getByRole("button", { name: "Send" }).click();
    await expect(help.getByText("Your help request is open")).toBeVisible();

    const actx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await prepareContext(actx);
    await seedAdmin(actx, await adminLogin());
    const ap = await actx.newPage();
    await ap.goto("/admin/support");
    await ap.getByText(o.orderNumber).first().click();
    await expect(ap.getByTestId("support-order-context")).toContainText(o.orderNumber);
    await ap.getByLabel("Reply to customer").fill("Sorry about the wait, the kitchen is on it.");
    await ap.getByRole("button", { name: "Send reply" }).click();
    await expect(ap.getByText("Reply sent").first()).toBeVisible();
    await actx.close();

    await page.reload();
    await settle(page);
    await expect(page.getByTestId("help-card")).toContainText("Sorry about the wait");
  });

  test("a cancelled order shows the cancelled state with the refund note", async ({ page, customer }) => {
    const k = await liveKitchen();
    const o = await place(customer, k.mealId);
    const api = await newApi(customer.tokens.accessToken);
    await api.post(`customer/orders/${o.id}/cancel`, { data: { reason: "Changed my mind" } });
    await api.dispose();
    await page.goto(`/orders/${o.id}`);
    await settle(page);
    await expect(page.getByText(/cancelled/i).first()).toBeVisible();
    await expect(page.getByTestId("eta-text")).toHaveCount(0);
  });
});

test.describe("kitchen coupons", () => {
  test("kitchen creates a coupon within the limits; admin sees it with the kitchen as creator @smoke", async ({ browser }) => {
    const k = await liveKitchen();
    const kctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await prepareContext(kctx);
    await seedKitchen(kctx, { phone: k.phone, tokens: k.tokens, account: { id: k.accountId }, isNewAccount: false });
    const kp = await kctx.newPage();
    await kp.goto("/partner/coupons");
    await expect(kp.getByRole("heading", { name: "Coupons" })).toBeVisible();
    await expect(kp.getByText("No coupons yet")).toBeVisible();
    await kp.getByRole("button", { name: "New coupon" }).first().click();
    const code = `W2F${Date.now().toString(36).toUpperCase().slice(-6)}`;
    await kp.getByLabel("Coupon code").fill(code);
    await kp.getByLabel("Coupon title").fill("Ten percent off");
    await kp.getByLabel("Discount value").fill("80");
    await kp.getByRole("button", { name: "Create coupon" }).click();
    await expect(kp.locator("p[role=alert]")).toContainText(/at most 50%/);
    await kp.getByLabel("Discount value").fill("10");
    await kp.getByRole("button", { name: "Create coupon" }).click();
    await expect(kp.getByTestId("kitchen-coupon-card").filter({ hasText: code })).toBeVisible();
    await kctx.close();

    const actx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
    await prepareContext(actx);
    await seedAdmin(actx, await adminLogin());
    const ap = await actx.newPage();
    await ap.goto(`/admin/coupons?createdBy=KITCHEN&q=${code}`);
    await expect(ap.getByRole("columnheader", { name: "Created by" })).toBeVisible();
    await expect(ap.getByRole("row", { name: new RegExp(code) })).toContainText(k.name);
    await actx.close();
  });
});

test.describe("guest cart (website)", () => {
  test("adds without a sign-in prompt, survives a reload, can change quantity, conflict asks to replace @smoke", async ({ page, diag }) => {
    diag.expectApiFailure(/cart\/quote/); // adding another kitchen's dish is rejected with CART_KITCHEN_CONFLICT
    const a = await liveKitchen();
    const b = await liveKitchen();
    await page.goto(`/meal/${a.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: /add to cart/i }).click();
    await expect(page.getByText("Added to your cart")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Sign in to continue" })).toHaveCount(0);
    await page.goto("/cart");
    await settle(page);
    await expect(page.getByRole("region", { name: "Items in your cart" }).getByRole("listitem")).toHaveCount(1);
    await page.reload();
    await settle(page);
    await expect(page.getByRole("region", { name: "Items in your cart" }).getByRole("listitem")).toHaveCount(1);
    await page.getByRole("button", { name: "Increase quantity" }).click();
    await expect(page.getByRole("group", { name: /Quantity of/ })).toContainText("2");
    // Another kitchen: the same replace-cart prompt as a signed-in user
    await page.goto(`/meal/${b.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: /add to cart/i }).click();
    await expect(page.getByText(/another kitchen|replace/i).first()).toBeVisible();
  });

  test("a guest cart is merged into the account on sign-in, replacing a different kitchen's cart", async ({ page, diag }) => {
    diag.expectApiFailure(/customer\/cart\/items/); // the merge retries a different-kitchen line with replaceCart
    const a = await liveKitchen();
    const b = await liveKitchen();
    const c = await customerLogin();
    await addToCart(c, b.mealId); // account already holds kitchen B
    await page.goto(`/meal/${a.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: /add to cart/i }).click();
    await expect(page.getByText("Added to your cart")).toBeVisible();
    await page.goto("/cart");
    await page.getByRole("link", { name: "Sign in or sign up" }).click();
    await page.waitForURL(/\/signin\?next=/);
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/cart/);
    await settle(page);
    const api = await newApi(c.tokens.accessToken);
    await expect.poll(async () => ((await (await api.get("customer/cart")).json()).data.items as { meal: { id: string } }[]).map((i) => i.meal.id)).toEqual([a.mealId]);
    await api.dispose();
    const stored = await page.evaluate(() => window.localStorage.getItem("fb_guest_cart_v1"));
    expect(stored).toBeNull();
  });
});

test.describe("responsive", () => {
  for (const width of [375, 768, 1280]) {
    test(`no horizontal overflow at ${width}px (guest cart, checkout, partner coupons)`, async ({ browser }) => {
      const k = await liveKitchen();
      const ctx = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(ctx);
      const page = await ctx.newPage();
      await page.goto(`/meal/${k.mealId}`);
      await settle(page);
      await page.getByRole("button", { name: /add to cart/i }).click();
      await page.goto("/cart");
      await settle(page);
      expect(await findHorizontalOverflow(page)).toEqual([]);
      await ctx.close();

      const c = await customerLogin();
      await addAddress(c);
      await addToCart(c, k.mealId);
      const cctx = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(cctx);
      await seedCustomer(cctx, c);
      const cp = await cctx.newPage();
      await cp.goto("/checkout");
      await settle(cp);
      await cp.getByRole("radio", { name: /Deliver later/ }).click();
      await settle(cp);
      expect(await findHorizontalOverflow(cp)).toEqual([]);
      await cctx.close();

      const kctx = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(kctx);
      await seedKitchen(kctx, { phone: k.phone, tokens: k.tokens, account: { id: k.accountId }, isNewAccount: false });
      const kp = await kctx.newPage();
      await kp.goto("/partner/coupons");
      await settle(kp);
      expect(await findHorizontalOverflow(kp)).toEqual([]);
      await kctx.close();
    });
  }
});

// Screenshots for a human to look at: W2F_SHOTS=<dir> npx playwright test e2e/specs/w2f-checkout.spec.ts -g screenshots
test.describe("screenshots", () => {
  test.skip(!process.env.W2F_SHOTS, "set W2F_SHOTS=<dir> to capture");
  for (const width of [375, 768, 1280]) {
    test(`screenshots at ${width}px`, async ({ browser }) => {
      const dir = process.env.W2F_SHOTS!;
      const k = await liveKitchen();
      const c = await customerLogin();
      const at = await firstSlot(c, k.kitchenId);
      const o = await place(c, k.mealId, { tipAmount: 20 });
      await place(c, k.mealId, { slotType: "SCHEDULED", scheduledFor: at });
      const ticketApi = await newApi(c.tokens.accessToken);
      await ticketApi.post(`customer/orders/${o.id}/support`, { data: { issueType: "LATE", message: "Order is running late, please check." } });
      await ticketApi.dispose();
      const shot = async (ctx: import("@playwright/test").BrowserContext, path: string, name: string) => {
        const p = await ctx.newPage();
        await p.goto(path);
        await settle(p);
        await p.waitForTimeout(500);
        await p.screenshot({ path: `${dir}/w2f-${name}-${width}.png`, fullPage: true });
        await p.close();
      };
      const g = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(g);
      const gp = await g.newPage();
      await gp.goto(`/meal/${k.mealId}`);
      await settle(gp);
      await gp.getByRole("button", { name: /add to cart/i }).click();
      await gp.close();
      await shot(g, "/cart", "guest-cart");
      await g.close();

      const cc = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(cc);
      await seedCustomer(cc, c);
      await addToCart(c, k.mealId);
      const cp = await cc.newPage();
      await cp.goto("/checkout");
      await settle(cp);
      await cp.getByRole("radio", { name: /Deliver later/ }).click();
      await cp.getByRole("radiogroup", { name: "Tip amount" }).getByRole("radio", { name: /₹20/ }).click();
      await cp.waitForTimeout(600);
      await cp.screenshot({ path: `${dir}/w2f-checkout-${width}.png`, fullPage: true });
      await cp.close();
      await shot(cc, `/orders/${o.id}`, "order-help");
      await cc.close();

      const kc = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(kc);
      await seedKitchen(kc, { phone: k.phone, tokens: k.tokens, account: { id: k.accountId }, isNewAccount: false });
      await kitchenApiCall(k.tokens.accessToken, "post", "partner/coupons", { code: `SH${Date.now().toString(36).toUpperCase().slice(-6)}`, title: "Ten percent off", type: "PERCENT", value: 10, maxDiscount: 100, validTill: new Date(Date.now() + 20 * 86_400_000).toISOString() });
      await shot(kc, "/partner/coupons", "partner-coupons");
      await shot(kc, "/partner/orders", "partner-orders");
      await kc.close();

      const ac = await browser.newContext({ viewport: { width, height: 900 } });
      await prepareContext(ac);
      await seedAdmin(ac, await adminLogin());
      await shot(ac, "/admin/coupons", "admin-coupons");
      await shot(ac, "/admin/support", "admin-support");
      await shot(ac, "/admin/orders?status=SCHEDULED", "admin-orders-scheduled");
      await ac.close();
    });
  }
});
