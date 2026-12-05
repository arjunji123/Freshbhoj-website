import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms that apply when you use FreshBhoj as a customer or kitchen partner.",
  alternates: { canonical: "https://freshbhoj.com/terms-of-service" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
