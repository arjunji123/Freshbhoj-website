// OPT-IN visual regression (project "visual", enabled with E2E_VISUAL=1). Public, static pages only so baselines are stable.
// Baselines live in e2e/.snapshots (git-ignored, per machine). Create/refresh with:  npm run e2e:visual:update
import { test, expect, settle } from "../fixtures";

const PAGES = ["/", "/bhojfit", "/signin", "/signup", "/contact-us", "/privacy-policy", "/admin/login"];

for (const path of PAGES) {
  test(`visual ${path}`, async ({ page }) => {
    await page.goto(path);
    await settle(page);
    await page.addStyleTag({ content: "*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}" });
    await page.waitForTimeout(500);
    await expect(page).toHaveScreenshot(`${path === "/" ? "home" : path.replace(/\//g, "-").slice(1)}.png`, { fullPage: false, mask: [page.locator("video, canvas, iframe")] });
  });
}
