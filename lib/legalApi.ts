import type { LegalSectionData } from "../app/Components/LegalPage";

/** Admin-edited legal text (GET /legal/:key). `null` = nothing customised (or the API is unreachable): show the built-in page. */
export interface EditedLegal {
  title: string;
  updatedAt: string;
  markdown: string;
}

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

export async function getEditedLegal(key: "terms" | "privacy" | "refund" | "content"): Promise<EditedLegal | null> {
  if (!BASE_URL) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(`${BASE_URL}/api/v1/legal/${key}`, { signal: controller.signal, next: { revalidate: 300 } });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    const d = body?.data;
    if (!d?.edited || typeof d.markdown !== "string" || !d.markdown.trim()) return null;
    return { title: String(d.title ?? ""), updatedAt: String(d.updatedAt ?? ""), markdown: d.markdown };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** Split markdown on `##` headings into the numbered sections the legal page layout renders. */
export function markdownToLegalSections(markdown: string, fallbackTitle: string): LegalSectionData[] {
  const out: LegalSectionData[] = [];
  let cur: { title: string; lines: string[] } | null = null;
  const flush = () => {
    if (cur && (cur.title || cur.lines.join("").trim())) out.push({ title: cur.title || fallbackTitle, content: [], markdown: cur.lines.join("\n").trim() });
  };
  for (const line of markdown.replace(/\r\n?/g, "\n").split("\n")) {
    const m = /^#{1,3}\s+(.+?)\s*#*$/.exec(line);
    if (m && /^#{2,3}\s/.test(line)) {
      flush();
      cur = { title: m[1].replace(/[*_`]/g, ""), lines: [] };
    } else {
      cur ??= { title: "", lines: [] };
      cur.lines.push(line);
    }
  }
  flush();
  return out;
}

/** "2026-12-05" -> "December 5, 2026" (the format the static pages use). */
export function formatLegalDate(iso: string): string {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00Z`) : null;
  return d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" }) : iso;
}
