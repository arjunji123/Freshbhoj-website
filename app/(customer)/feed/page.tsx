import type { Metadata } from "next";
import { Suspense } from "react";
import FeedClient from "./FeedClient";
import { Skeleton } from "../_browse/ui";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

/** A shared link (`/feed?reel=<id>`) gets the reel's own title/preview; reel detail is a public endpoint. */
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ reel?: string }> }): Promise<Metadata> {
  const { reel } = await searchParams;
  if (!reel || !BASE_URL) return { title: "Food Feed", robots: { index: true, follow: true } };
  try {
    const res = await fetch(`${BASE_URL}/api/v1/reels/${encodeURIComponent(reel)}`, { next: { revalidate: 300 } });
    if (!res.ok) return { title: "Food Feed", robots: { index: true, follow: true } };
    const r = (await res.json().catch(() => null))?.data as { caption?: string | null; thumbnailUrl?: string | null; kitchen?: { name?: string } } | null;
    if (!r) return { title: "Food Feed", robots: { index: true, follow: true } };
    const title = r.caption?.slice(0, 70) || (r.kitchen?.name ? `Reel by ${r.kitchen.name}` : "Food Feed");
    const description = r.kitchen?.name ? `Watch ${r.kitchen.name} on the FreshBhoj Food Feed.` : "Watch on the FreshBhoj Food Feed.";
    return { title, description, robots: { index: true, follow: true }, openGraph: { title, description, ...(r.thumbnailUrl ? { images: [{ url: r.thumbnailUrl }] } : {}) } };
  } catch {
    return { title: "Food Feed", robots: { index: true, follow: true } };
  }
}

export default function FeedPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh]" aria-hidden><Skeleton className="h-[60dvh] w-full" /></div>}>
      <FeedClient />
    </Suspense>
  );
}
