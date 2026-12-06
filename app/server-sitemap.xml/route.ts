// Dynamic sitemap for the public browsing pages (kitchens, dishes, explore, feed, Bhoj Fit).
// Listed next to the static sitemap in public/robots.txt. Reads only public endpoints, so the demo-data flag is respected server-side.
const SITE = "https://freshbhoj.com";
const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;
const PAGE = 100;
const MAX_PAGES = 5;

export const revalidate = 3600;

async function listAll(path: string, pick: (row: Record<string, unknown>) => string | null): Promise<string[]> {
  if (!BASE_URL) return [];
  const out: string[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    try {
      const res = await fetch(`${BASE_URL}/api/v1${path}?page=${page}&limit=${PAGE}`, { next: { revalidate: 3600 } });
      if (!res.ok) break;
      const data = (await res.json())?.data as { items?: Record<string, unknown>[]; meta?: { hasNextPage?: boolean } } | undefined;
      for (const row of data?.items ?? []) {
        const v = pick(row);
        if (v) out.push(v);
      }
      if (!data?.meta?.hasNextPage) break;
    } catch {
      break;
    }
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function GET() {
  const [kitchens, meals] = await Promise.all([
    listAll("/kitchens", (r) => (typeof r.slug === "string" ? `/k/${encodeURIComponent(r.slug)}` : null)),
    listAll("/meals", (r) => (typeof r.id === "string" ? `/meal/${r.id}` : null)),
  ]);
  const paths = ["/explore", "/feed", "/my-fit", ...kitchens, ...meals];
  const now = new Date().toISOString();
  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    paths.map((p) => `<url><loc>${esc(SITE + p)}</loc><lastmod>${now}</lastmod></url>`).join("\n") +
    `\n</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
