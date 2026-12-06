import type { AdminPerm } from "../../../lib/admin/permissions";
import { Bot, BookOpenCheck, KeyRound, UserCog, BarChart3, Bell, BellRing, Crown, Banknote, BadgeCheck, GalleryHorizontal, CalendarClock, ChefHat, ClipboardList, CreditCard, FileClock, Film, Gift, Hourglass, Image as ImageIcon, LayoutDashboard, LifeBuoy, Megaphone, Settings, Star, Tag, Users, UtensilsCrossed, Wallet, type LucideIcon } from "lucide-react";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** One-line summary used by the placeholder pages and quick search. */
  description: string;
  /** Permission needed to see this page (`resource:action`, from /admin/auth/me). Omitted = everyone signed in. */
  perm?: AdminPerm;
}
export interface AdminNavSection {
  /** Omit for the top (Overview) group. */
  title?: string;
  items: AdminNavItem[];
}

/** THE single place that lists admin sections. Add a page = add one item here. */
export const ADMIN_NAV: AdminNavSection[] = [
  { items: [{ label: "Overview", href: "/admin", icon: LayoutDashboard, description: "Business health at a glance.", perm: "dashboard:read" }] },
  {
    title: "Operations",
    items: [
      { label: "Kitchens", href: "/admin/kitchens", icon: ChefHat, description: "Review, approve and manage kitchen partners.", perm: "kitchens:read" },
      { label: "Users", href: "/admin/users", icon: Users, description: "Customers, their activity and account status.", perm: "users:read" },
      { label: "Orders", href: "/admin/orders", icon: ClipboardList, description: "Every order across kitchens, with status and refunds.", perm: "orders:read" },
      { label: "Subscriptions", href: "/admin/subscriptions", icon: CalendarClock, description: "Meal subscriptions and their schedules.", perm: "subscriptions:read" },
    ],
  },
  {
    title: "Money",
    items: [
      { label: "Payments", href: "/admin/payments", icon: CreditCard, description: "Payment attempts, captures and refunds.", perm: "payments:read" },
      { label: "Payouts", href: "/admin/payouts", icon: Banknote, description: "Settlements to kitchen partners.", perm: "payments:read" },
      { label: "Withdrawals", href: "/admin/withdrawals", icon: Wallet, description: "Wallet withdrawal requests to review.", perm: "payments:read" },
      { label: "Ledger", href: "/admin/ledger", icon: BookOpenCheck, description: "Every wallet, coin and kitchen-wallet movement across users, with filters and CSV.", perm: "ledger:read" },
      { label: "Reports", href: "/admin/reports", icon: BarChart3, description: "Sales, commission, refunds, payouts and growth, with CSV export.", perm: "reports:read" },
    ],
  },
  {
    title: "Catalog & content",
    items: [
      { label: "Meals", href: "/admin/meals", icon: UtensilsCrossed, description: "Meals and dishes listed by kitchens.", perm: "catalog:read" },
      { label: "Reels", href: "/admin/reels", icon: Film, description: "Reels uploaded by kitchens, with moderation.", perm: "moderation:read" },
      { label: "Stories", href: "/admin/stories", icon: ImageIcon, description: "Short-lived stories and their moderation.", perm: "moderation:read" },
      { label: "Reviews", href: "/admin/reviews", icon: Star, description: "Customer reviews and ratings.", perm: "moderation:read" },
    ],
  },
  {
    title: "Growth",
    items: [
      { label: "Coupons", href: "/admin/coupons", icon: Tag, description: "Discount codes and their usage.", perm: "content:read" },
      { label: "Banners", href: "/admin/banners", icon: GalleryHorizontal, description: "Home banners shown in the app.", perm: "content:read" },
      { label: "Ads", href: "/admin/ads", icon: Megaphone, description: "Kitchen ad campaigns and approvals.", perm: "content:read" },
      { label: "Referrals", href: "/admin/referrals", icon: Gift, description: "Referral codes, rewards and abuse checks.", perm: "content:read" },
      { label: "Broadcasts", href: "/admin/broadcasts", icon: BellRing, description: "Announce to customers and kitchens: in-app and push, with segments and scheduling.", perm: "content:read" },
      { label: "Notifications", href: "/admin/notifications", icon: Bell, description: "Quick in-app message to kitchen partners.", perm: "content:read" },
      { label: "Premium", href: "/admin/premium", icon: Crown, description: "Kitchens on a paid premium plan.", perm: "content:read" },
    ],
  },
  {
    title: "Support & compliance",
    items: [
      { label: "FSSAI", href: "/admin/fssai", icon: BadgeCheck, description: "FSSAI licence submissions and verification.", perm: "support:read" },
      { label: "Support", href: "/admin/support", icon: LifeBuoy, description: "Support tickets and contact requests.", perm: "support:read" },
      { label: "BhojAI", href: "/admin/bhojai", icon: Bot, description: "Kitchen BhojAI conversations, tool calls and usage (read-only, phone numbers masked).", perm: "bhojai:read" },
      { label: "Waitlist", href: "/admin/waitlist", icon: Hourglass, description: "People waiting for launch in their city.", perm: "content:read" },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Staff", href: "/admin/staff", icon: UserCog, description: "Staff admins, roles and access codes (owner only).", perm: "staff:read" },
      { label: "Security", href: "/admin/security", icon: KeyRound, description: "OTP requests, login devices and sessions, with revoke and force logout.", perm: "security:read" },
      { label: "Audit log", href: "/admin/audit-log", icon: FileClock, description: "Who changed what, and when.", perm: "audit:read" },
      { label: "Settings", href: "/admin/settings", icon: Settings, description: "Platform configuration.", perm: "platform:read" },
    ],
  },
];

export const ADMIN_NAV_ITEMS: AdminNavItem[] = ADMIN_NAV.flatMap((s) => s.items);

export function isNavActive(href: string, pathname: string | null): boolean {
  if (!pathname) return false;
  return href === "/admin" ? pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`);
}

/** Section + item for a pathname (longest href match). */
export function findNav(pathname: string | null): { section?: AdminNavSection; item?: AdminNavItem } {
  if (!pathname) return {};
  let best: { section?: AdminNavSection; item?: AdminNavItem } = {};
  for (const section of ADMIN_NAV) for (const item of section.items) if (isNavActive(item.href, pathname) && (!best.item || item.href.length > best.item.href.length)) best = { section, item };
  return best;
}

