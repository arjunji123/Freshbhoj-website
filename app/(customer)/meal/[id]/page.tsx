import type { Metadata } from "next";
import MealClient from "./MealClient";
import { jsonLdString, mealJsonLd, type MealLd } from "../../../../lib/jsonLd";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;

/** Meal detail is a public endpoint, so the title/preview can be set server-side. Any failure falls back to a generic title. */
async function getMeal(id: string): Promise<MealLd | null> {
  if (!BASE_URL) return null;
  try {
    const res = await fetch(`${BASE_URL}/api/v1/meals/${encodeURIComponent(id)}`, { next: { revalidate: 300 } });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    return body?.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const meal = await getMeal(id);
  if (!meal?.name) return { title: "Dish", robots: { index: true, follow: true } };
  const title = meal.kitchen?.name ? `${meal.name} from ${meal.kitchen.name}` : meal.name;
  const description = meal.description?.slice(0, 160) || `Order ${meal.name} on FreshBhoj. Fresh home-cooked food from a verified kitchen.`;
  return { title, description, robots: { index: true, follow: true }, openGraph: { title, description, ...(meal.image ? { images: [{ url: meal.image, alt: meal.name }] } : {}) } };
}

export default async function MealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const meal = await getMeal(id);
  const ld = meal ? mealJsonLd(meal) : null;
  return (
    <>
      <MealClient id={id} />
      {ld ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(ld) }} /> : null}
    </>
  );
}
