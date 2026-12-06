import { expect, test, type Browser } from "@playwright/test";
import { launchBrowser, measureOnce, pageList, type PerfRun } from "./measure.mjs";

/**
 * Core Web Vitals / weight budgets on the PRODUCTION build (opt-in project `perf`):
 *   npx next build && npx next start -p 3101
 *   PERF_BASE_URL=http://localhost:3101 npx playwright test --project=perf
 * Measured with the same code as e2e/perf/measure.mjs (CDP: LCP / CLS / TBT / transfer sizes). Mobile = 375x812, 4x CPU
 * slowdown, Fast-3G-like network. Budgets have headroom over what the build does today; tighten them as it improves.
 */
const BUDGET: Record<string, { lcp: number; cls: number; tbt: number; jsKB: number; imgKB: number }> = {
  // page            LCP ms (desktop / mobile in `mobile` map below), CLS, TBT ms, JS KB transferred, image KB transferred
  home: { lcp: 2800, cls: 0.1, tbt: 300, jsKB: 650, imgKB: 1500 },
  explore: { lcp: 2800, cls: 0.1, tbt: 300, jsKB: 650, imgKB: 1500 },
  feed: { lcp: 2800, cls: 0.1, tbt: 300, jsKB: 650, imgKB: 1500 },
  meal: { lcp: 2800, cls: 0.1, tbt: 300, jsKB: 650, imgKB: 1500 },
  kitchen: { lcp: 2800, cls: 0.1, tbt: 300, jsKB: 650, imgKB: 1500 },
  category: { lcp: 2800, cls: 0.1, tbt: 300, jsKB: 650, imgKB: 1500 },
  signin: { lcp: 2500, cls: 0.1, tbt: 300, jsKB: 650, imgKB: 800 },
};
const MOBILE_LCP = 5500; // 4x CPU + Fast 3G
const MOBILE_TBT = 1200;

let browser: Browser;
let pages: [string, string][] = [];
test.beforeAll(async () => {
  browser = await launchBrowser();
  pages = (await pageList()).filter(([n]) => n in BUDGET);
});
test.afterAll(async () => browser?.close());

for (const profile of ["desktop", "mobile"] as const) {
  test.describe(`perf budgets: ${profile}`, () => {
    test.setTimeout(180_000);
    test(`key pages stay within LCP / CLS / TBT / JS / image budgets and every image loads`, async () => {
      const failures: string[] = [];
      for (const [name, url] of pages) {
        const b = BUDGET[name];
        const runs: PerfRun[] = [];
        for (let i = 0; i < 2; i++) runs.push(await measureOnce(browser, url, profile));
        const med = (k: keyof PerfRun) => (runs.map((r) => r[k] as number).sort((a, c) => a - c)[0] as number); // best of 2 (noise guard)
        const lcpMax = profile === "mobile" ? MOBILE_LCP : b.lcp;
        const tbtMax = profile === "mobile" ? MOBILE_TBT : b.tbt;
        if (med("lcp") > lcpMax) failures.push(`${name}@${profile}: LCP ${Math.round(med("lcp"))}ms > ${lcpMax}`);
        if (med("cls") > b.cls) failures.push(`${name}@${profile}: CLS ${med("cls").toFixed(3)} > ${b.cls}`);
        if (med("tbt") > tbtMax) failures.push(`${name}@${profile}: TBT ${Math.round(med("tbt"))}ms > ${tbtMax}`);
        if (med("jsKB") > b.jsKB) failures.push(`${name}@${profile}: JS ${med("jsKB")}KB > ${b.jsKB}`);
        if (med("imgKB") > b.imgKB) failures.push(`${name}@${profile}: images ${med("imgKB")}KB > ${b.imgKB}`);
        for (const r of runs) {
          if (r.brokenImages.length) failures.push(`${name}@${profile}: broken images ${r.brokenImages.slice(0, 3).join(", ")}`);
          if (r.pendingImages > 0) failures.push(`${name}@${profile}: ${r.pendingImages} images never finished loading`);
          if (r.uncompressed.length) failures.push(`${name}@${profile}: uncompressed text assets ${r.uncompressed.join(", ")}`);
        }
      }
      expect(failures, failures.join("\n")).toEqual([]);
    });
  });
}
