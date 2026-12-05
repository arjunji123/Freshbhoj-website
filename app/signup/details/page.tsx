import type { Metadata } from "next";
import DetailsWizard from "./DetailsWizard";

export const metadata: Metadata = {
  title: "Complete your profile",
  robots: { index: false, follow: false },
};

export default function SignUpDetailsPage() {
  return <DetailsWizard />;
}
