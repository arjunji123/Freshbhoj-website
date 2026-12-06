import type { Metadata } from "next";
import { Suspense } from "react";
import ExploreClient from "./ExploreClient";
import { MealGridSkeleton } from "../_browse/ui";

export const metadata: Metadata = {
  title: "Explore",
  description: "Browse fresh home-cooked meals and verified kitchens near you on FreshBhoj.",
  robots: { index: true, follow: true },
};

export default function ExplorePage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh]" aria-hidden><MealGridSkeleton count={8} /></div>}>
      <ExploreClient />
    </Suspense>
  );
}
