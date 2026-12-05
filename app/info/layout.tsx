import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "How FreshBhoj Works",
  description: "A plain-language guide for the people who order food and the kitchens that cook it.",
  alternates: { canonical: "https://freshbhoj.com/info" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
