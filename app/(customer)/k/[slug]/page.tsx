import type { Metadata } from "next";
import KitchenClient from "./KitchenClient";

export const metadata: Metadata = { title: "Kitchen" };

export default async function KitchenPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <KitchenClient slug={decodeURIComponent(slug)} />;
}
