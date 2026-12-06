import type { Metadata } from "next";
import CategoryClient from "./CategoryClient";

export const metadata: Metadata = { title: "Category", robots: { index: true, follow: true } };

export default async function CategoryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CategoryClient slug={decodeURIComponent(id)} />;
}
