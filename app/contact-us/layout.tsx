import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Get in touch with the FreshBhoj team for support, partnerships, press or feedback.",
  alternates: { canonical: "https://freshbhoj.com/contact-us" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
