// First-load JavaScript per route (gzip KB) straight from a finished `next build`; no browser, no server.
//   node e2e/perf/bundle-size.mjs [.next dir] [--json out.json]
// Sums the unique client chunks of the root layout + route layouts + the page, plus the framework/main chunks.
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const dir = path.resolve(process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : ".next");
const jsonOut = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;
const gz = new Map();
const size = (f) => { if (!gz.has(f)) { try { gz.set(f, gzipSync(readFileSync(path.join(dir, f))).length); } catch { gz.set(f, 0); } } return gz.get(f); };
const walk = (d) => readdirSync(d).flatMap((f) => { const p = path.join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
const bm = JSON.parse(readFileSync(path.join(dir, "build-manifest.json"), "utf8"));
const common = [...(bm.rootMainFiles ?? []), ...(bm.polyfillFiles ?? [])].filter((f) => f.endsWith(".js"));
const res = {};
for (const f of walk(path.join(dir, "server/app")).filter((p) => p.endsWith("page_client-reference-manifest.js"))) {
  const s = readFileSync(f, "utf8");
  const files = new Set(common);
  const i = s.indexOf('"entryJSFiles":');
  if (i >= 0) {
    // Turbopack: explicit per-entry chunk lists
    let depth = 0, j = s.indexOf("{", i);
    const start = j;
    for (; j < s.length; j++) { if (s[j] === "{") depth++; else if (s[j] === "}" && --depth === 0) break; }
    const entries = JSON.parse(s.slice(start, j + 1));
    for (const [k, v] of Object.entries(entries)) if (!/global-error|\/error$|not-found/.test(k)) v.forEach((x) => x.endsWith(".js") && files.add(x));
  } else {
    // webpack: every client module the route references lists its chunk files
    const m = s.match(/"clientModules":(\{.*?\}),"entryCSSFiles"/s);
    if (!m) continue;
    for (const [k, v] of Object.entries(JSON.parse(m[1]))) if (!/global-error|builtin\/(error|not-found)/.test(k)) (v.chunks ?? []).forEach((x) => typeof x === "string" && x.endsWith(".js") && files.add(x));
  }
  const route = "/" + path.relative(path.join(dir, "server/app"), path.dirname(f)).split(path.sep).filter((p) => !/^\(.*\)$/.test(p)).join("/");
  res[route === "/" ? "/" : route.replace(/\/$/, "")] = { chunks: files.size, gzipKB: +([...files].reduce((a, x) => a + size(x), 0) / 1024).toFixed(1) };
}
const rows = Object.entries(res).sort((a, b) => b[1].gzipKB - a[1].gzipKB);
for (const [r, v] of rows) console.log(v.gzipKB.toFixed(1).padStart(8), "KB gz", String(v.chunks).padStart(3), "chunks ", r);
if (jsonOut) writeFileSync(jsonOut, JSON.stringify(res, null, 2));
