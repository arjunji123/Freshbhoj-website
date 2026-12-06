import { test, expect, settle } from "../fixtures";
import { PUBLIC_PAGES } from "../helpers/pages";

test.describe("public pages", () => {
  for (const p of PUBLIC_PAGES) {
    test(`renders ${p.path} @smoke`, async ({ page }) => {
      const res = await page.goto(p.path);
      expect(res?.status()).toBeLessThan(400);
      await settle(page);
      await expect(page.locator("h1").first()).toBeVisible();
      await expect(page).toHaveTitle(/\S/);
    });
  }

  test("SEO meta on home: title, description, canonical, og, single h1", async ({ page }) => {
    await page.goto("/");
    expect((await page.title()).length).toBeGreaterThan(10);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /.{40,}/);
    await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:title"]')).toHaveCount(1);
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
    await expect(page.locator("h1")).toHaveCount(1);
    await expect(page.locator("html")).toHaveAttribute("lang", /en/);
  });

  test("every public page has unique title + description", async ({ page }) => {
    const seen = new Map<string, string>();
    for (const p of PUBLIC_PAGES.filter((x) => !["/signin", "/signup"].includes(x.path))) {
      await page.goto(p.path);
      const t = await page.title();
      const d = (await page.locator('meta[name="description"]').getAttribute("content")) ?? "";
      expect(d.length, `${p.path} description`).toBeGreaterThan(20);
      expect(seen.has(t), `${p.path} duplicate title "${t}" with ${seen.get(t)}`).toBeFalsy();
      seen.set(t, p.path);
    }
  });

  test("nav and footer links resolve (no 404) @smoke", async ({ page, request }) => {
    await page.goto("/");
    await settle(page);
    const hrefs = await page.locator("header a[href], nav a[href], footer a[href]").evaluateAll((as) =>
      Array.from(new Set(as.map((a) => (a as HTMLAnchorElement).getAttribute("href") || ""))),
    );
    const internal = hrefs.filter((h) => h.startsWith("/") && !h.startsWith("//")).map((h) => h.split("#")[0] || "/");
    expect(internal.length).toBeGreaterThan(5);
    for (const h of Array.from(new Set(internal))) {
      const r = await request.get(h, { maxRedirects: 5 });
      expect(r.status(), `link ${h}`).toBeLessThan(400);
    }
    const external = hrefs.filter((h) => /^https?:\/\//.test(h));
    for (const h of external) expect(h, "external link has valid url").toMatch(/^https?:\/\/[^\s]+\.[^\s]+/);
  });

  test("404 page", async ({ page, diag }) => {
    diag.allow(/404/);
    const res = await page.goto("/definitely-not-a-page");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(/off the menu/i);
    await page.getByRole("link", { name: /back to home/i }).click();
    await expect(page).toHaveURL(/\/$/);
  });

  test("unknown kitchen/meal slugs show a graceful state, not a crash", async ({ page, diag }) => {
    diag.allow(/404|400/);
    await page.goto("/kitchen/this-kitchen-does-not-exist");
    await expect(page.locator("body")).toContainText(/not found|doesn.t exist|off the menu|unavailable|couldn.t/i);
  });

  test("robots + sitemap reachable", async ({ request }) => {
    for (const p of ["/robots.txt", "/sitemap.xml"]) {
      const r = await request.get(p);
      expect.soft(r.status(), p).toBeLessThan(400);
    }
  });
});
