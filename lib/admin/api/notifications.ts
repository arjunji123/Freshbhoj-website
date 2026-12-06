import { adminGet, adminPost } from "../adminApi";

export type BroadcastAudience = "ALL_USERS" | "ALL_KITCHENS" | "CITY";
export interface AudienceInfo {
  audience: BroadcastAudience;
  city: string | null;
  customers: { count: number; deliverable: boolean; reason?: string };
  kitchens: { count: number; deliverable: boolean; channel?: string };
}
export interface BroadcastInput {
  audience: BroadcastAudience;
  city?: string;
  title: string;
  body: string;
}
export type BroadcastResult = AudienceInfo & {
  dryRun: boolean;
  delivered: boolean;
  delivery: string;
  preview?: { title: string; body: string };
  deliveredToKitchens?: number;
  customersNotReached?: number;
  note?: string;
};
export const notificationsApi = {
  audience: (audience: BroadcastAudience, city: string | undefined, signal?: AbortSignal) =>
    adminGet<AudienceInfo>("/admin/content/notifications/audience", { audience, city }, { signal }),
  /** confirm=false is a dry run. */
  broadcast: (dto: BroadcastInput, confirm: boolean) => adminPost<BroadcastResult>(`/admin/content/notifications/broadcast${confirm ? "?confirm=true" : ""}`, dto),
};
