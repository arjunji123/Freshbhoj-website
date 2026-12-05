import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Pre-Register",
  description: "Join the FreshBhoj waitlist as a food lover or register your kitchen for early access.",
  alternates: { canonical: "https://freshbhoj.com/pre-register" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
