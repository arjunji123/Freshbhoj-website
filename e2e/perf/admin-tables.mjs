// Bounding-box check: does any admin DataTable scroll horizontally (clipping columns) at a given width?
// usage: ADMIN_ACCESS_CODE=... E2E_BASE_URL=http://localhost:3100 E2E_API_URL=http://localhost:4021/api/v1 node e2e/perf/admin-tables.mjs 1280 1536
import { launchBrowser } from "./measure.mjs";
const base = process.env.E2E_BASE_URL ?? "http://localhost:3100";
const api = process.env.E2E_API_URL ?? "http://localhost:4021/api/v1";
const widths = process.argv.slice(2).map(Number);
const pages = ["orders", "kitchens", "users", "meals", "payments", "payouts", "subscriptions", "coupons", "ads", "reels", "stories", "reviews", "support", "fssai", "withdrawals", "ledger", "audit-log", "referrals", "waitlist", "staff", "security", "premium", "bhojai", "broadcasts"];
const r = await fetch(`${api}/admin/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: process.env.ADMIN_ACCESS_CODE }) });
const { token } = (await r.json()).data;
const browser = await launchBrowser();
let bad = 0;
for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
  await ctx.addInitScript((t) => { localStorage.setItem("fb_admin_token", t); }, token);
  const page = await ctx.newPage();
  for (const p of pages) {
    await page.goto(`${base}/admin/${p}`, { waitUntil: "load" });
    await page.waitForTimeout(1800);
    const res = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll("main table, table").forEach((t) => {
        const sc = t.closest(".adm-scroll");
        if (!sc) return;
        const cr = sc.getBoundingClientRect();
        const clippedHeaders = [...t.querySelectorAll("thead th")].filter((th) => th.textContent.trim() && th.getBoundingClientRect().right > cr.right + 1).map((th) => th.textContent.trim());
        out.push({ scrollW: sc.scrollWidth, clientW: sc.clientWidth, clippedHeaders });
      });
      return out;
    });
    for (const t of res) {
      const over = t.scrollW - t.clientW;
      if (over > 1) { bad++; console.log(`W${w} /admin/${p}: overflow ${over}px, clipped: ${t.clippedHeaders.join(", ")}`); }
    }
    if (!res.length) console.log(`W${w} /admin/${p}: (no table)`);
  }
  await ctx.close();
}
await browser.close();
console.log(bad ? `${bad} overflowing tables` : "all tables fit");
