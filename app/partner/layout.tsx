import type { Metadata } from "next";
import { KitchenAuthProvider } from "../../lib/KitchenAuthProvider";
import PartnerGuard from "./components/PartnerGuard";

export const metadata: Metadata = {
  title: "Kitchen Partner",
  robots: { index: false, follow: false },
};

export default function PartnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <KitchenAuthProvider>
      <PartnerGuard>{children}</PartnerGuard>
    </KitchenAuthProvider>
  );
}
