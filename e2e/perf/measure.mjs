// Repeatable web-performance measurement (Playwright + CDP). Run against a PRODUCTION build:
//   npx next build && npx next start -p 3101
//   NEXT_PUBLIC_BASE_URL must match E2E_API_URL's origin at build time (the browser calls that backend).
//   ADMIN_ACCESS_CODE=... node e2e/perf/measure.mjs [--base http://localhost:3101] [--api http://localhost:4021/api/v1]
//        [--runs 3] [--profiles desktop,mobile] [--pages /,/explore] [--out perf-results/after.json] [--admin]
// Output: JSON per page/profile (median of runs) + a table. Budgets live in e2e/perf/perf-budgets.spec.ts.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? (process.argv[i + 1]?.startsWith("--") || i + 1 >= process.argv.length ? true : process.argv[i + 1]) : d; };
export const BASE = arg("base", process.env.PERF_BASE_URL ?? "http://localhost:3101");
export const API = arg("api", process.env.E2E_API_URL ?? "http://localhost:4021/api/v1");

/**
 * Chrome launcher shared by every perf script. Defaults to system Chrome (like the e2e suite). On machines where Chrome's
 * multi-process mode cannot start (locked-down sandboxes) set PERF_CHROME_PATH (any chromium / headless shell) and
 * PERF_CHROME_ARGS="--single-process".
 */
export async function launchBrowser(extra = []) {
  const executablePath = process.env.PERF_CHROME_PATH;
  const args = [...(process.env.PERF_CHROME_ARGS ?? "").split(/\s+/).filter(Boolean), ...extra];
  return chromium.launch(executablePath ? { executablePath, args } : { channel: "chrome", args });
}

/**
 * Offline / CI stand-in for the image CDNs (Cloudinary, Unsplash, cdn.freshbhoj.com): answers every image request with a
 * solid brand-green PNG of the REQUESTED size, padded to a modelled byte size (0.22 bytes per pixel, roughly what
 * f_auto,q_auto produces for food photos), so layout, CLS and "bytes the page asks for" are realistic without internet.
 * Videos get a 404 (the feed falls back to its poster). Enabled with PERF_STUB_CDN=1 or --stub-cdn; real numbers come from
 * running WITHOUT it on a machine with internet.
 */
import { deflateSync } from "node:zlib";
const crcT = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
const pngCache = new Map();
function solidPng(w, h) {
  const key = `${w}x${h}`;
  if (pngCache.has(key)) return pngCache.get(key);
  const row = Buffer.alloc(1 + w * 3);
  for (let x = 0; x < w; x++) { row[1 + x * 3] = 0xd6; row[2 + x * 3] = 0xef; row[3 + x * 3] = 0xe2; }
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
  pngCache.set(key, png);
  return png;
}
export function imageSizeFromUrl(url) {
  const num = (re) => { const m = url.match(re); return m ? Number(m[1]) : null; };
  let w = num(/[,/]w_(\d+)/) ?? num(/[?&]w=(\d+)/);
  let h = num(/[,/]h_(\d+)/) ?? num(/[?&]h=(\d+)/);
  if (!w && !h) { w = 1600; h = 1200; } // an untransformed original
  else if (!h) h = Math.round(w * 0.75);
  else if (!w) w = Math.round(h / 0.75);
  return [Math.min(w, 4000), Math.min(h, 4000)];
}
export async function stubCdn(context) {
  await context.route(/^https?:\/\/(res\.cloudinary\.com|images\.unsplash\.com|cdn\.freshbhoj\.com|example\.com|picsum\.photos|fonts\.(googleapis|gstatic)\.com)\//, async (route) => {
    const url = route.request().url();
    if (/\/video\/upload\/|\.(mp4|webm|m3u8)(\?|$)/.test(url)) return route.fulfill({ status: 404, body: "" });
    const [w, h] = imageSizeFromUrl(url);
    // true intrinsic size (layout / CLS), halved above 1200x1200 px to keep the stub cheap
    const png = w * h <= 1200 * 1200 ? solidPng(w, h) : solidPng(Math.round(w / 2), Math.round(h / 2));
    const want = Math.round(w * h * 0.22);
    const body = want > png.length ? Buffer.concat([png, Buffer.alloc(want - png.length)]) : png;
    return route.fulfill({ status: 200, contentType: "image/png", headers: { "cache-control": "public, max-age=31536000", "access-control-allow-origin": "*" }, body });
  });
}
export const useStub = () => process.env.PERF_STUB_CDN === "1" || process.argv.includes("--stub-cdn");

export const PROFILES = {
  desktop: { viewport: { width: 1280, height: 800 }, cpu: 1, net: null, mobile: false },
  // Mid-range phone on a slow connection: 4x CPU slowdown + "Fast 3G" (1.6 Mbps down / 750 kbps up / 150 ms RTT)
  mobile: { viewport: { width: 375, height: 812 }, cpu: 4, net: { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 }, mobile: true },
};

export async function discover() {
  const get = async (p) => (await (await fetch(`${API}${p}`)).json()).data;
  const meals = await get("/meals?limit=1");
  const kitchens = await get("/kitchens?limit=1");
  const cats = await get("/config/categories").catch(() => null);
  const meal = (meals?.items ?? meals)?.[0];
  const kitchen = (kitchens?.items ?? kitchens)?.[0];
  const cat = (Array.isArray(cats) ? cats : cats?.items)?.[0];
  return { mealId: meal?.id, kitchenSlug: kitchen?.slug, categoryId: cat?.id };
}

export async function pageList({ admin } = {}) {
  const d = await discover();
  const pages = [
    ["home", "/"],
    ["explore", "/explore"],
    ["feed", "/feed"],
    d.mealId && ["meal", `/meal/${d.mealId}`],
    d.kitchenSlug && ["kitchen", `/k/${d.kitchenSlug}`],
    d.categoryId && ["category", `/category/${d.categoryId}`],
    ["bhojfit", "/bhojfit"],
    ["signin", "/signin"],
  ].filter(Boolean);
  if (admin) pages.push(["admin-dashboard", "/admin"], ["admin-orders", "/admin/orders"]);
  return pages;
}

const median = (a) => { const s = a.filter((x) => x != null && !Number.isNaN(x)).sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null; };

const INIT = () => {
  window.__perf = { lcp: 0, lcpRaw: 0, lcpEl: "", cls: 0, fcp: 0, longTasks: [], inp: 0 };
  try {
    // LCP of the PAGE content: the brand splash overlay (fixed, full-screen) is reported separately as lcpRaw.
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) {
        window.__perf.lcpRaw = e.startTime;
        const el = e.element;
        const splash = el && (el.closest("[data-fb-splash]") || el.closest(".fixed.inset-0.z-\\[9999\\]") || (el.closest(".fixed") && el.closest(".fixed").className.includes("z-[9999]")));
        if (!splash) { window.__perf.lcp = e.startTime; window.__perf.lcpEl = el ? `${el.tagName.toLowerCase()}${el.currentSrc ? " " + el.currentSrc.slice(-50) : ""}` : ""; }
      }
    }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__perf.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === "first-contentful-paint") window.__perf.fcp = e.startTime; }).observe({ type: "paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.longTasks.push({ s: e.startTime, d: e.duration }); }).observe({ type: "longtask", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__perf.inp = Math.max(window.__perf.inp, e.duration); }).observe({ type: "event", durationThreshold: 16, buffered: true });
  } catch { /* unsupported entry type */ }
};

export async function measureOnce(browser, url, profileName, { token } = {}) {
  const p = PROFILES[profileName];
  const ctx = await browser.newContext({ viewport: p.viewport, deviceScaleFactor: p.mobile ? 2 : 1, hasTouch: p.mobile, isMobile: p.mobile, userAgent: p.mobile ? "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1" : undefined });
  await ctx.addInitScript(INIT);
  if (useStub()) await stubCdn(ctx);
  if (token) await ctx.addInitScript((t) => localStorage.setItem("fb_admin_token", t), token);
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (p.cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: p.cpu });
  if (p.net) await cdp.send("Network.emulateNetworkConditions", p.net);
  const reqs = new Map();
  cdp.on("Network.requestWillBeSent", (e) => reqs.set(e.requestId, { url: e.request.url, type: e.type, start: e.timestamp }));
  cdp.on("Network.responseReceived", (e) => { const r = reqs.get(e.requestId); if (r) { r.status = e.response.status; r.mime = e.response.mimeType; r.fromCache = e.response.fromDiskCache || e.response.fromServiceWorker; r.headers = e.response.headers; } });
  cdp.on("Network.loadingFinished", (e) => { const r = reqs.get(e.requestId); if (r) { r.bytes = e.encodedDataLength; r.end = e.timestamp; } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  const t0 = Date.now();
  await page.goto(BASE + url, { waitUntil: "load", timeout: 60_000 });
  const loadMs = Date.now() - t0;
  await page.waitForTimeout(p.mobile ? 4000 : 2500);
  // Scroll through the page so lazy images/sections load, then back to top (CLS keeps accumulating while we scroll).
  await page.evaluate(async () => {
    const h = () => Math.max(document.documentElement.scrollHeight, document.body.scrollHeight);
    for (let y = 0; y < Math.min(h(), 6000); y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(1500);
  const m = await page.evaluate(() => {
    const perf = window.__perf;
    const nav = performance.getEntriesByType("navigation")[0];
    const fcpBefore = perf.fcp;
    const tbt = perf.longTasks.filter((t) => t.s >= fcpBefore).reduce((a, t) => a + Math.max(0, t.d - 50), 0);
    const imgs = [...document.images];
    const broken = imgs.filter((i) => i.complete && i.naturalWidth === 0 && i.currentSrc).map((i) => i.currentSrc);
    const pending = imgs.filter((i) => !i.complete).length;
    const blank = imgs.filter((i) => { const r = i.getBoundingClientRect(); return r.width > 4 && r.height > 4 && i.complete && i.naturalWidth === 0; }).length;
    const noDims = imgs.filter((i) => { const r = i.getBoundingClientRect(); return r.width > 40 && !(i.getAttribute("width") && i.getAttribute("height")) && !i.style.aspectRatio && !getComputedStyle(i).aspectRatio.match(/\d/) && getComputedStyle(i).height === "auto"; }).length;
    return { lcp: perf.lcp || perf.lcpRaw, lcpRaw: perf.lcpRaw, lcpEl: perf.lcpEl, cls: perf.cls, fcp: perf.fcp, tbt, inp: perf.inp, ttfb: nav?.responseStart, domContentLoaded: nav?.domContentLoadedEventEnd, images: imgs.length, brokenImages: broken, pendingImages: pending, blank, imagesWithoutDims: noDims };
  });
  await ctx.close();
  const all = [...reqs.values()].filter((r) => r.bytes != null);
  const sum = (f) => all.filter(f).reduce((a, r) => a + r.bytes, 0);
  const api = all.filter((r) => r.url.includes("/api/v1/")).map((r) => ({ path: r.url.replace(/^https?:\/\/[^/]+/, "").slice(0, 80), ms: Math.round((r.end - r.start) * 1000), status: r.status }));
  const js = all.filter((r) => r.type === "Script");
  return {
    ...m, loadMs,
    jsKB: Math.round(sum((r) => r.type === "Script") / 1024), cssKB: Math.round(sum((r) => r.type === "Stylesheet") / 1024),
    imgKB: Math.round(sum((r) => r.type === "Image") / 1024), mediaKB: Math.round(sum((r) => r.type === "Media") / 1024), fontKB: Math.round(sum((r) => r.type === "Font") / 1024),
    totalKB: Math.round(sum(() => true) / 1024), requests: all.length, jsRequests: js.length,
    slowestApi: api.sort((a, b) => b.ms - a.ms).slice(0, 3), apiCount: api.length,
    uncompressed: all.filter((r) => ["Script", "Stylesheet", "Document"].includes(r.type) && r.bytes > 20_000 && !/gzip|br|zstd/.test(r.headers?.["content-encoding"] ?? "")).map((r) => r.url.slice(-60)),
    errors: errors.slice(0, 5),
  };
}

export async function measure({ pages, profiles, runs, token }) {
  const out = {};
  // A fresh browser per run: isolates runs from each other and survives launchers that die on context close (--single-process).
  const once = async (url, prof, tok) => {
    const browser = await launchBrowser();
    try { return await measureOnce(browser, url, prof, { token: tok }); } catch { return null; } finally { await browser.close().catch(() => undefined); }
  };
  for (const [name, url] of pages) {
    for (const prof of profiles) {
      if (name.startsWith("admin") && prof === "mobile") continue; // the admin panel is a desktop tool
      const tok = name.startsWith("admin") ? token : undefined;
      const rs = [];
      for (let i = 0; i < runs; i++) {
        const r = (await once(url, prof, tok)) ?? (await once(url, prof, tok)); // one retry
        if (r) rs.push(r);
      }
      if (!rs.length) { out[`${name}@${prof}`] = { url, failed: true, brokenImages: [], errors: ["navigation failed"] }; continue; }
      const keys = ["lcp", "lcpRaw", "cls", "fcp", "tbt", "inp", "ttfb", "loadMs", "jsKB", "cssKB", "imgKB", "mediaKB", "fontKB", "totalKB", "requests", "images", "imagesWithoutDims"];
      const med = Object.fromEntries(keys.map((k) => [k, median(rs.map((r) => r[k]))]));
      out[`${name}@${prof}`] = { url, ...med, lcpEl: rs[0].lcpEl, brokenImages: rs.flatMap((r) => r.brokenImages).slice(0, 5), pendingImages: Math.max(...rs.map((r) => r.pendingImages)), slowestApi: rs[0].slowestApi, uncompressed: rs[0].uncompressed, errors: rs.flatMap((r) => r.errors).slice(0, 3) };
    }
  }
  return out;
}

if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const runs = Number(arg("runs", 3));
  const profiles = String(arg("profiles", "desktop,mobile")).split(",");
  const only = arg("pages", null);
  let token;
  const admin = !!arg("admin", false);
  if (admin) {
    const r = await fetch(`${API}/admin/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: process.env.ADMIN_ACCESS_CODE }) });
    token = (await r.json()).data.token;
  }
  let pages = await pageList({ admin });
  if (only && only !== true) pages = pages.filter(([, u]) => only.split(",").includes(u));
  const res = await measure({ pages, profiles, runs, token });
  const out = arg("out", null);
  if (out && out !== true) { mkdirSync(path.dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify({ base: BASE, runs, at: new Date().toISOString(), results: res }, null, 2)); }
  const f = (v, d = 0) => (v == null ? "-" : Number(v).toFixed(d));
  console.log("page@profile".padEnd(26), "LCP".padStart(6), "rawLCP".padStart(7), "CLS".padStart(6), "FCP".padStart(6), "TBT".padStart(6), "INP".padStart(5), "JS KB".padStart(6), "img KB".padStart(7), "media".padStart(6), "total".padStart(6), "reqs".padStart(5), "imgs".padStart(5), "broken", "nodim");
  for (const [k, v] of Object.entries(res)) console.log(k.padEnd(26), f(v.lcp).padStart(6), f(v.lcpRaw).padStart(7), f(v.cls, 3).padStart(6), f(v.fcp).padStart(6), f(v.tbt).padStart(6), f(v.inp).padStart(5), f(v.jsKB).padStart(6), f(v.imgKB).padStart(7), f(v.mediaKB).padStart(6), f(v.totalKB).padStart(6), f(v.requests).padStart(5), f(v.images).padStart(5), String(v.brokenImages.length).padStart(5), String(v.imagesWithoutDims).padStart(5));
}
