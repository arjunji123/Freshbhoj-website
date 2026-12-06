import type { Metadata, Viewport } from "next";
import AdminProviders from "./AdminProviders";
import "./admin.css";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s | FreshBhoj Admin" },
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};
export const viewport: Viewport = { themeColor: "#F6F8F7" };

/** Whole /admin tree: noindex, own providers, no marketing chrome (splash / Bhoju / navbar are excluded elsewhere). */
export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="adm-root">
      <AdminProviders>{children}</AdminProviders>
    </div>
  );
}
