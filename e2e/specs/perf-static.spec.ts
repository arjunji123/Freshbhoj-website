import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";

/**
 * Static performance guards (no browser, no servers): they fail the build the moment someone bypasses the image helper,
 * leaves a console.log in shipped code, or adds a heavy library to the root layout.
 */
const root = path.resolve(__dirname, "../..");
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(f) ? [p] : [];
  });
const files = [...walk(path.join(root, "app")), ...walk(path.join(root, "lib"))];
const strip = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

test.describe("performance guards (static)", () => {
  test("no raw <img> outside OptimizedImage (CDN sizing, srcset, placeholder, fallback, zero CLS)", () => {
    const bad = files.filter((f) => !f.endsWith("OptimizedImage.tsx") && /<img[\s/>]/.test(strip(readFileSync(f, "utf8")))).map((f) => path.relative(root, f));
    expect(bad, `use <OptimizedImage> (app/Components/OptimizedImage.tsx):\n${bad.join("\n")}`).toEqual([]);
  });

  test("no console.log / debug / info in shipped code (errors and warnings are allowed)", () => {
    const bad = files.filter((f) => /console\.(log|debug|info)\(/.test(strip(readFileSync(f, "utf8")))).map((f) => path.relative(root, f));
    expect(bad).toEqual([]);
  });

  test("no blocking alert()/confirm() in customer, partner and public pages", () => {
    const bad = files.filter((f) => !f.includes(`${path.sep}admin${path.sep}`) && /(^|[^.\w])alert\(|window\.(alert|confirm|prompt)\(/.test(strip(readFileSync(f, "utf8")))).map((f) => path.relative(root, f));
    expect(bad).toEqual([]);
  });

  test("the root layout does not statically import heavy libraries (three, leaflet, recharts, markdown) or the chat widget", () => {
    const layout = readFileSync(path.join(root, "app/layout.tsx"), "utf8");
    for (const heavy of ["three", "leaflet", "recharts", "bhoju_widget", "BhojuWidget"]) expect(layout, `layout.tsx imports ${heavy}`).not.toMatch(new RegExp(`import[^;]*['"/]${heavy}`));
  });

  test("heavy libraries are only reachable through next/dynamic or their own lazy modules", () => {
    const heavyImport = /from ["'](recharts|leaflet|react-leaflet|three)["']/;
    const allowed = /(components\/charts\/|MapPicker|\/three\/|bhoju\/components|bhoju_stage|DashboardPreview|mascot|furSystem)/i;
    const bad = files.filter((f) => heavyImport.test(readFileSync(f, "utf8")) && !allowed.test(f)).map((f) => path.relative(root, f));
    expect(bad, `import these lazily (next/dynamic):\n${bad.join("\n")}`).toEqual([]);
  });
});
