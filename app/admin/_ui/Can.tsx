"use client";

import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { useAdminAuth } from "../../../lib/admin/AdminAuthProvider";
import { permDeniedMessage, type AdminPerm } from "../../../lib/admin/permissions";

/** `const gate = usePerm("coupons"...)` style helper: { allowed, title } for a permission. */
export function usePerm(perm?: AdminPerm) {
  const { can, me } = useAdminAuth();
  const allowed = !perm || can(perm);
  return { allowed, deniedTitle: allowed ? undefined : permDeniedMessage(me?.role) };
}

/**
 * Declare a control's permission once: children render only when the role has it.
 * `mode="disable"` keeps the layout stable and wraps the children in a disabled, tooltipped, non-interactive span.
 */
export function Can({ perm, children, fallback = null, mode = "hide" }: { perm: AdminPerm | AdminPerm[]; children: ReactNode; fallback?: ReactNode; mode?: "hide" | "disable" }) {
  const { can, me } = useAdminAuth();
  const perms = Array.isArray(perm) ? perm : [perm];
  const ok = perms.every((p) => can(p));
  if (ok) return <>{children}</>;
  if (mode === "disable") {
    return (
      <span title={permDeniedMessage(me?.role)} aria-disabled="true" className="inline-flex cursor-not-allowed opacity-50 [&>*]:pointer-events-none" data-perm-denied={perms.join(",")}>
        {children}
      </span>
    );
  }
  return <>{fallback}</>;
}

/**
 * Wraps a form's inputs: when the role lacks `perm` every field is disabled (native `<fieldset disabled>`), so a read-only
 * role can still open a record to look at it. Pair the Save button with `perm` so it disappears.
 */
export function PermFieldset({ perm, children, className }: { perm: AdminPerm; children: ReactNode; className?: string }) {
  const { allowed } = usePerm(perm);
  if (allowed) return <>{children}</>;
  return (
    <fieldset disabled className={`m-0 min-w-0 border-0 p-0 ${className ?? ""}`} data-perm-denied={perm}>
      {children}
    </fieldset>
  );
}

/** Tidy stand-in for a page/section that is nothing but a write tool (composer etc.) when the role is read-only. */
export function ReadOnlyNotice({ children }: { children: ReactNode }) {
  const { me } = useAdminAuth();
  return (
    <div className="adm-card flex items-start gap-3 p-4 text-[13.5px] text-[#4A5A54]" role="status" data-testid="adm-readonly-notice">
      <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#6B7A74]" aria-hidden />
      <p>{children} <span className="text-[#6B7A74]">Your role ({me?.role ? me.role.charAt(0) + me.role.slice(1).toLowerCase() : "read-only"}) can view this area only.</span></p>
    </div>
  );
}
