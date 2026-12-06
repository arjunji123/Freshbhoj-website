/**
 * Admin permission vocabulary for the UI. MIRRORS `freshbhoj backend/src/modules/admin/core/admin-permissions.ts`
 * (resources + actions). The backend matrix is the only place that decides who may do what; the UI just asks
 * `can("resource:action")` with the SAME names. `e2e/specs/admin-role-ui.spec.ts` fails if a name used anywhere under
 * `app/admin` / `lib/admin` is not declared in the backend file, or if this list drifts from it.
 */
export const ADMIN_RESOURCES = [
  "dashboard", "users", "kitchens", "orders", "subscriptions", "catalog", "content", "moderation", "support",
  "ops", "payments", "reports", "ledger", "audit", "bhojai", "security", "platform", "config", "staff",
] as const;
export type AdminResource = (typeof ADMIN_RESOURCES)[number];

export const ADMIN_ACTIONS = ["read", "write", "delete", "money", "hide"] as const;
export type AdminAction = (typeof ADMIN_ACTIONS)[number];

/** `"orders:money"`. Typos are compile errors. */
export type AdminPerm = `${AdminResource}:${AdminAction}`;

/** Shown as the tooltip of a control that is disabled (instead of hidden) for the current role. */
export const permDeniedMessage = (role?: string | null) => `Your role${role ? ` (${role.charAt(0)}${role.slice(1).toLowerCase()})` : ""} cannot do this`;
