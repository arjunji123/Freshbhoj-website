"use client";

import { useState, type ReactNode } from "react";
import { Ban, LogOut, ShieldCheck, Trash2, UserCheck } from "lucide-react";
import { AdminApiError } from "../../../../lib/admin/adminApi";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { adminCache, useAdminMutation } from "../../../../lib/admin/useAdminQuery";
import { usersApi } from "../../../../lib/admin/api/users";
import { ConfirmDialog, type MenuItem } from "../../_ui";

export interface UserLite {
  id: string;
  name: string | null;
  phone: string;
  status: string;
  role: string;
}

export type UserAct = "ban" | "unban" | "logout" | "delete";

const label = (u: UserLite) => u.name || u.phone;

/** Ban / unban / force-logout / delete flows, shared by the row menu and the drawer. Admin-role users are protected. */
export function useUserActions(opts: { onDeleted?: (u: UserLite) => void } = {}) {
  const [pending, setPending] = useState<{ kind: UserAct; u: UserLite } | null>(null);
  const { can } = useAdminAuth();
  const write = can("users:write");
  const del = can("users:delete");

  const run = useAdminMutation(
    (v: { kind: UserAct; u: UserLite; reason?: string }) => {
      switch (v.kind) {
        case "ban":
          return usersApi.ban(v.u.id, v.reason ?? "");
        case "unban":
          return usersApi.unban(v.u.id);
        case "logout":
          return usersApi.forceLogout(v.u.id);
        case "delete":
          return usersApi.remove(v.u.id, v.u.phone);
      }
    },
    {
      successMessage: (r, v) =>
        v.kind === "ban" ? `${label(v.u)} banned` : v.kind === "unban" ? `${label(v.u)} can sign in again` : v.kind === "delete" ? "Account deleted and anonymised" : `Signed out ${(r as { revokedSessions?: number })?.revokedSessions ?? 0} session(s)`,
      invalidate: ["users"],
      onSuccess: (_r, v) => v.kind === "delete" && opts.onDeleted?.(v.u),
      // The state changed under us (409): close the dialog and reload so the menu reflects reality.
      onError: (e) => {
        if (e instanceof AdminApiError && e.status === 409) {
          setPending(null);
          adminCache.invalidate("users");
        }
      },
    },
  );

  const request = (kind: UserAct, u: UserLite) => {
    if (kind === "unban") run.mutate({ kind, u });
    else setPending({ kind, u });
  };

  const menu = (u: UserLite, extra: MenuItem[] = []): MenuItem[] => {
    const admin = u.role === "ADMIN";
    const gone = u.status === "DELETED";
    return [
      ...extra,
      { label: "Ban user…", icon: <Ban />, tone: "danger", hidden: !write || admin || gone || u.status === "BANNED", separator: extra.length > 0, onClick: () => request("ban", u) },
      { label: "Unban user", icon: <UserCheck />, hidden: !write || u.status !== "BANNED", separator: extra.length > 0, onClick: () => request("unban", u) },
      { label: "Force logout", icon: <LogOut />, hidden: !write || gone, onClick: () => request("logout", u) },
      { label: "Admin account (protected)", icon: <ShieldCheck />, hidden: !admin, disabled: true, separator: true },
      { label: "Delete account…", icon: <Trash2 />, tone: "danger", hidden: !del || admin || gone, separator: true, onClick: () => request("delete", u) },
    ];
  };

  const u = pending?.u;
  const close = () => setPending(null);
  const go = (reason?: string) => run.mutateAsync({ kind: pending!.kind, u: pending!.u, reason });
  const is = (k: UserAct) => pending?.kind === k;

  const dialogs: ReactNode = (
    <>
      <ConfirmDialog
        open={is("ban")}
        onClose={close}
        tone="danger"
        title={`Ban ${u ? label(u) : "user"}?`}
        description="They are signed out everywhere and cannot sign in until you unban them."
        confirmLabel="Ban user"
        reason="required"
        reasonMinLength={5}
        onConfirm={go}
      />
      <ConfirmDialog
        open={is("logout")}
        onClose={close}
        title={`Sign ${u ? label(u) : "user"} out everywhere?`}
        description="All of their sessions are revoked. They sign in again with a fresh OTP."
        confirmLabel="Force logout"
        onConfirm={go}
      />
      <ConfirmDialog
        open={is("delete")}
        onClose={close}
        tone="danger"
        title={`Delete ${u ? label(u) : "account"}?`}
        description="The account is anonymised (name, phone, email, addresses, cards, favourites and sessions are erased). Orders and reviews stay for accounting. This cannot be undone. It is refused while the user has orders in progress, live subscriptions, wallet money or owns a kitchen listing."
        requirePhrase={u?.phone}
        confirmLabel="Delete account"
        onConfirm={go}
      />
    </>
  );
  return { request, menu, dialogs, busy: run.loading };
}
