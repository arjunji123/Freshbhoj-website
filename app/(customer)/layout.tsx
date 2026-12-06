import type { Metadata } from "next";
import CustomerShell from "./CustomerShell";
import MaintenanceGate from "../../lib/MaintenanceGate";

export const metadata: Metadata = {
  title: { default: "FreshBhoj", template: "%s | FreshBhoj" },
  robots: { index: false, follow: false },
};

/**
 * Wraps every signed-in customer page. The `CustomerAuthProvider` lives in the root
 * layout (the marketing header and /signin need it too), so this only adds the guard + shell.
 */
export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return (
    <MaintenanceGate>
      <CustomerShell>{children}</CustomerShell>
    </MaintenanceGate>
  );
}
