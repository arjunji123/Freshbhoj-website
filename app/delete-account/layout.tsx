import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Delete Your Account",
  description: "How to delete your FreshBhoj account and what happens to your data.",
  alternates: { canonical: "https://freshbhoj.com/delete-account" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
