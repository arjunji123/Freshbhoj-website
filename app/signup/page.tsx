import type { Metadata } from "next";
import { Suspense } from "react";
import SignUpFlow from "../Components/auth/SignUpFlow";

export const metadata: Metadata = {
  title: "Sign up",
  description: "Create your FreshBhoj account as a user or register your kitchen.",
  alternates: { canonical: "https://freshbhoj.com/signup" },
};

export default function SignUpPage() {
  return (
    <Suspense>
      <SignUpFlow />
    </Suspense>
  );
}
