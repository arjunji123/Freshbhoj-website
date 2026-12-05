import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { PublicKitchenDetail } from "../../../lib/types";
import KitchenPublicView from "./KitchenPublicView";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

async function getKitchen(slug: string): Promise<PublicKitchenDetail | null> {
  if (!BASE_URL) return null;
  try {
    const res = await fetch(`${BASE_URL}/api/v1/kitchens/${encodeURIComponent(slug)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    return (body?.data ?? null) as PublicKitchenDetail | null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const kitchen = await getKitchen(slug);
  if (!kitchen) return { title: "Kitchen not found", robots: { index: false } };
  const where = [kitchen.locality, kitchen.city].filter(Boolean).join(", ");
  const description =
    kitchen.tagline ||
    kitchen.description?.slice(0, 160) ||
    `${kitchen.name}${where ? ` in ${where}` : ""}: a verified home kitchen on FreshBhoj. Fresh meals, in-person inspected.`;
  const canonical = `/kitchen/${kitchen.slug}`;
  const image = kitchen.coverImage || kitchen.logoUrl;
  return {
    title: kitchen.name,
    description,
    alternates: { canonical },
    openGraph: {
      title: `${kitchen.name} on FreshBhoj`,
      description,
      url: canonical,
      siteName: "FreshBhoj",
      type: "website",
      ...(image ? { images: [{ url: image, alt: kitchen.name }] } : {}),
    },
    twitter: { card: image ? "summary_large_image" : "summary", title: `${kitchen.name} on FreshBhoj`, description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function PublicKitchenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const kitchen = await getKitchen(slug);
  if (!kitchen) notFound();
  return <KitchenPublicView kitchen={kitchen} />;
}
