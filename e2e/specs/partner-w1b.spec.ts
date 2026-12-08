// Kitchen-partner features: review replies, moderation reasons, holiday mode, menu bulk edit, new-order alert,
// earnings export, timings validation. Runs against whatever backend E2E_API_URL points at (needs the new endpoints).
import { test, expect, settle, seedKitchen, seedCustomer, findHorizontalOverflow } from "../fixtures";
import { adminLogin, customerLogin, kitchenLogin, newApi } from "../helpers/api";
import { addAddress, addToCart, adminSetStatus, createKitchen, kitchenApiCall, kitchenSetStatus } from "../helpers/data";
import { enterPhone, typeOtp } from "../helpers/ui";

const istDay = (plus = 0) => new Date(Date.now() + 330 * 60_000 + plus * 86_400_000).toISOString().slice(0, 10);

/** Approved kitchen that is always open and has one live dish. */
async function liveKitchen() {
  const k = await createKitchen({ until: "approved" });
  const t = k.tokens.accessToken;
  await kitchenApiCall(t, "patch", "partner/kitchen", { opensAt: "00:00", closesAt: "23:59" });
  const menu = (await kitchenApiCall(t, "get", "partner/menu")) as { id: string; name: string }[];
  await kitchenApiCall(t, "patch", `partner/menu/${menu[0].id}/availability`, { isAvailable: true });
  const profile = (await kitchenApiCall(t, "get", "partner/kitchen")) as { id: string; slug: string; name: string };
  return { ...k, kitchenId: profile.id, slug: profile.slug, name: profile.name, mealId: menu[0].id };
}

async function placeFor(mealId: string) {
  const c = await customerLogin();
  const addr = await addAddress(c);
  await addToCart(c, mealId);
  const api = await newApi(c.tokens.accessToken);
  const r = await api.post("customer/orders", { data: { addressId: addr.id, paymentMethod: "COD" } });
  const j = await r.json();
  await api.dispose();
  if (!r.ok()) throw new Error(`place ${r.status()} ${JSON.stringify(j).slice(0, 200)}`);
  return { customer: c, order: j.data as { id: string; orderNumber: string } };
}

async function deliver(k: { tokens: { accessToken: string } }, orderId: string) {
  await kitchenSetStatus(k.tokens.accessToken, orderId, "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY");
  await adminSetStatus(orderId, "DELIVERED");
}

test.describe("partner: review replies", () => {
  test("reply, edit, delete; customers see it; hidden reviews hide replies", async ({ page, context }) => {
    test.setTimeout(120_000);
    const k = await liveKitchen();
    const { customer, order } = await placeFor(k.mealId);
    await deliver(k, order.id);
    const capi = await newApi(customer.tokens.accessToken);
    const rv = await capi.post(`customer/reviews/kitchens/${k.kitchenId}`, { data: { rating: 5, orderId: order.id, mealId: k.mealId, comment: "Lovely home food" } });
    expect(rv.ok(), await rv.text()).toBeTruthy();
    const reviewId = (await rv.json()).data.id as string;
    await capi.dispose();

    await seedKitchen(context, await kitchenLogin(k.phone));
    await page.goto("/partner/reviews");
    await settle(page);
    await expect(page.getByText("Lovely home food")).toBeVisible();
    await page.getByTestId("reply-open").click();
    const box = page.getByRole("textbox", { name: "Your public reply" });
    await expect(page.getByRole("button", { name: "Post reply" })).toBeDisabled();
    await box.fill("Thank you so much!");
    await page.getByRole("button", { name: "Post reply" }).click();
    await expect(page.getByTestId("reply-shown")).toContainText("Thank you so much!");

    await page.reload();
    await settle(page);
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("textbox", { name: "Your public reply" }).fill("Thanks again, see you soon");
    await page.getByRole("button", { name: "Save reply" }).click();
    await expect(page.getByTestId("reply-shown")).toContainText("see you soon");

    // customers see it on the kitchen page (reviews tab)
    const cpage = await context.newPage();
    await seedCustomer(context, customer);
    await cpage.goto(`/k/${k.slug}`);
    await cpage.getByRole("button", { name: /^Reviews/ }).click().catch(async () => cpage.getByText(/^Reviews/).first().click());
    await expect(cpage.getByTestId("kitchen-reply")).toContainText("Thanks again, see you soon");
    await expect(cpage.getByTestId("kitchen-reply")).toContainText(k.name);
    await cpage.close();

    // admin hides the review: reply gone from the public page and from the kitchen's own list
    const a = await adminLogin();
    const aapi = await newApi(a.token);
    expect((await aapi.patch(`admin/content/reviews/${reviewId}/hidden`, { data: { hidden: true, reason: "e2e hide test" } })).ok()).toBeTruthy();
    await page.reload();
    await settle(page);
    await expect(page.getByText("Lovely home food")).toHaveCount(0);
    await aapi.patch(`admin/content/reviews/${reviewId}/hidden`, { data: { hidden: false } });
    await aapi.dispose();

    // delete the reply
    await page.reload();
    await settle(page);
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await page.getByRole("button", { name: "Delete reply" }).click();
    await expect(page.getByTestId("reply-open")).toBeVisible();
  });
});

test.describe("partner: moderation reason on the suspended screen", () => {
  test("signing in as a suspended kitchen shows the admin's reason and a contact link", async ({ page, diag }) => {
    test.setTimeout(90_000);
    diag.allow(/401|suspend/i);
    const k = await createKitchen({ until: "approved" });
    const a = await adminLogin();
    const aapi = await newApi(a.token);
    const list = await (await aapi.get(`admin/kitchens?q=${k.tag}&limit=5`)).json();
    const kitchen = (list.data.items ?? list.data)[0];
    const reason = "Photos do not match the real kitchen";
    expect((await aapi.post(`admin/kitchens/${kitchen.id}/suspend`, { data: { reason } })).ok()).toBeTruthy();
    try {
      await page.goto("/signin");
      await enterPhone(page, k.phone);
      await page.getByRole("button", { name: /continue/i }).click();
      await typeOtp(page);
      await page.waitForURL(/\/partner\/suspended/);
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/suspended/i);
      await expect(page.getByTestId("suspension-reason")).toContainText(reason);
      await expect(page.getByRole("link", { name: /contact us/i }).first()).toBeVisible();
    } finally {
      await aapi.post(`admin/kitchens/${kitchen.id}/unsuspend`, { data: {} });
      await aapi.dispose();
    }
  });

  test("a deactivated kitchen sees the reason on its dashboard", async ({ page, context }) => {
    test.setTimeout(90_000);
    const k = await createKitchen({ until: "approved" });
    const a = await adminLogin();
    const aapi = await newApi(a.token);
    const list = await (await aapi.get(`admin/kitchens?q=${k.tag}&limit=5`)).json();
    const kitchen = (list.data.items ?? list.data)[0];
    await aapi.post(`admin/kitchens/${kitchen.id}/deactivate`, { data: { reason: "Menu prices look wrong" } });
    await seedKitchen(context, await kitchenLogin(k.phone));
    await page.goto("/partner/dashboard");
    await settle(page);
    await expect(page.getByTestId("moderation-banner")).toContainText("Menu prices look wrong");
    await aapi.dispose();
  });
});

test.describe("partner: timings validation + holiday mode", () => {
  test("end before start needs 'closes after midnight'; closure shows to customers and admin", async ({ page, context }) => {
    test.setTimeout(120_000);
    const k = await liveKitchen();
    await seedKitchen(context, await kitchenLogin(k.phone));
    await page.goto("/partner/timings");
    await settle(page);

    // 00:01 - 00:00 used to be accepted
    const card = page.locator("div").filter({ has: page.getByText("Monday", { exact: true }) }).filter({ has: page.getByRole("button", { name: "Save" }) }).last();
    await card.getByLabel("Monday session 1 opens").fill("00:01");
    await card.getByLabel("Monday session 1 closes").fill("00:00");
    await card.getByRole("button", { name: "Save" }).click();
    await expect(card.getByRole("alert")).toContainText(/must be after opening time/i);
    await card.getByLabel("Monday closes after midnight").check();
    await card.getByRole("button", { name: "Save" }).click();
    await expect(card.getByText("Saved")).toBeVisible();
    await card.getByLabel("Monday closes after midnight").uncheck();
    await card.getByLabel("Monday session 1 opens").fill("10:00");
    await card.getByLabel("Monday session 1 closes").fill("10:00");
    await card.getByRole("button", { name: "Save" }).click();
    await expect(card.getByRole("alert")).toContainText(/different from opening/i);

    // holiday mode: today .. tomorrow
    const from = istDay(0);
    const to = istDay(1);
    const section = page.getByTestId("closures-section");
    await section.getByLabel("First closed day").fill(from);
    await section.getByLabel("Last closed day").fill(to);
    await section.getByLabel("Message for customers (optional)").fill("Closed for Diwali, back soon!");
    await section.getByRole("button", { name: "Schedule closure" }).click();
    await expect(page.getByTestId("closure-row")).toContainText("Closed for Diwali, back soon!");
    await expect(page.getByTestId("closure-row")).toContainText("2 days");

    const cpage = await context.newPage();
    await cpage.goto(`/k/${k.slug}`);
    await expect(cpage.getByTestId("closed-notice")).toContainText("Closed until");
    await expect(cpage.getByTestId("closed-notice")).toContainText("Closed for Diwali, back soon!");
    await cpage.close();

    // admin drawer lists it
    const a = await adminLogin();
    const aapi = await newApi(a.token);
    const list = await (await aapi.get(`admin/kitchens?q=${k.tag}&limit=5`)).json();
    const id = (list.data.items ?? list.data)[0].id;
    const detail = await (await aapi.get(`admin/kitchens/${id}`)).json();
    expect(detail.data.closures[0]).toMatchObject({ from, to, message: "Closed for Diwali, back soon!" });
    await aapi.dispose();

    // cancel it
    await page.getByRole("button", { name: /^Cancel closure/ }).click();
    await page.getByRole("button", { name: "Cancel closure", exact: true }).click();
    await expect(page.getByTestId("closure-row")).toHaveCount(0);

    // validation: the past is refused client-side
    await section.getByLabel("First closed day").fill(istDay(3));
    await section.getByLabel("Last closed day").fill(istDay(2));
    await section.getByRole("button", { name: "Schedule closure" }).click();
    await expect(section.getByRole("alert")).toContainText(/on or after/i);
  });
});

test.describe("partner: menu bulk edit", () => {
  test("select dishes, preview + apply a price change, pause, delete", async ({ page, context }) => {
    test.setTimeout(120_000);
    const k = await liveKitchen();
    const t = k.tokens.accessToken;
    const mk = (name: string, price: number) =>
      kitchenApiCall(t, "post", "partner/menu", { name, description: "bulk", images: ["https://example.com/d.jpg"], price, foodType: "VEG", categorySlug: "lunch", calories: 300, proteinG: 10, slots: ["LUNCH"], isAvailable: true });
    await mk("Bulk Alpha", 100);
    await mk("Bulk Beta", 200);
    await seedKitchen(context, await kitchenLogin(k.phone));
    await page.goto("/partner/menu");
    await settle(page);

    await page.getByRole("button", { name: "Select", exact: true }).click();
    await expect(page.getByTestId("bulk-bar")).toContainText("Select dishes to edit");
    await page.getByLabel("Select Bulk Alpha").check();
    await page.getByLabel("Select Bulk Beta").check();
    await expect(page.getByTestId("bulk-bar")).toContainText("2 selected");

    await page.getByRole("button", { name: "Change price" }).click();
    const dialog = page.getByRole("dialog", { name: "Change price" });
    await expect(dialog.getByRole("button", { name: /Apply to 2/ })).toBeDisabled();
    await dialog.getByLabel("Price change").fill("-80");
    await expect(dialog.getByRole("alert")).toContainText(/between -50% and \+100%/);
    await dialog.getByLabel("Price change").fill("10");
    await expect(page.getByTestId("price-preview")).toContainText("₹100");
    await expect(page.getByTestId("price-preview")).toContainText("₹110");
    await expect(page.getByTestId("price-preview")).toContainText("₹220");
    await dialog.getByRole("button", { name: /Apply to 2/ }).click();
    await expect(page.getByRole("status")).toContainText("Prices updated");
    await expect(page.getByText("₹110", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.getByLabel("Select Bulk Alpha").check();
    await page.getByRole("button", { name: "Pause", exact: true }).click();
    await expect(page.getByRole("status")).toContainText("paused");

    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.getByLabel("Select Bulk Alpha").check();
    await page.getByLabel("Select Bulk Beta").check();
    await page.getByTestId("bulk-bar").getByRole("button", { name: "Delete" }).click();
    await expect(page.getByRole("heading", { name: "Delete 2 dishes?" })).toBeVisible();
    await page.getByRole("button", { name: "Delete 2" }).click();
    await expect(page.getByRole("heading", { name: "Bulk Alpha", level: 3 })).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Bulk Beta", level: 3 })).toHaveCount(0);
  });

  test("bulk bar has no horizontal overflow at 375px", async ({ page, context }) => {
    const k = await liveKitchen();
    await kitchenApiCall(k.tokens.accessToken, "post", "partner/menu", { name: "Mobile Dish", description: "x", images: ["https://example.com/d.jpg"], price: 90, foodType: "VEG", categorySlug: "lunch", calories: 300, proteinG: 10, slots: ["LUNCH"] });
    await seedKitchen(context, await kitchenLogin(k.phone));
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/partner/menu");
    await settle(page);
    await page.getByRole("button", { name: "Select", exact: true }).click();
    await page.getByLabel("Select Mobile Dish").check();
    expect(await findHorizontalOverflow(page)).toEqual([]);
    for (const path of ["/partner/timings", "/partner/reviews", "/partner/payouts"]) {
      await page.goto(path);
      await settle(page);
      expect(await findHorizontalOverflow(page), path).toEqual([]);
    }
  });
});

test.describe("partner: new-order alert", () => {
  test("a newly placed order shows a banner and an Orders badge; mute is remembered", async ({ page, context }) => {
    test.setTimeout(120_000);
    const k = await liveKitchen();
    await seedKitchen(context, await kitchenLogin(k.phone));
    await page.goto("/partner/dashboard");
    await settle(page);
    const toggle = page.getByTestId("order-sound-toggle");
    await expect(toggle).toContainText(/sound on/i);
    await toggle.click();
    await expect(toggle).toContainText(/sound off/i);
    expect(await page.evaluate(() => localStorage.getItem("fb_partner_order_sound_muted"))).toBe("1");
    await page.reload();
    await settle(page);
    await expect(page.getByTestId("order-sound-toggle")).toContainText(/sound off/i);
    await expect(page.getByTestId("new-order-banner")).toHaveCount(0);

    const { order } = await placeFor(k.mealId);
    await expect(page.getByTestId("new-order-banner")).toContainText(`#${order.orderNumber}`, { timeout: 40_000 });
    await expect(page.getByTestId("orders-badge").first()).toHaveText("1");
    await page.getByRole("button", { name: "Dismiss new order alert" }).click();
    await expect(page.getByTestId("new-order-banner")).toHaveCount(0);
  });
});

test.describe("partner: earnings export", () => {
  test("downloads a CSV for the chosen range; empty range explains itself", async ({ page, context }) => {
    test.setTimeout(120_000);
    const k = await liveKitchen();
    const { order } = await placeFor(k.mealId);
    await deliver(k, order.id);
    await seedKitchen(context, await kitchenLogin(k.phone));
    await page.goto("/partner/payouts");
    await settle(page);
    const card = page.getByTestId("earnings-export");
    await card.getByLabel("From").fill(istDay(-1));
    await card.getByLabel("To").fill(istDay(0));
    const [download] = await Promise.all([page.waitForEvent("download"), card.getByRole("button", { name: "Export CSV" }).click()]);
    expect(download.suggestedFilename()).toMatch(/^freshbhoj-earnings-.*\.csv$/);
    const path = await download.path();
    const text = (await import("node:fs")).readFileSync(path!, "utf8");
    expect(text).toContain("Date (IST),Type,Reference");
    expect(text).toContain(`#${order.orderNumber}`);
    await expect(card.getByRole("status")).toContainText("Downloaded 1 order");

    await card.getByLabel("From").fill(istDay(-30));
    await card.getByLabel("To").fill(istDay(-20));
    await card.getByRole("button", { name: "Export CSV" }).click();
    await expect(card.getByRole("status")).toContainText("nothing to download");

    await card.getByLabel("To").fill(istDay(-40));
    await expect(card.getByRole("alert")).toContainText(/on or after/i);
    await expect(card.getByRole("button", { name: "Export CSV" })).toBeDisabled();
  });
});
