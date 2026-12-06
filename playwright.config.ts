import { defineConfig } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

// Admin code: from env, else read (never printed) from the sibling backend .env.
if (!process.env.ADMIN_ACCESS_CODE) {
  const envFile = path.resolve(__dirname, "../freshbhoj backend/.env");
  if (existsSync(envFile)) {
    const m = readFileSync(envFile, "utf8").match(/^ADMIN_ACCESS_CODE=(.*)$/m);
    if (m) process.env.ADMIN_ACCESS_CODE = m[1].trim().replace(/^["']|["']$/g, "");
  }
}

const BASE_URL = process.env.E2E_BASE_URL ?? "http://localhost:3101";
const chrome = {
  channel: "chrome" as const,
  launchOptions: { ...(process.env.E2E_CHROME_PATH ? { executablePath: process.env.E2E_CHROME_PATH } : {}), ...(process.env.E2E_CHROME_ARGS ? { args: process.env.E2E_CHROME_ARGS.split(/\s+/).filter(Boolean) } : {}) },
};

const mk = (name: string, width: number, height: number, extra: object) => ({
  name,
  ...extra,
  use: { ...chrome, baseURL: BASE_URL, viewport: { width, height }, hasTouch: width < 800, isMobile: false },
});

/**
 * Projects
 *  - functional : every flow spec in e2e/specs at desktop 1280x800
 *  - r-mobile / r-tablet / r-desktop / r-wide : layout + a11y + console sweep (e2e/responsive) at 375 / 768 / 1280 / 1536
 */
export default defineConfig({
  testDir: "./e2e",
  globalTeardown: "./e2e/global-teardown.ts",
  outputDir: "./e2e/.results",
  timeout: 60_000,
  expect: { timeout: 10_000, toHaveScreenshot: { maxDiffPixelRatio: 0.02 } },
  fullyParallel: true,
  workers: process.env.E2E_WORKERS ? Number(process.env.E2E_WORKERS) : 3,
  // One retry: Next dev-server hydration warnings on /bhojfit appear only under parallel load (see docs/TESTING.md); retried passes are reported as "flaky".
  retries: process.env.E2E_RETRIES ? Number(process.env.E2E_RETRIES) : 1,
  reporter: [["list"], ["html", { outputFolder: "e2e/.report", open: "never" }]],
  snapshotPathTemplate: "{testDir}/.snapshots/{projectName}/{testFilePath}/{arg}{ext}",
  use: { trace: "retain-on-failure", screenshot: "only-on-failure", actionTimeout: 15_000, navigationTimeout: 45_000 },
  projects: [
    mk("functional", 1280, 800, { testMatch: /specs\/.*\.spec\.ts/ }),
    mk("r-mobile", 375, 812, { testMatch: /responsive\/.*\.spec\.ts/ }),
    mk("r-tablet", 768, 1024, { testMatch: /responsive\/.*\.spec\.ts/ }),
    mk("r-desktop", 1280, 800, { testMatch: /responsive\/.*\.spec\.ts/ }),
    mk("r-wide", 1536, 864, { testMatch: /responsive\/.*\.spec\.ts/ }),
    // Performance budgets are opt-in: they need a PRODUCTION build (PERF_BASE_URL, default :3101). See docs/PERFORMANCE.md
    ...(process.env.E2E_PERF || process.argv.includes("--project=perf") ? [{ name: "perf", testMatch: /perf\/.*\.spec\.ts/, use: { ...chrome, baseURL: process.env.PERF_BASE_URL ?? "http://localhost:3101" }, fullyParallel: false }] : []),
    // Visual regression is opt-in: E2E_VISUAL=1 (see docs/TESTING.md)
    ...(process.env.E2E_VISUAL ? [mk("visual", 1280, 800, { testMatch: /visual\/.*\.spec\.ts/ }), mk("visual-mobile", 375, 812, { testMatch: /visual\/.*\.spec\.ts/ })] : []),
  ],
});
