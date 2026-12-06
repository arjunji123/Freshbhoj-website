import type { Metadata } from "next";
import StaffClient from "./StaffClient";

export const metadata: Metadata = { title: "Staff" };

export default function Page() {
  return <StaffClient />;
}
