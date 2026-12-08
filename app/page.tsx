import type { Metadata } from "next";
import { Hero, HowItWorks, FitPromo, VerifiedKitchens, TiffinWeek, ForKitchens, BhojuIntro, Footer } from "./Components";

export const metadata: Metadata = {
  alternates: { canonical: "https://freshbhoj.com" },
};

export default function Home() {
  return (
    <main>
      <Hero />
      <HowItWorks />
      <FitPromo />
      <VerifiedKitchens />
      <TiffinWeek />
      <ForKitchens />
      <BhojuIntro />
      <Footer />
    </main>
  );
}
