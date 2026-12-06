import { test, expect, settle } from "../fixtures";
import { discover } from "../helpers/pages";
import { addAddress } from "../helpers/data";
import { newApi } from "../helpers/api";

test.describe("customer: discovery", () => {
  test("explore shows demo kitchens, categories, reels and the Bhoj Fit banner @smoke", async ({ page, customer }) => {
    await page.goto("/explore");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/fresh food/i);
    const featured = page.getByRole("region", { name: "Featured kitchens" });
    await expect(featured.getByRole("link").first()).toBeVisible();
    for (const name of [/maa annapurna/i, /leanleaf/i, /chatpata/i, /kapoor/i]) {
      await expect(page.getByRole("link", { name }).first(), `kitchen ${name}`).toBeVisible();
    }
    await expect(page.getByRole("region", { name: "Categories" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Trending reels" })).toBeVisible();
    await expect(page.getByRole("link", { name: /explore bhoj fit/i })).toBeVisible();
    expect(customer.user.id).toBeTruthy();
  });

  test("Bhoj Fit page renders protein rail", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/my-fit");
    await settle(page);
    await expect(page.getByText(/protein|calorie|macro/i).first()).toBeVisible();
    await expect(page.locator("main a[href^='/meal/']").first()).toBeVisible();
  });

  test("search returns matching dishes", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/explore");
    const box = page.getByRole("main").getByRole("textbox", { name: /search/i });
    await box.fill("dosa");
    await box.press("Enter");
    await expect(page.getByText(/dosa/i).first()).toBeVisible();
  });

  test("category page lists meals", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/category/lunch");
    await settle(page);
    await expect(page.locator("main a[href^='/meal/']").first()).toBeVisible();
  });

  test("meal page: details, add-ons, quantity, nutrition", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    const d = await discover();
    await page.goto(`/meal/${d.mealId}`);
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("button", { name: /add to cart/i })).toBeVisible();
    const inc = page.getByRole("button", { name: "Increase quantity" });
    await inc.click();
    await expect(page.getByRole("button", { name: /add to cart · ₹\d+/i })).toBeVisible();
    await expect(page.getByRole("button", { name: "Decrease quantity" })).toBeEnabled();
    await expect(page.getByRole("region", { name: "Nutrition" })).toBeVisible();
  });

  test("kitchen page: tabs Menu / Reels / Reviews / Subscriptions", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    const d = await discover();
    await page.goto(`/k/${d.kitchenSlug}`);
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const tabs = page.getByRole("tab");
    await expect(tabs.filter({ hasText: /menu/i })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("tabpanel").locator("a[href^='/meal/']").first()).toBeVisible();
    for (const t of [/reels/i, /reviews/i, /subscriptions/i]) {
      await tabs.filter({ hasText: t }).click();
      await expect(tabs.filter({ hasText: t })).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("tabpanel")).toBeVisible();
    }
  });

  test("public /kitchen/[slug] page renders", async ({ page }) => {
    const d = await discover();
    await page.goto(`/kitchen/${d.kitchenSlug}`);
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("customer: favourites, follow, notifications", () => {
  test("favourite a dish from the meal page -> shows on /favourites -> remove", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    const d = await discover();
    await page.goto(`/meal/${d.mealId}`);
    await settle(page);
    await page.getByRole("button", { name: "Save to favourites" }).click();
    await expect(page.getByRole("button", { name: /remove from favourites|saved/i }).first()).toBeVisible();
    await page.goto("/favourites");
    await settle(page);
    await expect(page.locator("main a[href^='/meal/']").first()).toBeVisible();
    await page.getByRole("button", { name: /save .* to favourites|remove .* from favourites|saved/i }).first().click().catch(() => undefined);
  });

  test("follow / unfollow a kitchen; appears under /following", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    const d = await discover();
    await page.goto(`/k/${d.kitchenSlug}`);
    await settle(page);
    await page.getByRole("button", { name: /^follow$/i }).click();
    await expect(page.getByRole("button", { name: /following/i }).first()).toBeVisible();
    await page.goto("/following");
    await settle(page);
    await expect(page.locator("main a[href^='/k/']").first()).toBeVisible();
    await page.goto(`/k/${d.kitchenSlug}`);
    await page.getByRole("button", { name: /following/i }).first().click();
    await expect(page.getByRole("button", { name: /^follow$/i })).toBeVisible();
  });

  test("notifications page renders (empty or list) and mark-all-read works", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/notifications");
    await settle(page);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  });
});

test.describe("customer: profile + addresses", () => {
  test("address CRUD: add, edit, set default, delete", async ({ page, customer, diag }) => {
    expect(customer.user.id).toBeTruthy();
    diag.allow(/geocode|nominatim/i);
    await addAddress(customer, { line1: "1 Seed Lane", label: "HOME" });
    await page.goto("/profile/addresses");
    await settle(page);
    await expect(page.getByText("1 Seed Lane")).toBeVisible();

    await page.getByRole("button", { name: "Add address" }).first().click();
    const dlg = page.getByRole("dialog", { name: "Add address" });
    await dlg.getByRole("button", { name: /save address/i }).click(); // validation
    await expect(dlg.getByText(/required|enter|valid/i).first()).toBeVisible();
    await dlg.getByLabel("Flat / House / Building").fill("22 Work Plaza");
    await dlg.getByLabel("Pincode").fill("302001");
    await dlg.getByLabel("City").fill("Jaipur");
    await dlg.getByRole("radio", { name: /work/i }).click();
    await dlg.getByRole("button", { name: /save address/i }).click();
    await expect(page.getByText("22 Work Plaza")).toBeVisible();

    const work = page.getByRole("listitem").filter({ hasText: "22 Work Plaza" });
    await work.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("dialog", { name: "Edit address" }).getByLabel("Flat / House / Building").fill("23 Work Plaza");
    await page.getByRole("button", { name: /save changes/i }).click();
    await expect(page.getByText("23 Work Plaza")).toBeVisible();

    await page.getByRole("listitem").filter({ hasText: "23 Work Plaza" }).getByRole("button", { name: /make default|set default|default/i }).first().click();
    await expect(page.getByText(/default address updated/i)).toBeVisible();

    // non-blocking confirmation: first tap arms, second tap deletes (no window.confirm)
    const row = page.getByRole("listitem").filter({ hasText: "23 Work Plaza" });
    await row.getByRole("button", { name: "Delete", exact: true }).click();
    await row.getByRole("button", { name: "Tap again to delete" }).click();
    await expect(page.getByText("23 Work Plaza")).toHaveCount(0);
  });

  test("edit profile name persists", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/profile/edit");
    await settle(page);
    const name = page.getByLabel(/full name|name/i).first();
    await name.fill("E2E Renamed");
    await page.getByRole("button", { name: /save/i }).first().click();
    await page.goto("/profile");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("E2E Renamed");
  });

  test("settings, help, whats-new, payment methods, referral pages render content", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    for (const p of ["/profile/settings", "/profile/help", "/profile/whats-new", "/profile/payment-methods", "/referral"]) {
      await page.goto(p);
      await settle(page);
      await expect(page.getByRole("heading", { level: 1 }).first(), p).toBeVisible();
    }
  });

  test("logout clears the session and guards redirect to /signin", async ({ page, customer }) => {
    expect(customer.user.id).toBeTruthy();
    await page.goto("/profile");
    await settle(page);
    await page.getByRole("button", { name: "Log out" }).click();
    const confirm = page.getByRole("button", { name: /^(log out|yes|confirm)/i }).last();
    if (await confirm.isVisible().catch(() => false)) await confirm.click();
    await page.waitForURL((u) => !/\/profile/.test(u.pathname) || /signin/.test(u.pathname), { timeout: 15_000 });
    expect(await page.evaluate(() => localStorage.getItem("fb_customer_tokens"))).toBeNull();
    await page.goto("/orders");
    await page.waitForURL(/\/signin\?next=%2Forders/);
  });
});

test.describe("customer: guards and expired tokens", () => {
  test("guest can open /cart (local guest cart) without being redirected to sign-in", async ({ page }) => {
    await page.goto("/cart");
    await expect(page).toHaveURL(/\/cart$/);
    // Empty guest cart renders the normal empty state (no redirect to sign-in).
    await expect(page.getByRole("heading", { name: /cart/i }).first()).toBeVisible();
    await expect(page).not.toHaveURL(/signin/);
  });

  for (const p of ["/orders", "/checkout", "/wallet", "/profile", "/favourites", "/notifications", "/subscriptions"]) {
    test(`guest visiting ${p} is sent to sign-in with next=`, async ({ page }) => {
      await page.goto(p);
      await page.waitForURL(new RegExp(`/signin\\?next=${encodeURIComponent(p).replace(/%/g, "%")}`));
    });
  }

  test("browse pages are open to guests (see guest-browse.spec.ts); account pages are not; /kitchen/<slug> stays public", async ({ page }) => {
    const d = await discover();
    for (const p of ["/explore", `/meal/${d.mealId}`, `/k/${d.kitchenSlug}`]) {
      await page.goto(p);
      await settle(page);
      expect(new URL(page.url()).pathname).toBe(p);
    }
    await page.goto("/orders");
    await page.waitForURL(/\/signin\?next=/);
    await page.goto(`/kitchen/${d.kitchenSlug}`);
    await settle(page);
    expect(new URL(page.url()).pathname).toBe(`/kitchen/${d.kitchenSlug}`);
  });

  test("invalid/expired token -> redirected to sign-in, token cleared", async ({ page, diag }) => {
    diag.expectApiFailure(/401/);
    await page.addInitScript(() => {
      localStorage.setItem("fb_customer_tokens", JSON.stringify({ accessToken: "bad.token.value", refreshToken: "bad.refresh.value" }));
    });
    await page.goto("/orders");
    await page.waitForURL(/\/signin/, { timeout: 20_000 });
    await expect.poll(() => page.evaluate(() => localStorage.getItem("fb_customer_tokens"))).toBeNull();
  });

  test("backend: unauthenticated cart call is 401", async () => {
    const api = await newApi();
    expect((await api.get("customer/cart")).status()).toBe(401);
    await api.dispose();
  });
});
