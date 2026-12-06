import type { Metadata } from "next";
import AccountClient from "./AccountClient";

export const metadata: Metadata = { title: "My account" };

export default function Page() {
  return <AccountClient />;
}
