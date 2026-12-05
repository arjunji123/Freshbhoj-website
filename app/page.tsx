import type { Metadata } from "next";
import { Hero, Features, VerifiedKitchens, FitPromo, BhojuIntro, Footer } from "./Components";

export const metadata: Metadata = {
  alternates: { canonical: "https://freshbhoj.com" },
};

export default function Home() {
  return (
    <main>
      <Hero />
      <Features />
      <VerifiedKitchens />
      <FitPromo />
      <BhojuIntro />
      <Footer />
    </main>
  );
}
