import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "./cn";

const LINK = "font-semibold text-[#0F1F1A] underline-offset-2 hover:text-[#0C6446] hover:underline";

/** Link that opens the kitchen detail drawer on /admin/kitchens. Safe to render inside clickable rows (stops propagation). */
export function KitchenLink({ id, children, className }: { id: string | null | undefined; children?: ReactNode; className?: string }) {
  if (!id) return <span className="text-[#8A9791]">{children ?? "—"}</span>;
  return (
    <Link href={`/admin/kitchens?open=${id}`} onClick={(e) => e.stopPropagation()} className={cn(LINK, className)}>
      {children ?? "Kitchen"}
    </Link>
  );
}

/** Link that opens the customer detail drawer on /admin/users. */
export function UserLink({ id, children, className }: { id: string | null | undefined; children?: ReactNode; className?: string }) {
  if (!id) return <span className="text-[#8A9791]">{children ?? "—"}</span>;
  return (
    <Link href={`/admin/users?open=${id}`} onClick={(e) => e.stopPropagation()} className={cn(LINK, className)}>
      {children ?? "Customer"}
    </Link>
  );
}

/** Link that opens the meal detail drawer on /admin/meals. */
export function MealLink({ id, children, className }: { id: string | null | undefined; children?: ReactNode; className?: string }) {
  if (!id) return <span className="text-[#8A9791]">{children ?? "—"}</span>;
  return (
    <Link href={`/admin/meals?open=${id}`} onClick={(e) => e.stopPropagation()} className={cn(LINK, className)}>
      {children ?? "Meal"}
    </Link>
  );
}
