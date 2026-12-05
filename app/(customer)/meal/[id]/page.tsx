import type { Metadata } from "next";
import MealClient from "./MealClient";

export const metadata: Metadata = { title: "Dish" };

export default async function MealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <MealClient id={id} />;
}
