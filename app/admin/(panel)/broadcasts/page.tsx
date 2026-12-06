import type { Metadata } from "next";
import { Suspense } from "react";
import BroadcastsClient from "./BroadcastsClient";

export const metadata: Metadata = { title: "Broadcasts" };

export default function Page() {
  return (
    <Suspense fallback={null}>
      <BroadcastsClient />
    </Suspense>
  );
}
