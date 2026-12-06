// Partner orders page polls through lib/useVisiblePolling.ts: no ticks while the tab is hidden, an immediate catch-up
// call when it becomes visible. The shell's new-order chime keeps polling /orders/incoming in the background on purpose,
// so we count /partner/orders/scheduled, which only the orders page itself requests.
import { test, expect, settle } from "../fixtures";

test.describe("partner orders: visibility-aware polling", () => {
  test("does not poll while hidden; polls again immediately when visible", async ({ page, partner }) => {
    expect(partner.account.id).toBeTruthy();
    await page.addInitScript(() => {
      let state: "visible" | "hidden" = "visible";
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => state });
      Object.defineProperty(document, "hidden", { configurable: true, get: () => state === "hidden" });
      (window as unknown as { __setVis: (s: "visible" | "hidden") => void }).__setVis = (s) => {
        state = s;
        document.dispatchEvent(new Event("visibilitychange"));
      };
    });
    await page.clock.install();
    let own = 0;
    page.on("request", (r) => {
      if (r.method() === "GET" && /\/partner\/orders\/scheduled(\?|$)/.test(r.url())) own++;
    });

    await page.goto("/partner/orders");
    await settle(page);
    await expect.poll(() => own).toBeGreaterThanOrEqual(1);

    // visible: one interval tick (15 s) triggers another load
    let base = own;
    await page.clock.runFor(16_000);
    await expect.poll(() => own).toBeGreaterThan(base);

    // hidden: five minutes of ticks produce no orders-page request
    await page.evaluate(() => (window as unknown as { __setVis: (s: string) => void }).__setVis("hidden"));
    await page.waitForTimeout(300);
    base = own;
    await page.clock.runFor(5 * 60_000);
    await page.waitForTimeout(500);
    expect(own).toBe(base);

    // back to visible: immediate catch-up call without waiting for the next tick
    await page.evaluate(() => (window as unknown as { __setVis: (s: string) => void }).__setVis("visible"));
    await expect.poll(() => own).toBeGreaterThan(base);
  });
});
