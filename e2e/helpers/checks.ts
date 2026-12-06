import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { findHorizontalOverflow, settle } from "../fixtures";

/** Basic structural a11y checks that do not need axe. Returns human readable problems. */
export async function basicA11y(page: Page, opts: { oneH1?: boolean } = {}): Promise<string[]> {
  return page.evaluate((o) => {
    const out: string[] = [];
    const vis = (el: Element) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return cs.display !== "none" && cs.visibility !== "hidden";
      void r;
    };
    for (const img of Array.from(document.images)) {
      if (!img.hasAttribute("alt")) out.push(`img without alt: ${(img.currentSrc || img.src).slice(-60)}`);
    }
    const name = (el: Element) =>
      (el.getAttribute("aria-label") || "").trim() ||
      (el.getAttribute("aria-labelledby") ? "labelled" : "") ||
      (el.getAttribute("title") || "").trim() ||
      ((el as HTMLElement).innerText || el.textContent || "").trim() ||
      (el.querySelector("img[alt]:not([alt=''])") ? "img" : "") ||
      (el.querySelector("svg title") ? "svgtitle" : "");
    for (const el of Array.from(document.querySelectorAll("button, a[href], [role=button], [role=link]"))) {
      if (!vis(el) || el.closest("[aria-hidden='true']")) continue;
      if (!name(el)) out.push(`unnamed ${el.tagName.toLowerCase()}: ${(el.getAttribute("class") || "").slice(0, 50)} href=${el.getAttribute("href") ?? ""}`);
    }
    for (const el of Array.from(document.querySelectorAll("input:not([type=hidden]):not([type=file]), select, textarea"))) {
      if (!vis(el) || el.closest("[aria-hidden='true']")) continue;
      const id = el.getAttribute("id");
      const labelled = el.getAttribute("aria-label") || el.getAttribute("aria-labelledby") || el.getAttribute("title") || (id && document.querySelector(`label[for="${CSS.escape(id)}"]`)) || el.closest("label") || el.getAttribute("placeholder");
      if (!labelled) out.push(`unlabelled ${el.tagName.toLowerCase()}[${el.getAttribute("type") ?? ""}] name=${el.getAttribute("name") ?? ""}`);
    }
    if (o.oneH1) {
      const h1s = Array.from(document.querySelectorAll("h1")).filter(vis);
      if (h1s.length !== 1) out.push(`expected exactly 1 visible h1, found ${h1s.length}`);
    }
    if (!document.documentElement.lang) out.push("html lang missing");
    return out;
  }, opts);
}

export interface SweepOptions { oneH1?: boolean; axe?: boolean }

/** Full per-page sweep: renders, no horizontal overflow, structural a11y, optional axe (critical only fails). */
export async function sweepPage(page: Page, path: string, info: TestInfo, opts: SweepOptions = {}) {
  const res = await page.goto(path);
  expect(res?.status() ?? 200, `${path} HTTP`).toBeLessThan(400);
  await settle(page);
  await page.waitForTimeout(400); // let entrance animations/layout settle before measuring boxes
  await expect(page.locator("body")).not.toContainText(/application error|this page couldn.t load|unhandled runtime error/i);

  const overflow = await findHorizontalOverflow(page);
  expect.soft(overflow, `horizontal overflow on ${path} @${page.viewportSize()?.width}px`).toEqual([]);

  const a11y = await basicA11y(page, { oneH1: opts.oneH1 ?? true });
  expect.soft(a11y, `a11y on ${path}`).toEqual([]);

  if (opts.axe) {
    const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).disableRules(["color-contrast"]).analyze();
    const crit = r.violations.filter((v) => v.impact === "critical");
    const other = r.violations.filter((v) => v.impact !== "critical");
    if (other.length) info.annotations.push({ type: "axe-non-critical", description: `${path}: ${other.map((v) => `${v.id}(${v.nodes.length})`).join(", ")}` });
    expect.soft(crit.map((v) => `${v.id}: ${v.help} [${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" | ")}]`), `axe critical on ${path}`).toEqual([]);
  }
}
