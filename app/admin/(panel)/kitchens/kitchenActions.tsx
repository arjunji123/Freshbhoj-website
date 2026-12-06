"use client";

import { useState, type ReactNode } from "react";
import { Ban, CheckCircle2, LogOut, PauseCircle, PlayCircle, RotateCcw, ShieldCheck, ShieldOff, Trash2, XCircle } from "lucide-react";
import { AdminApiError } from "../../../../lib/admin/adminApi";
import { useAdminAuth } from "../../../../lib/admin/AdminAuthProvider";
import { adminCache, useAdminMutation } from "../../../../lib/admin/useAdminQuery";
import { kitchensApi } from "../../../../lib/admin/api/kitchens";
import { Checkbox, ConfirmDialog, type MenuItem } from "../../_ui";

/** The minimum a kitchen needs for the state-dependent action menu. */
export interface KitchenLite {
  id: string;
  name: string;
  slug: string;
  status: string;
  accountStatus: string | null;
  isVerified: boolean;
}

export type KitchenAct = "approve" | "reject" | "activate" | "deactivate" | "suspend" | "unsuspend" | "verify" | "unverify" | "logout" | "delete";

interface Pending {
  kind: KitchenAct;
  k: KitchenLite;
}

const SUCCESS: Record<KitchenAct, string> = {
  approve: "Kitchen approved and live",
  reject: "Application rejected",
  activate: "Kitchen is live again",
  deactivate: "Kitchen deactivated",
  suspend: "Kitchen suspended",
  unsuspend: "Suspension lifted",
  verify: "Kitchen verified",
  unverify: "Verification removed",
  logout: "Partner signed out everywhere",
  delete: "Kitchen deleted",
};

/**
 * One place for every kitchen state transition: builds the row/drawer menu from the kitchen's state and renders the
 * matching confirm dialogs (reasons min 5 chars, typed slug for delete). 409 messages from the API are toasted as-is.
 */
export function useKitchenActions(opts: { onDeleted?: (k: KitchenLite) => void } = {}) {
  const [pending, setPending] = useState<Pending | null>(null);
  const [deleteAccount, setDeleteAccount] = useState(false);
  const { can } = useAdminAuth();
  const write = can("kitchens:write");
  const del = can("kitchens:delete");

  const run = useAdminMutation(
    async (v: { kind: KitchenAct; k: KitchenLite; reason?: string; deleteAccount?: boolean }) => {
      const { kind, k, reason } = v;
      switch (kind) {
        case "approve":
          return kitchensApi.approve(k.id);
        case "reject":
          return kitchensApi.reject(k.id, reason ?? "");
        case "activate":
          return kitchensApi.activate(k.id);
        case "deactivate":
          return kitchensApi.deactivate(k.id, reason);
        case "suspend":
          return kitchensApi.suspend(k.id, reason ?? "");
        case "unsuspend":
          return kitchensApi.unsuspend(k.id);
        case "verify":
          return kitchensApi.setVerified(k.id, true);
        case "unverify":
          return kitchensApi.setVerified(k.id, false);
        case "logout":
          return kitchensApi.forceLogout(k.id);
        case "delete":
          return kitchensApi.remove(k.id, k.slug, !!v.deleteAccount);
      }
    },
    {
      successMessage: (_r, v) => `${SUCCESS[v.kind]}: ${v.k.name}`,
      invalidate: ["kitchens", "meals"],
      onSuccess: (_r, v) => v.kind === "delete" && opts.onDeleted?.(v.k),
      // The state changed under us (409): close the dialog and reload so the menu reflects reality.
      onError: (e) => {
        if (e instanceof AdminApiError && e.status === 409) {
          setPending(null);
          adminCache.invalidate("kitchens");
        }
      },
    },
  );

  const request = (kind: KitchenAct, k: KitchenLite) => {
    setDeleteAccount(false);
    // Reversible, low-risk ones run straight away; the rest ask first.
    if (kind === "verify" || kind === "unverify" || kind === "unsuspend" || kind === "activate") run.mutate({ kind, k });
    else setPending({ kind, k });
  };

  /** State-aware menu. `extra` items (Open, Edit...) are prepended by the caller. */
  const menu = (k: KitchenLite, extra: MenuItem[] = []): MenuItem[] => {
    const under = k.accountStatus === "UNDER_REVIEW";
    // Read-only roles see only the caller's own items (Open, ...): the API would answer 403 to the rest anyway.
    if (!write && !del) return extra;
    return [
      ...extra,
      { label: "Approve application", icon: <CheckCircle2 />, hidden: !write || !under, separator: extra.length > 0, onClick: () => request("approve", k) },
      { label: "Reject application…", icon: <XCircle />, hidden: !write || !under, tone: "danger", onClick: () => request("reject", k) },
      { label: "Activate", icon: <PlayCircle />, hidden: !write || k.status !== "PAUSED", onClick: () => request("activate", k) },
      { label: "Deactivate (pause)", icon: <PauseCircle />, hidden: !write || k.status !== "ACTIVE", onClick: () => request("deactivate", k) },
      { label: k.isVerified ? "Remove verification" : "Mark verified", icon: k.isVerified ? <ShieldOff /> : <ShieldCheck />, hidden: !write, separator: true, onClick: () => request(k.isVerified ? "unverify" : "verify", k) },
      { label: "Lift suspension", icon: <RotateCcw />, hidden: !write || k.status !== "SUSPENDED", onClick: () => request("unsuspend", k) },
      { label: "Suspend…", icon: <Ban />, hidden: !write || k.status === "SUSPENDED", tone: "danger", onClick: () => request("suspend", k) },
      { label: "Force logout partner", icon: <LogOut />, hidden: !write || !k.accountStatus, onClick: () => request("logout", k) },
      { label: "Delete permanently…", icon: <Trash2 />, tone: "danger", hidden: !del, separator: true, onClick: () => request("delete", k) },
    ];
  };

  const k = pending?.k;
  const close = () => setPending(null);
  const go = (reason?: string) => run.mutateAsync({ kind: pending!.kind, k: pending!.k, reason, deleteAccount });
  const is = (kind: KitchenAct) => pending?.kind === kind;

  const dialogs: ReactNode = (
      <>
        <ConfirmDialog
          open={is("approve")}
          onClose={close}
          title={`Approve ${k?.name ?? "kitchen"}?`}
          description="The kitchen goes live and is marked verified, the partner is moved to Active and can start taking orders."
          confirmLabel="Approve & go live"
          onConfirm={go}
        />
        <ConfirmDialog
          open={is("reject")}
          onClose={close}
          tone="danger"
          title={`Reject ${k?.name ?? "application"}?`}
          description="The partner returns to onboarding and sees your reason, so explain what to fix."
          confirmLabel="Reject application"
          reason="required"
          reasonMinLength={5}
          reasonLabel="Reason shown to the partner"
          onConfirm={go}
        />
        <ConfirmDialog
          open={is("deactivate")}
          onClose={close}
          title={`Deactivate ${k?.name ?? "kitchen"}?`}
          description="The kitchen is hidden from customers and stops accepting orders until you activate it again."
          confirmLabel="Deactivate"
          reason
          onConfirm={go}
        />
        <ConfirmDialog
          open={is("suspend")}
          onClose={close}
          tone="danger"
          title={`Suspend ${k?.name ?? "kitchen"}?`}
          description="Blocks the kitchen and its partner account, hides it from customers and signs the partner out everywhere."
          confirmLabel="Suspend kitchen"
          reason="required"
          reasonMinLength={5}
          onConfirm={go}
        />
        <ConfirmDialog
          open={is("logout")}
          onClose={close}
          title={`Sign out ${k?.name ?? "partner"} everywhere?`}
          description="Every partner session is revoked. They will need a fresh OTP to get back in."
          confirmLabel="Force logout"
          onConfirm={go}
        />
        <ConfirmDialog
          open={is("delete")}
          onClose={close}
          tone="danger"
          title={`Delete ${k?.name ?? "kitchen"} permanently?`}
          description={
            <div className="space-y-3">
              <p>
                This erases the kitchen with its meals, reels, stories and wallet. It is refused if the kitchen has any orders or subscriptions (suspend it instead) or if its wallet is not empty.
              </p>
              <Checkbox checked={deleteAccount} onChange={setDeleteAccount} label="Also delete the partner account" />
            </div>
          }
          requirePhrase={k?.slug}
          confirmLabel="Delete kitchen"
          onConfirm={go}
        />
      </>
  );

  return { request, menu, dialogs, busy: run.loading };
}
