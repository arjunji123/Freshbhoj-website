"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { useCustomerAuth } from "./CustomerAuthProvider";

function FullScreenLoader() {
  return (
    <div className="min-h-[60vh] w-full flex items-center justify-center" role="status" aria-label="Loading">
      <Loader2 className="w-8 h-8 text-[#12865F] animate-spin" />
    </div>
  );
}

/**
 * Guard for signed-in pages. Anonymous visitors go to `/signin?next=<this page>`,
 * accounts whose profile is unfinished go to `/signup/details` (unless
 * `allowPending`, which the details page itself uses). `allowGuest` lets signed-out visitors view the page
 * (public browsing pages); signed-in-but-unfinished accounts are still sent to finish their profile.
 */
export default function RequireCustomer({ children, allowPending = false, allowGuest = false }: { children: React.ReactNode; allowPending?: boolean; allowGuest?: boolean }) {
  const { status } = useCustomerAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous" && !allowGuest) {
      const next = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/signin${next}`);
    } else if (status === "pending" && !allowPending) {
      // Keep where they were headed (public pages are browsable while the profile is unfinished).
      router.replace(allowGuest && pathname ? `/signup/details?next=${encodeURIComponent(pathname)}` : "/signup/details");
    }
  }, [status, allowPending, allowGuest, pathname, router]);

  if (status === "authenticated" || (status === "pending" && allowPending)) return <>{children}</>;
  // Public pages render straight away (also while a stored session is still being restored).
  if (allowGuest && (status === "anonymous" || status === "loading")) return <>{children}</>;
  return <FullScreenLoader />;
}
