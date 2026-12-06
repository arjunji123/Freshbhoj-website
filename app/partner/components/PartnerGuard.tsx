"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useKitchenAuth } from "../../../lib/KitchenAuthProvider";
import { wasSuspended } from "../../../lib/kitchenApi";
import { Spinner } from "./ui";
import PartnerShell from "./PartnerShell";

function FullScreenLoader() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[#F3F8F8]">
      <Spinner className="w-8 h-8 text-[#12865F]" />
    </div>
  );
}

/**
 * Routes by `onboarding.status`, not just "has a token" — a kitchen mid-way
 * through onboarding always lands back on the wizard, an approved one always
 * lands in the dashboard shell, and a signed-out visitor is sent to the
 * shared `/signin` page.
 */
export default function PartnerGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isLoading, isAuthenticated, onboarding } = useKitchenAuth();

  const isOnboardingPage = pathname === "/partner/onboarding";
  const isSuspendedPage = pathname === "/partner/suspended";
  const isActive = onboarding?.status === "ACTIVE";
  // The review step explicitly sends a kitchen to add its first dish before it
  // can submit — "you can add your menu anytime, even while waiting for
  // approval" only holds if the guard actually lets them through to it.
  const hasKitchen = Boolean(onboarding?.kitchenId);
  const isPreApprovalMenuAccess =
    hasKitchen &&
    (pathname?.startsWith("/partner/menu") ||
      pathname?.startsWith("/partner/stories") ||
      pathname?.startsWith("/partner/fssai-assistance") ||
      pathname?.startsWith("/partner/bhojai") ||
      pathname?.startsWith("/partner/support"));

  useEffect(() => {
    if (isLoading) return;

    if (!isAuthenticated) {
      if (isSuspendedPage) return;
      router.replace(wasSuspended() ? "/partner/suspended" : "/signin");
      return;
    }

    if (isSuspendedPage) {
      router.replace("/partner/dashboard");
      return;
    }

    if (isActive && isOnboardingPage) {
      router.replace(isActive ? "/partner/dashboard" : "/partner/onboarding");
      return;
    }

    if (!isActive && !isOnboardingPage && !isPreApprovalMenuAccess) {
      router.replace("/partner/onboarding");
    }
  }, [isLoading, isAuthenticated, isActive, isOnboardingPage, isSuspendedPage, isPreApprovalMenuAccess, router]);

  if (!isLoading && !isAuthenticated && isSuspendedPage) return <>{children}</>;
  if (isLoading || !isAuthenticated) return <FullScreenLoader />;

  if (isActive) {
    // Approval can land here while the tab is still sitting on the wizard
    // (e.g. right after the dev "simulate approve" button) — bounce to the
    // dashboard rather than rendering the onboarding page inside the shell.
    if (isOnboardingPage) return <FullScreenLoader />;
    return <PartnerShell>{children}</PartnerShell>;
  }

  if (isOnboardingPage) return <>{children}</>;
  if (isPreApprovalMenuAccess) return <PartnerShell>{children}</PartnerShell>;
  return <FullScreenLoader />;
}
