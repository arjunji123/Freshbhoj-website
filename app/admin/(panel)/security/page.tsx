import type { Metadata } from "next";
import SecurityClient from "./SecurityClient";

export const metadata: Metadata = { title: "Security" };

export default function Page() {
  return <SecurityClient />;
}
