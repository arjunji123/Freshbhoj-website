import type { Metadata } from "next";
import KitchenClient from "./KitchenClient";
import { jsonLdString, kitchenJsonLd, type KitchenLd } from "../../../../lib/jsonLd";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

/** Kitchen detail is a public endpoint, so the title/preview can be set server-side. Any failure falls back to a generic title. */
async function getKitchen(slug: string): Promise<KitchenLd | null> {
  if (!BASE_URL) return null;
  try {
    const res = await fetch(`${BASE_URL}/api/v1/kitchens/${encodeURIComponent(slug)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    return body?.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const kitchen = await getKitchen(decodeURIComponent(slug));
  if (!kitchen?.name) return { title: "Kitchen", robots: { index: true, follow: true } };
  const description = kitchen.tagline || kitchen.description?.slice(0, 160) || `${kitchen.name} on FreshBhoj. Fresh home-cooked meals from a verified kitchen.`;
  const image = kitchen.coverImage || kitchen.logoUrl;
  return { title: kitchen.name, description, robots: { index: true, follow: true }, openGraph: { title: kitchen.name, description, ...(image ? { images: [{ url: image, alt: kitchen.name }] } : {}) } };
}

export default async function KitchenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const kitchen = await getKitchen(decodeURIComponent(slug));
  const ld = kitchen ? kitchenJsonLd(kitchen) : null;
  return (
    <>
      <KitchenClient slug={decodeURIComponent(slug)} />
      {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(ld) }} /> : null}
    </>
  );
}
