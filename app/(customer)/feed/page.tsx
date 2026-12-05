import type { Metadata } from "next";
import { Suspense } from "react";
import FeedClient from "./FeedClient";

export const metadata: Metadata = { title: "Food Feed" };

export default function FeedPage() {
  return (
    <Suspense fallback={null}>
      <FeedClient />
    </Suspense>
  );
}
