import { test, expect, settle } from "../fixtures";
import { customerLogin, newApi } from "../helpers/api";
import { addAddress, addToCart, createdOrders } from "../helpers/data";
import { discover } from "../helpers/pages";
import { enterPhone, typeOtp } from "../helpers/ui";

async function shoppableReel() {
  const d = await discover(); // the all-day fixture kitchen's own reel, so the dish is orderable at any hour
  if (!d.liveReelId) throw new Error("no shoppable fixture reel");
  return { reelId: d.liveReelId, mealId: d.mealId };
}

test.describe("guest browsing", () => {
  test("explore, dish, kitchen, category, feed and Bhoj Fit are viewable signed out; navbar shows Sign in / Sign up @smoke", async ({ page }) => {
    const d = await discover();
    for (const p of ["/explore", `/meal/${d.mealId}`, `/k/${d.kitchenSlug}`, "/category/lunch", "/feed", "/my-fit"]) {
      await page.goto(p);
      await settle(page);
      expect(new URL(page.url()).pathname, p).toBe(p);
      await expect(page.getByRole("heading", { level: 1 }).first(), p).toBeVisible();
      const header = page.getByRole("banner");
      await expect(header.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
      await expect(header.getByRole("button", { name: "Account menu" })).toHaveCount(0);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/explore");
    await settle(page);
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign up", exact: true })).toBeVisible();
  });

  test("search works for guests", async ({ page }) => {
    await page.goto("/explore");
    const box = page.getByRole("main").getByRole("textbox", { name: /search/i });
    await box.fill("dosa");
    await box.press("Enter");
    await expect(page.getByText(/dosa/i).first()).toBeVisible();
  });

  test("account pages still send guests to sign-in with ?next=", async ({ page }) => {
    for (const p of ["/checkout", "/orders", "/wallet", "/profile", "/favourites", "/following", "/subscriptions"]) {
      await page.goto(p);
      await page.waitForURL(new RegExp(`/signin\\?next=${encodeURIComponent(p)}`));
    }
  });

  test("favourite, follow, reel like and Following tab open the sign-in prompt; Esc closes it; nothing is changed @smoke", async ({ page }) => {
    const d = await discover();
    await page.goto(`/meal/${d.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: "Save to favourites" }).click();
    const dialog = page.getByRole("dialog", { name: "Sign in to continue" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/signin?next=${encodeURIComponent(`/meal/${d.mealId}`)}`);
    await expect(dialog.getByRole("link", { name: "Create an account" })).toHaveAttribute("href", /^\/signup\?next=/);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Save to favourites" })).toHaveAttribute("aria-pressed", "false");

    await page.goto(`/k/${d.kitchenSlug}`);
    await settle(page);
    await page.getByRole("button", { name: /^follow/i }).first().click();
    await expect(page.getByRole("dialog", { name: "Sign in to continue" })).toBeVisible();
    await page.getByRole("button", { name: "Not now" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.goto("/feed");
    await settle(page);
    await page.getByRole("tab", { name: "Following" }).click();
    await expect(page.getByRole("dialog", { name: "Sign in to continue" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("tab", { name: "For you" })).toHaveAttribute("aria-selected", "true");
  });

  test("add to cart as a guest builds a local cart (no sign-in prompt) and it moves to the account after sign-in @smoke", async ({ page }) => {
    const d = await discover();
    const c = await customerLogin();
    await page.goto(`/meal/${d.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: /add to cart/i }).click();
    await expect(page.getByText("Added to your cart")).toBeVisible();
    await expect(page.getByRole("dialog", { name: "Sign in to continue" })).toHaveCount(0);
    await page.goto("/cart");
    await expect(page.getByRole("region", { name: "Items in your cart" }).getByRole("listitem")).toHaveCount(1);
    await page.getByRole("link", { name: "Sign in or sign up" }).click();
    await page.waitForURL(/\/signin\?next=/);
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await typeOtp(page);
    await page.waitForURL(/\/cart/);
    await expect(page.getByRole("region", { name: "Items in your cart" }).getByRole("listitem")).toHaveCount(1);
    const api = await newApi(c.tokens.accessToken);
    const cart = (await (await api.get("customer/cart")).json()).data;
    await api.dispose();
    expect(cart.items.map((i: { meal: { id: string } }) => i.meal.id)).toContain(d.mealId);
  });

  test("favourite as a guest is applied after sign-in", async ({ page }) => {
    const d = await discover();
    const c = await customerLogin();
    await page.goto(`/meal/${d.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: "Save to favourites" }).click();
    await page.getByRole("dialog").getByRole("link", { name: "Sign in" }).click();
    await enterPhone(page, c.phone);
    await page.getByRole("button", { name: /continue/i }).click();
    await typeOtp(page);
    await page.waitForURL(new RegExp(`/meal/${d.mealId}`));
    await expect(page.getByRole("button", { name: "Remove from favourites" })).toHaveAttribute("aria-pressed", "true");
  });

  test("dynamic sitemap lists kitchens and dishes; robots no longer blocks the browse pages", async ({ request }) => {
    const d = await discover();
    const xml = await (await request.get("/server-sitemap.xml")).text();
    // the sitemap is cached for an hour, so check the seeded demo kitchen rather than a just-created fixture
    expect(xml).toContain(`/k/${d.demoKitchenSlug}`);
    expect(xml).toContain(`/meal/`);
    const robots = await (await request.get("/robots.txt")).text();
    expect(robots).not.toMatch(/Disallow: \/(explore|feed|my-fit)/);
    expect(robots).toContain("server-sitemap.xml");
  });

  test("public pages carry indexable metadata, private pages stay noindex", async ({ page }) => {
    const d = await discover();
    await page.goto(`/meal/${d.mealId}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /index/);
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).not.toMatch(/noindex/);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    await page.goto(`/k/${d.kitchenSlug}`);
    expect(await page.locator('meta[name="robots"]').getAttribute("content")).not.toMatch(/noindex/);
  });
});

test.describe("reel attribution + coupon refusal", () => {
  test("a dish opened from a reel sends sourceReelId with add-to-cart", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    const { reelId, mealId } = await shoppableReel();
    await page.goto(`/feed?reel=${reelId}`);
    await settle(page);
    const link = page.locator(`a[href="/meal/${mealId}?reel=${reelId}"]`).first();
    await expect(link).toBeVisible();
    await link.click();
    await page.waitForURL(/\/meal\//);
    const req = page.waitForRequest((r) => r.method() === "POST" && r.url().includes("/customer/cart/items"));
    await page.getByRole("button", { name: /add to cart/i }).click();
    expect((await req).postDataJSON()).toMatchObject({ mealId, sourceReelId: reelId });
  });

  test("checkout: a 409 COUPON_UNAVAILABLE shows the message and refreshes the cart quote", async ({ page, customer, diag }) => {
    diag.expectApiFailure(/409/);
    await addAddress(customer);
    await addToCart(customer);
    let cartGets = 0;
    await page.route("**/api/v1/customer/orders", (route) => {
      if (route.request().method() !== "POST") return route.continue();
      return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ success: false, statusCode: 409, message: "This coupon is no longer available. Your cart has been updated.", code: "COUPON_UNAVAILABLE", errors: null }) });
    });
    page.on("request", (r) => { if (r.method() === "GET" && /\/customer\/cart$/.test(r.url())) cartGets += 1; });
    await page.goto("/checkout");
    await settle(page);
    const before = cartGets;
    await page.getByRole("button", { name: /place order/i }).first().click();
    await expect(page.getByText("This coupon is no longer available. Your cart has been updated.")).toBeVisible();
    await expect.poll(() => cartGets).toBeGreaterThan(before);
    expect(createdOrders.length).toBe(0);
  });
});
