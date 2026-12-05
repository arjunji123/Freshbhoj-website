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
 * `allowPending`, which the details page itself uses).
 */
export default function RequireCustomer({ children, allowPending = false }: { children: React.ReactNode; allowPending?: boolean }) {
  const { status } = useCustomerAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") {
      const next = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
      router.replace(`/signin${next}`);
    } else if (status === "pending" && !allowPending) {
      router.replace("/signup/details");
    }
  }, [status, allowPending, pathname, router]);

  if (status === "authenticated" || (status === "pending" && allowPending)) return <>{children}</>;
  return <FullScreenLoader />;
}
