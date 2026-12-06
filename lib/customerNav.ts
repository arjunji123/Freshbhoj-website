import type { ComponentType } from "react";
import { Clapperboard, Compass, Heart, UserCheck, UserRound, Wallet, Receipt, CalendarClock } from "lucide-react";
import BhojFitIcon from "../app/Components/BhojFitIcon";

/**
 * Single source of truth for the customer-area navigation. To add a page, create
 * `app/(customer)/<route>/page.tsx` and (if it needs a nav entry) add one item here.
 * `/bhojfit` is the marketing page, so the signed-in Bhoj Fit area lives at `/my-fit`.
 */
export interface CustomerNavItem {
  key: string;
  label: string;
  href: string;
  icon: ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  /** Show in the mobile bottom tab bar (keep to 6 or fewer). */
  mobileTab?: boolean;
  /** Short label for the tab bar when `label` is too long. */
  shortLabel?: string;
  /** `primary` = inline in the desktop navbar; `menu` = lives in the avatar dropdown (and Profile page). */
  placement: "primary" | "menu";
}

export const CUSTOMER_NAV: CustomerNavItem[] = [
  { key: "explore", label: "Explore", href: "/explore", icon: Compass, mobileTab: true, placement: "primary" },
  { key: "feed", label: "Food Feed", shortLabel: "Feed", href: "/feed", icon: Clapperboard, mobileTab: true, placement: "primary" },
  { key: "bhoj-fit", label: "Bhoj Fit", href: "/my-fit", icon: BhojFitIcon, placement: "primary" },
  { key: "orders", label: "Orders", href: "/orders", icon: Receipt, mobileTab: true, placement: "primary" },
  { key: "subscriptions", label: "Subscriptions", shortLabel: "Plans", href: "/subscriptions", icon: CalendarClock, mobileTab: true, placement: "primary" },
  { key: "favourites", label: "Favourites", href: "/favourites", icon: Heart, placement: "menu" },
  { key: "following", label: "Following", href: "/following", icon: UserCheck, placement: "menu" },
  { key: "wallet", label: "Wallet", href: "/wallet", icon: Wallet, mobileTab: true, placement: "menu" },
  { key: "profile", label: "Profile", href: "/profile", icon: UserRound, mobileTab: true, placement: "menu" },
];

/** Where the top bar's cart badge, bell and search send people. Pages are built by the commerce / browse agents. */
export const CUSTOMER_ROUTES = {
  home: "/explore",
  cart: "/cart",
  notifications: "/notifications",
  profile: "/profile",
  /** Search submits to `${search}?q=<text>`. */
  search: "/explore",
} as const;

export function isNavActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export { isGuestBrowsable } from "./guestGate";
