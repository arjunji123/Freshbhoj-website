"use client";

import { useState, type ReactNode } from "react";
import { Eye, EyeOff, Star, Trash2 } from "lucide-react";
import { useAdminMutation } from "../../../../lib/admin/useAdminQuery";
import { catalogApi } from "../../../../lib/admin/api/catalog";
import { ConfirmDialog, type MenuItem } from "../../_ui";

export interface MealLite {
  id: string;
  name: string;
  slug: string;
  isAvailable: boolean;
  isBestseller: boolean;
}

/** Availability / bestseller toggles and the typed-slug delete, shared by the table and the drawer. */
export function useMealActions(opts: { onDeleted?: (m: MealLite) => void } = {}) {
  const [del, setDel] = useState<MealLite | null>(null);

  const availability = useAdminMutation((v: { m: MealLite; on: boolean }) => catalogApi.setAvailability(v.m.id, v.on), {
    successMessage: (_r, v) => `${v.m.name} is now ${v.on ? "visible to customers" : "hidden"}`,
    invalidate: ["meals"],
  });
  const bestseller = useAdminMutation((v: { m: MealLite; on: boolean }) => catalogApi.setBestseller(v.m.id, v.on), {
    successMessage: (_r, v) => (v.on ? `${v.m.name} marked as bestseller` : `${v.m.name} is no longer a bestseller`),
    invalidate: ["meals"],
  });
  const remove = useAdminMutation((m: MealLite) => catalogApi.remove(m.id, m.slug), {
    successMessage: (_r, m) => `${m.name} deleted`,
    invalidate: ["meals", "kitchens"],
    onSuccess: (_r, m) => opts.onDeleted?.(m),
  });

  const menu = (m: MealLite, extra: MenuItem[] = []): MenuItem[] => [
    ...extra,
    { label: m.isAvailable ? "Hide from customers" : "Make available", icon: m.isAvailable ? <EyeOff /> : <Eye />, perm: "catalog:write", separator: extra.length > 0, onClick: () => availability.mutate({ m, on: !m.isAvailable }) },
    { label: m.isBestseller ? "Remove bestseller" : "Mark as bestseller", icon: <Star />, perm: "catalog:write", onClick: () => bestseller.mutate({ m, on: !m.isBestseller }) },
    { label: "Delete permanently…", icon: <Trash2 />, perm: "catalog:delete", tone: "danger", separator: true, onClick: () => setDel(m) },
  ];

  const dialogs: ReactNode = (
    <ConfirmDialog
      open={!!del}
      onClose={() => setDel(null)}
      tone="danger"
      title={`Delete ${del?.name ?? "dish"}?`}
      description="Removes the dish and everything attached to it. If it has ever been ordered or delivered on a subscription, deletion is refused: hide it instead."
      requirePhrase={del?.slug}
      confirmLabel="Delete dish"
      onConfirm={() => remove.mutateAsync(del!)}
    />
  );

  return { menu, dialogs, setAvailability: availability.mutate, setBestseller: bestseller.mutate, requestDelete: setDel, busy: availability.loading || bestseller.loading };
}
