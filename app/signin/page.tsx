import type { Metadata } from "next";
import { Suspense } from "react";
import SignInFlow from "../Components/auth/SignInFlow";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to FreshBhoj with your phone number.",
  robots: { index: false, follow: true },
  alternates: { canonical: "https://freshbhoj.com/signin" },
};

export default function SignInPage() {
  return (
    <Suspense>
      <SignInFlow />
    </Suspense>
  );
}
