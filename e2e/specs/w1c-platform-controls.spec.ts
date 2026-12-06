import { test, expect } from "../fixtures";
import { newApi } from "../helpers/api";

// Needs a backend with the platform-controls endpoints (E2E_API_URL) and the website pointed at it.
const OFF = {
  maintenance: { enabled: false, message: "Back soon", endsAt: null },
  android: { minVersion: null, latestVersion: null, updateMode: "SOFT", storeUrl: null },
  ios: { minVersion: null, latestVersion: null, updateMode: "SOFT", storeUrl: null },
};

test.describe("admin: platform controls", () => {
  test("app availability validates, saves and is served by the public status endpoint", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await (await newApi(admin.token)).put("admin/platform/app-availability", { data: OFF }); // known starting point
    await page.goto("/admin/settings?tab=availability");
    await expect(page.getByRole("heading", { name: "Maintenance mode" })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.getByLabel("Minimum supported version").first().fill("2.0.0");
    await page.getByLabel("Latest version").first().fill("1.0.0");
    await page.getByRole("button", { name: /Save changes/ }).click();
    await expect(page.getByText("Cannot be higher than the latest version")).toBeVisible();
    await page.getByLabel("Latest version").first().fill("2.1.0");
    await page.getByLabel("Store link").first().fill("https://play.google.com/store/apps/details?id=com.freshbhoj");
    await page.getByRole("button", { name: /Save changes/ }).click();
    await expect(page.getByText("App availability saved")).toBeVisible();
    const api = await newApi();
    const pub = await (await api.get("config/app-status")).json();
    expect(pub.data.platforms.android).toMatchObject({ minVersion: "2.0.0", latestVersion: "2.1.0" });
    const a = await newApi(admin.token);
    await a.put("admin/platform/app-availability", { data: OFF });
  });

  test("legal editor: edit, preview strips raw HTML, save, then reset to built-in", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await (await newApi(admin.token)).delete("admin/legal/content?confirm=true");
    await page.goto("/admin/settings?tab=legal");
    await page.waitForLoadState("networkidle");
    await page.getByRole("tab", { name: "Content policy" }).click();
    await expect(page.getByLabel("Text (markdown)")).toBeVisible();
    await page.getByLabel("Text (markdown)").fill("## Honest copy\n\nHello **world** <img src=x onerror=window.__xss=1>");
    await page.getByRole("button", { name: "Preview" }).click();
    await expect(page.getByLabel("Preview").getByText("Honest copy")).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    await page.getByRole("button", { name: "Save and publish" }).click();
    await expect(page.getByText("Legal text saved and live")).toBeVisible();
    const pub = await (await (await newApi()).get("legal/content")).json();
    expect(pub.data).toMatchObject({ edited: true });
    await page.getByRole("button", { name: "Use built-in text" }).click();
    await page.getByRole("button", { name: "Use built-in text" }).last().click();
    await expect(page.getByText("Back to the built-in text")).toBeVisible();
  });

  test("reports page shows KPIs and exports CSV", async ({ page, admin }) => {
    expect(admin.token).toBeTruthy();
    await page.goto("/admin/reports");
    await expect(page.getByRole("heading", { name: "Reports", level: 1 })).toBeVisible();
    await expect(page.getByText("Commission earned")).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.getByRole("tab", { name: "Top kitchens" }).click();
    await expect(page).toHaveURL(/report=top-kitchens/);
    const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Export CSV/ }).click()]);
    expect(dl.suggestedFilename()).toMatch(/^freshbhoj-top-kitchens-.*\.csv$/);
  });
});
