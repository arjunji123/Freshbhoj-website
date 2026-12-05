import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How FreshBhoj collects, uses and protects your personal data.",
  alternates: { canonical: "https://freshbhoj.com/privacy-policy" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
