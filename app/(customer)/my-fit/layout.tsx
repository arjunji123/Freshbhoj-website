import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Bhoj Fit",
  description: "High-protein, light and balanced meals from verified kitchens, with daily targets for your fitness goal.",
  robots: { index: true, follow: true },
};

export default function MyFitLayout({ children }: { children: React.ReactNode }) {
  return children;
}
