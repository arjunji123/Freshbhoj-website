"use client";
// Small helpers shared by the Growth / Support / Waitlist sections (coupons, banners, ads, referrals, premium, fssai, support, waitlist).
import { useCallback, useMemo, type ReactNode } from "react";
import { AdminApiError, type QueryParams } from "../../../lib/admin/adminApi";
import { useUrlState } from "../../../lib/admin/useUrlState";
import type { SortState } from "../_ui";
import { cn } from "../_ui/cn";
import { KitchenLink, UserLink } from "../_ui/links";

/** URL-backed list state: page, limit, sort and any other params become the API query. */
export function useListQuery(defaults: { limit?: number; sort?: string; order?: "asc" | "desc" } = {}, extra: QueryParams = {}) {
  const url = useUrlState({ limit: defaults.limit ?? 20 });
  const limit = url.getNumber("limit", defaults.limit ?? 20);
  const page = url.getNumber("page", 1);
  const sortKey = url.get("sort");
  const order = (url.get("order") || "asc") as "asc" | "desc";
  const sort: SortState | null = sortKey ? { key: sortKey, order } : defaults.sort ? { key: defaults.sort, order: defaults.order ?? "desc" } : null;
  const extraKey = JSON.stringify(extra);
  const query = useMemo<QueryParams>(() => {
    const p: QueryParams = { ...url.params, ...JSON.parse(extraKey), page, limit };
    delete p.open;
    delete p.tab;
    delete p.top;
    if (sort) {
      p.sort = sort.key;
      p.order = sort.order;
    }
    return p;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url.params, extraKey, page, limit, sort?.key, sort?.order]);
  const onSortChange = useCallback((s: SortState | null) => url.set({ sort: s?.key ?? null, order: s?.order ?? null }), [url]);
  return { url, query, sort, onSortChange, page, limit };
}

/** Two-line name cell: bold primary + muted secondary. */
export function Stack({ primary, secondary, className }: { primary: ReactNode; secondary?: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="truncate font-semibold text-[#0F1F1A]">{primary}</div>
      {secondary ? <div className="truncate text-[12.5px] text-[#6B7A74]">{secondary}</div> : null}
    </div>
  );
}

/** Deep link to a kitchen / user in the other admin sections (`?open=<id>`), via the shared link components. */
export function EntityLink({ kind, id, children, className }: { kind: "kitchens" | "users"; id: string; children: ReactNode; className?: string }) {
  return kind === "kitchens" ? <KitchenLink id={id} className={className}>{children}</KitchenLink> : <UserLink id={id} className={className}>{children}</UserLink>;
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-center justify-between gap-2 first:mt-0">
      <h3 className="text-[12px] font-bold uppercase tracking-wide text-[#8A9791]">{children}</h3>
      {action}
    </div>
  );
}

/** Pulls the field name out of validation messages so forms can show them inline. */
export function apiMessage(e: unknown): string {
  return e instanceof AdminApiError || e instanceof Error ? e.message : "Something went wrong";
}

/** `YYYY-MM-DDTHH:mm` (IST wall clock) from an ISO instant, for <input type="datetime-local">. */
export function toIstLocal(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 330 * 60000);
  return d.toISOString().slice(0, 16);
}
/** Inverse: IST wall-clock string -> ISO instant. */
export function fromIstLocal(local: string): string | undefined {
  if (!local) return undefined;
  const d = new Date(`${local}:00+05:30`);
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}
export const dayLabel = (iso: string) => new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(iso));
