// Fast-scrolls through 40+ reels on /feed and records whether a loading state is ever visible, how many <video> elements
// exist at once (memory), whether the centred reel always has a painted poster/video, and the JS heap before/after.
//   node e2e/perf/reels-scroll.mjs [--base http://localhost:3101] [--reels 45] [--profile mobile|desktop]
import { BASE, PROFILES, launchBrowser, stubCdn, useStub } from "./measure.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const N = Number(arg("reels", 45));
const prof = PROFILES[arg("profile", "desktop")];
const browser = await launchBrowser(["--enable-precise-memory-info", "--autoplay-policy=no-user-gesture-required"]);
const ctx = await browser.newContext({ viewport: prof.viewport, isMobile: prof.mobile, hasTouch: prof.mobile });
await ctx.addInitScript(() => { localStorage.setItem("fb_splash_seen", "1"); });
if (useStub()) await stubCdn(ctx);
const page = await ctx.newPage();
const cdp = await ctx.newCDPSession(page);
await cdp.send("Network.enable");
if (prof.net) await cdp.send("Network.emulateNetworkConditions", prof.net);
if (prof.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: prof.cpu });
let reelPages = 0;
page.on("request", (r) => { if (/\/api\/v1\/reels\?/.test(r.url())) reelPages++; });
await page.goto(`${BASE}/feed`, { waitUntil: "load" });
await page.waitForSelector("[data-idx]", { timeout: 30_000 });
await page.waitForTimeout(1500);
const heap = () => page.evaluate(() => performance.memory?.usedJSHeapSize ?? 0);
const h0 = await heap();
const res = { reels: 0, loadingStatesSeen: 0, blankActive: 0, maxVideos: 0, maxVideosWithSrc: 0, samples: [] };
for (let i = 0; i < N; i++) {
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(prof.mobile ? 260 : 180); // a fast thumb, not a patient reader
  // at the very end the next page may still be in flight: that is the only legitimate wait
  await page.waitForFunction((n) => document.querySelectorAll("[data-idx]").length > n, i + 1, { timeout: 4000 }).catch(() => undefined);
  const s = await page.evaluate(() => {
    const root = document.querySelector("[aria-label=Reels]");
    const rb = root.getBoundingClientRect();
    const slides = [...root.querySelectorAll("[data-idx]")];
    const active = slides.find((el) => { const b = el.getBoundingClientRect(); return b.top >= rb.top - rb.height * 0.4 && b.top < rb.top + rb.height * 0.4; });
    const loading = !!root.querySelector("[aria-busy=true], .fb-skeleton") || /loading more/i.test(root.textContent ?? "");
    const painted = (el) => {
      if (!el) return false;
      const v = el.querySelector("video");
      const img = el.querySelector("img");
      const fb = el.querySelector("[class*='bg-[linear-gradient']"); // branded fallback tile counts as "something is shown"
      return !!(img && img.complete && img.naturalWidth > 0) || !!(v && v.readyState >= 2) || !!fb;
    };
    const vids = [...document.querySelectorAll("video")];
    return { idx: Number(active?.dataset.idx ?? -1), loading, painted: painted(active), videos: vids.length, withSrc: vids.filter((v) => v.getAttribute("src")).length, total: slides.length };
  });
  res.reels = Math.max(res.reels, s.idx + 1);
  if (s.loading) res.loadingStatesSeen++;
  if (!s.painted) res.blankActive++;
  res.maxVideos = Math.max(res.maxVideos, s.videos);
  res.maxVideosWithSrc = Math.max(res.maxVideosWithSrc, s.withSrc);
}
await page.waitForTimeout(800);
const h1 = await heap();
await cdp.send("HeapProfiler.collectGarbage").catch(() => undefined);
const h2 = await heap();
Object.assign(res, { reelPagesFetched: reelPages, heapStartMB: +(h0 / 1048576).toFixed(1), heapEndMB: +(h1 / 1048576).toFixed(1), heapAfterGcMB: +(h2 / 1048576).toFixed(1) });
console.log(JSON.stringify(res, null, 2));
await browser.close();
const ok = res.reels >= Math.min(N, 40) && res.loadingStatesSeen === 0 && res.blankActive === 0 && res.maxVideos <= 5;
console.log(ok ? "PASS: no loading states, no blank reels, <= 5 video elements alive" : "FAIL");
process.exit(ok ? 0 : 1);
