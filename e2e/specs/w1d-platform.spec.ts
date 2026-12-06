// Direct uploads, account deletion (web), invoices, GSTIN, weekly payout batches, SEO (JSON-LD + sitemap).
// Needs a backend with the w1d endpoints: run against E2E_API_URL=http://localhost:40xx/api/v1 (browser calls are re-pointed).
import { test, expect, seedCustomer, seedKitchen, seedAdmin, findHorizontalOverflow } from "../fixtures";
import { adminLogin, customerLogin, kitchenLogin, newApi, uniquePhone } from "../helpers/api";
import { addAddress, addToCart, adminSetStatus, createKitchen, kitchenApiCall, kitchenSetStatus } from "../helpers/data";
import { Buffer } from "node:buffer";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const ok = (data: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, statusCode: 200, message: "ok", data }) });

async function deliveredOrder() {
  const k = await createKitchen({ until: "approved" });
  const t = k.tokens.accessToken;
  await kitchenApiCall(t, "patch", "partner/kitchen", { opensAt: "00:00", closesAt: "23:59" });
  const menu = (await kitchenApiCall(t, "get", "partner/menu")) as { id: string }[];
  await kitchenApiCall(t, "patch", `partner/menu/${menu[0].id}/availability`, { isAvailable: true });
  const c = await customerLogin();
  const addr = await addAddress(c);
  await addToCart(c, menu[0].id);
  const api = await newApi(c.tokens.accessToken);
  const r = await api.post("customer/orders", { data: { addressId: addr.id, paymentMethod: "COD" } });
  const j = await r.json();
  await api.dispose();
  if (!r.ok()) throw new Error(`place ${r.status()} ${JSON.stringify(j).slice(0, 200)}`);
  const order = j.data as { id: string; orderNumber: string };
  await kitchenSetStatus(t, order.id, "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY");
  await adminSetStatus(order.id, "DELIVERED");
  return { kitchen: k, customer: c, order };
}

test.describe("account deletion on the website", () => {
  test("footer links to /delete-account @smoke", async ({ page }) => {
    await page.goto("/");
    const link = page.locator('a[href="/delete-account"]').first();
    await link.scrollIntoViewIfNeeded();
    await expect(link).toHaveAttribute("href", "/delete-account");
    await link.click();
    await expect(page).toHaveURL(/\/delete-account$/);
    await expect(page.getByRole("heading", { name: /Delete your/ })).toBeVisible();
  });

  test("a customer can delete their account end to end", async ({ page, diag }) => {
    diag.expectApiFailure(/account-deletion\/confirm/); // the deliberate wrong code
    const phone = uniquePhone();
    const c = await customerLogin(phone);
    await page.goto("/delete-account");
    await page.getByLabel("Mobile number").fill(phone.slice(-10));
    await page.getByRole("button", { name: "Send verification code" }).click();
    await page.getByLabel("Verification code").fill("000000");
    await page.getByRole("button", { name: "Permanently delete my account" }).click();
    await expect(page.getByText(/Invalid code/)).toBeVisible();
    await page.getByLabel("Verification code").fill("123456");
    await page.getByRole("button", { name: "Permanently delete my account" }).click();
    await expect(page.getByRole("heading", { name: "Your account has been deleted" })).toBeVisible();
    const api = await newApi(c.tokens.accessToken);
    expect((await api.get("customer/profile")).status()).toBe(401);
    await api.dispose();
  });

  test("a kitchen partner can delete their account from the same page", async ({ page }) => {
    const phone = uniquePhone();
    const s = await kitchenLogin(phone);
    await page.goto("/delete-account");
    await page.getByLabel("Mobile number").fill(phone.slice(-10));
    await page.getByRole("button", { name: "Send verification code" }).click();
    await expect(page.getByText(/permanently delete your kitchen partner account/)).toBeVisible();
    await page.getByLabel("Verification code").fill("123456");
    await page.getByRole("button", { name: "Permanently delete my account" }).click();
    await expect(page.getByRole("heading", { name: "Your account has been deleted" })).toBeVisible();
    const api = await newApi(s.tokens.accessToken);
    expect((await api.get("partner/kitchen")).status()).toBe(401);
    await api.dispose();
  });

  test("a number with both account types is asked which one to delete", async ({ page }) => {
    const phone = uniquePhone();
    const c = await customerLogin(phone);
    await kitchenLogin(phone);
    await page.goto("/delete-account");
    await page.getByLabel("Mobile number").fill(phone.slice(-10));
    await page.getByRole("button", { name: "Send verification code" }).click();
    await expect(page.getByRole("heading", { name: "Which account?" })).toBeVisible();
    await page.getByRole("button", { name: "Customer account" }).click();
    await page.getByLabel("Verification code").fill("123456");
    await page.getByRole("button", { name: "Permanently delete my account" }).click();
    await expect(page.getByRole("heading", { name: "Your account has been deleted" })).toBeVisible();
    // the kitchen account is untouched
    const k = await kitchenLogin(phone);
    expect(k.tokens.accessToken).toBeTruthy();
    void c;
  });
});

test.describe("invoices", () => {
  test("customer opens the invoice of a delivered order; kitchen GSTIN turns it into a tax invoice", async ({ page, context }) => {
    test.setTimeout(120_000);
    const { kitchen, customer, order } = await deliveredOrder();
    await seedCustomer(context, customer);
    await page.goto(`/orders/${order.id}`);
    const btn = page.getByTestId("download-invoice");
    await expect(btn).toBeVisible();
    const [popup] = await Promise.all([context.waitForEvent("page"), btn.click()]);
    await popup.waitForURL(/\/invoices\//);
    await expect(popup.getByRole("heading", { name: /Order Receipt/ })).toBeVisible();
    await expect(popup.getByText(`#${order.orderNumber}`)).toBeVisible();
    await popup.close();

    await kitchenApiCall(kitchen.tokens.accessToken, "patch", "partner/kitchen", { gstin: "08AABCU9603R1ZX" });
    const [popup2] = await Promise.all([context.waitForEvent("page"), btn.click()]);
    await popup2.waitForURL(/\/invoices\//);
    await expect(popup2.getByRole("heading", { name: "Tax Invoice" })).toBeVisible();
    await expect(popup2.getByText("08AABCU9603R1ZX")).toBeVisible();
    expect(await findHorizontalOverflow(popup2)).toEqual([]);
  });

  test("no invoice button before delivery", async ({ page, context, richCustomer }) => {
    await seedCustomer(context, richCustomer.session);
    await page.goto(`/orders/${richCustomer.orderId}`);
    await expect(page.getByRole("heading", { level: 1 }).or(page.getByText(/Order #/).first())).toBeVisible();
    await expect(page.getByTestId("download-invoice")).toHaveCount(0);
  });

  test("kitchen history lists an Invoice link for delivered orders", async ({ page, context }) => {
    test.setTimeout(120_000);
    const { kitchen, order } = await deliveredOrder();
    await seedKitchen(context, { tokens: kitchen.tokens } as never);
    await page.goto("/partner/orders");
    await page.getByRole("tab", { name: "Completed" }).or(page.getByRole("button", { name: "Completed" })).first().click();
    const link = page.getByRole("button", { name: `Invoice for order ${order.orderNumber}` });
    await expect(link).toBeVisible();
    const [popup] = await Promise.all([context.waitForEvent("page"), link.click()]);
    await popup.waitForURL(/\/invoices\//);
    await expect(popup.getByRole("heading", { name: /Order Receipt/ })).toBeVisible();
  });
});

test.describe("partner profile: GSTIN + direct uploads", () => {
  test("GSTIN is validated and saved", async ({ page, context }) => {
    const k = await createKitchen({ until: "approved" });
    await seedKitchen(context, { tokens: k.tokens } as never);
    await page.goto("/partner/profile");
    const field = page.getByLabel("GSTIN (optional)");
    await field.fill("12345");
    await page.getByRole("button", { name: /Save/ }).first().click();
    await expect(page.getByText("Enter a valid 15-character GSTIN, or leave it empty.")).toBeVisible();
    await field.fill("08aabcu9603r1zx");
    await page.getByRole("button", { name: /Save/ }).first().click();
    await expect(page.getByText("Saved", { exact: true })).toBeVisible();
    const p = (await kitchenApiCall(k.tokens.accessToken, "get", "partner/kitchen")) as { gstin: string };
    expect(p.gstin).toBe("08AABCU9603R1ZX");
  });

  test("logo goes straight to Cloudinary with a signed request, then is verified", async ({ page, context }) => {
    const k = await createKitchen({ until: "approved" });
    await seedKitchen(context, { tokens: k.tokens } as never);
    const seen: string[] = [];
    let cloudBody = "";
    await page.route("**/api/v1/partner/upload/sign", (r) => {
      seen.push("sign");
      return r.fulfill(ok({
        mode: "direct", uploadUrl: "https://api.cloudinary.com/v1_1/e2e/image/upload", apiKey: "k1", resourceType: "image",
        publicId: "freshbhoj/kitchens/x/kitchen-logo/u1", params: { public_id: "freshbhoj/kitchens/x/kitchen-logo/u1", timestamp: "1", type: "upload", overwrite: "false" }, signature: "sig1", maxBytes: 10485760,
      }));
    });
    await page.route("https://api.cloudinary.com/**", (r) => {
      seen.push("cloudinary");
      cloudBody = r.request().postData() ?? "";
      return r.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ public_id: "x" }) });
    });
    await page.route("**/api/v1/partner/upload/confirm", (r) => {
      seen.push("confirm");
      return r.fulfill(ok({ url: "https://example.com/e2e-logo.png", previewUrl: "https://example.com/e2e-logo.png", isPrivate: false }));
    });
    await page.goto("/partner/profile");
    await page.locator('input[type="file"]').first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
    await expect(page.locator('img[alt="Logo"]')).toHaveAttribute("src", /e2e-logo\.png/);
    expect(seen).toEqual(["sign", "cloudinary", "confirm"]);
    expect(cloudBody).toContain('name="signature"');
    expect(cloudBody).toContain("sig1");
    expect(cloudBody).toContain('name="api_key"');
  });

  test("Cloudinary rejections and network failures show readable errors", async ({ page, context }) => {
    const k = await createKitchen({ until: "approved" });
    await seedKitchen(context, { tokens: k.tokens } as never);
    await page.route("**/api/v1/partner/upload/sign", (r) =>
      r.fulfill(ok({ mode: "direct", uploadUrl: "https://api.cloudinary.com/v1_1/e2e/image/upload", apiKey: "k1", resourceType: "image", publicId: "p", params: { timestamp: "1" }, signature: "s" })));
    let mode: "toolarge" | "network" = "toolarge";
    await page.route("https://api.cloudinary.com/**", (r) => {
      if (mode === "network") return r.abort("connectionfailed");
      return r.fulfill({ status: 400, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: JSON.stringify({ error: { message: "File size too large" } }) });
    });
    await page.goto("/partner/profile");
    const input = page.locator('input[type="file"]').first();
    await input.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("That file is too large.")).toBeVisible();
    mode = "network";
    await input.setInputFiles({ name: "logo2.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByText("Upload failed. Check your connection and try again.")).toBeVisible();
  });

  test("falls back to the multipart endpoint when the backend has no direct storage", async ({ page, context }) => {
    const k = await createKitchen({ until: "approved" });
    await seedKitchen(context, { tokens: k.tokens } as never);
    await page.route("**/api/v1/partner/upload", (r) => r.fulfill(ok({ url: "https://example.com/fallback-logo.png" })));
    await page.goto("/partner/profile");
    await page.locator('input[type="file"]').first().setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
    await expect(page.locator('img[alt="Logo"]')).toHaveAttribute("src", /fallback-logo\.png/);
  });
});

test.describe("admin: weekly payout batches", () => {
  test("the Payouts page can run the weekly batch (idempotent)", async ({ page, context }) => {
    const a = await adminLogin();
    await seedAdmin(context, a as never);
    await page.goto("/admin/payouts");
    await page.getByRole("button", { name: "Run weekly batch" }).click();
    await expect(page.getByRole("heading", { name: /Calculate last week/ })).toBeVisible();
    await page.getByRole("button", { name: "Run weekly batch" }).last().click();
    await expect(page.getByText(/Weekly batch/).first()).toBeVisible();
    // a second run is a no-op
    const api = await newApi(a.token);
    const r = await api.post("admin/payments/payout-batches/run", { data: {} });
    expect(r.ok()).toBeTruthy();
    expect((await r.json()).data.created).toBe(0);
    await api.dispose();
  });

  test("admin order drawer offers the invoice for delivered orders", async ({ page, context }) => {
    test.setTimeout(120_000);
    const { order } = await deliveredOrder();
    const a = await adminLogin();
    await seedAdmin(context, a as never);
    await page.goto(`/admin/orders?open=${order.id}`);
    const [popup] = await Promise.all([context.waitForEvent("page"), page.getByRole("button", { name: "Invoice" }).click()]);
    await popup.waitForURL(/\/invoices\//);
    await expect(popup.getByRole("heading", { name: /Order Receipt/ })).toBeVisible();
  });
});

test.describe("SEO", () => {
  test("kitchen and dish pages carry JSON-LD without contact details; sitemap lists them", async ({ request }) => {
    const sitemap = await (await request.get("/server-sitemap.xml")).text();
    expect(sitemap).toMatch(/\/k\/[a-z0-9-]+<\/loc>/);
    const kitchenPath = /<loc>https:\/\/freshbhoj\.com(\/k\/[^<]+)<\/loc>/.exec(sitemap)?.[1];
    const mealPath = /<loc>https:\/\/freshbhoj\.com(\/meal\/[^<]+)<\/loc>/.exec(sitemap)?.[1];
    expect(kitchenPath && mealPath).toBeTruthy();
    const ld = async (path: string) => {
      const html = await (await request.get(path)).text();
      const m = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((x) => JSON.parse(x[1]));
      return m;
    };
    const k = await ld(kitchenPath!);
    expect(k.find((x) => x["@type"] === "Restaurant")).toBeTruthy();
    expect(JSON.stringify(k)).not.toMatch(/\+91\d{10}|telephone/);
    const m = await ld(mealPath!);
    expect(m.find((x) => x["@type"] === "Product")).toMatchObject({ offers: { priceCurrency: "INR" } });
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).toMatch(/Disallow: \/admin/);
  });
});
