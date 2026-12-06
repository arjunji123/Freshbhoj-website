import { Suspense } from "react";
import { RequireAdmin } from "../../../lib/admin/AdminAuthProvider";
import AdminShell from "../_ui/AdminShell";
import { Skeleton } from "../_ui/Feedback";

/** Every authenticated admin page lives in this route group: guard + shell. */
export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAdmin>
      <AdminShell>
        <Suspense fallback={<Skeleton className="h-64 w-full" />}>{children}</Suspense>
      </AdminShell>
    </RequireAdmin>
  );
}
