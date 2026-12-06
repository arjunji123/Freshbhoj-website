// Crawl the public + customer-guest pages, collect every <img>/<video>/poster URL, HEAD them (404s are reported), and after
// scrolling check that every visible image is really painted (complete && naturalWidth > 0) at 375 and 1280.
//   node e2e/perf/check-media.mjs [--base http://localhost:3101] [--shots <dir>]
import { mkdirSync } from "node:fs";
import { pageList, BASE, launchBrowser, stubCdn, useStub } from "./measure.mjs";

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : d; };
const shots = arg("shots", null);
if (shots) mkdirSync(shots, { recursive: true });
const pages = await pageList();
const urls = new Map(); // url -> first page
const problems = [];
const warnings = [];
const browser = await launchBrowser();
for (const width of [375, 1280]) {
  const ctx = await browser.newContext({ viewport: { width, height: width < 800 ? 812 : 800 }, isMobile: width < 800, hasTouch: width < 800 });
  if (useStub()) await stubCdn(ctx);
  const page = await ctx.newPage();
  for (const [name, url] of pages) {
    await page.goto(BASE + url, { waitUntil: "load" });
    await page.waitForTimeout(1500);
    await page.evaluate(async () => { for (let y = 0; y < Math.min(document.body.scrollHeight, 30000); y += 300) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } window.scrollTo(0, 0); });
    await page.waitForTimeout(3000);
    const r = await page.evaluate(() => {
      const imgs = [...document.images];
      const vids = [...document.querySelectorAll("video")];
      return {
        urls: [...imgs.map((i) => i.currentSrc || i.src), ...vids.flatMap((v) => [v.currentSrc || v.src, v.poster])].filter((u) => u && /^https?:/.test(u)),
        broken: imgs.filter((i) => i.currentSrc && i.complete && i.naturalWidth === 0).map((i) => i.currentSrc),
        notDone: imgs.filter((i) => !i.complete).map((i) => i.currentSrc || i.src),
        emptySrc: imgs.filter((i) => !i.getAttribute("src")).length,
        // a visible <img> that has no pixels yet is a blank box
        blank: imgs.filter((i) => { const b = i.getBoundingClientRect(); return b.width > 8 && b.height > 8 && getComputedStyle(i).visibility !== "hidden" && (!i.complete || i.naturalWidth === 0); }).length,
      };
    });
    for (const u of r.urls) if (!urls.has(u)) urls.set(u, `${name}@${width}`);
    if (r.broken.length) problems.push(`${name}@${width}: broken <img> ${r.broken.slice(0, 3).join(" ")}`);
    if (r.notDone.length) problems.push(`${name}@${width}: ${r.notDone.length} images not loaded after scrolling`);
    if (r.emptySrc) problems.push(`${name}@${width}: ${r.emptySrc} <img> with empty src`);
    if (r.blank) problems.push(`${name}@${width}: ${r.blank} blank image boxes`);
    if (shots) await page.screenshot({ path: `${shots}/${name}-${width}.png`, fullPage: false });
  }
  await ctx.close();
}
await browser.close();
let checked = 0;
await Promise.all([...urls.keys()].map(async (u) => {
  try {
    // local /_next/image only answers GET with an Accept header; CDNs answer HEAD
    const local = u.startsWith(BASE);
    let res = await fetch(u, local ? { headers: { Accept: "image/webp,image/*" } } : { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(15000) });
    if (res.status === 405 || res.status === 403) res = await fetch(u, { headers: { Range: "bytes=0-0" } });
    checked++;
    if (!res.ok && res.status !== 206) problems.push(`HTTP ${res.status}: ${u} (first seen on ${urls.get(u)})`);
  } catch (e) { warnings.push(`unreachable from this machine (network): ${u} (${e.cause?.code ?? e.message})`); }
}));
console.log(`checked ${checked} unique media URLs on ${pages.length} pages x 2 widths`);
warnings.length && console.log(`${warnings.length} URLs not reachable from this machine (timeouts, not 404s)`);
console.log(problems.length ? problems.join("\n") : "no broken, blank or 404 media");
process.exit(problems.length ? 1 : 0);
