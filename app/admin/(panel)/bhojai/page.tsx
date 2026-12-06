import type { Metadata } from "next";
import BhojAiClient from "./BhojAiClient";

export const metadata: Metadata = { title: "BhojAI" };

export default function Page() {
  return <BhojAiClient />;
}
