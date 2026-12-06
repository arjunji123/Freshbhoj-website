import type { Metadata } from "next";
import AuditLogClient from "./AuditLogClient";

export const metadata: Metadata = { title: "Audit log" };

export default function Page() {
  return <AuditLogClient />;
}
