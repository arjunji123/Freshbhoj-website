import { Bell, Crown, Banknote, BadgeCheck, GalleryHorizontal, CalendarClock, ChefHat, ClipboardList, CreditCard, FileClock, Film, Gift, Hourglass, Image as ImageIcon, LayoutDashboard, LifeBuoy, Megaphone, Settings, Star, Tag, Users, UtensilsCrossed, Wallet, type LucideIcon } from "lucide-react";

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  /** One-line summary used by the placeholder pages and quick search. */
  description: string;
}
export interface AdminNavSection {
  /** Omit for the top (Overview) group. */
  title?: string;
  items: AdminNavItem[];
}

/** THE single place that lists admin sections. Add a page = add one item here. */
export const ADMIN_NAV: AdminNavSection[] = [
  { items: [{ label: "Overview", href: "/admin", icon: LayoutDashboard, description: "Business health at a glance." }] },
  {
    title: "Operations",
    items: [
      { label: "Kitchens", href: "/admin/kitchens", icon: ChefHat, description: "Review, approve and manage kitchen partners." },
      { label: "Users", href: "/admin/users", icon: Users, description: "Customers, their activity and account status." },
      { label: "Orders", href: "/admin/orders", icon: ClipboardList, description: "Every order across kitchens, with status and refunds." },
      { label: "Subscriptions", href: "/admin/subscriptions", icon: CalendarClock, description: "Meal subscriptions and their schedules." },
    ],
  },
  {
    title: "Money",
    items: [
      { label: "Payments", href: "/admin/payments", icon: CreditCard, description: "Payment attempts, captures and refunds." },
      { label: "Payouts", href: "/admin/payouts", icon: Banknote, description: "Settlements to kitchen partners." },
      { label: "Withdrawals", href: "/admin/withdrawals", icon: Wallet, description: "Wallet withdrawal requests to review." },
    ],
  },
  {
    title: "Catalog & content",
    items: [
      { label: "Meals", href: "/admin/meals", icon: UtensilsCrossed, description: "Meals and dishes listed by kitchens." },
      { label: "Reels", href: "/admin/reels", icon: Film, description: "Reels uploaded by kitchens, with moderation." },
      { label: "Stories", href: "/admin/stories", icon: ImageIcon, description: "Short-lived stories and their moderation." },
      { label: "Reviews", href: "/admin/reviews", icon: Star, description: "Customer reviews and ratings." },
    ],
  },
  {
    title: "Growth",
    items: [
      { label: "Coupons", href: "/admin/coupons", icon: Tag, description: "Discount codes and their usage." },
      { label: "Banners", href: "/admin/banners", icon: GalleryHorizontal, description: "Home banners shown in the app." },
      { label: "Ads", href: "/admin/ads", icon: Megaphone, description: "Kitchen ad campaigns and approvals." },
      { label: "Referrals", href: "/admin/referrals", icon: Gift, description: "Referral codes, rewards and abuse checks." },
      { label: "Notifications", href: "/admin/notifications", icon: Bell, description: "Broadcast in-app messages to kitchen partners." },
      { label: "Premium", href: "/admin/premium", icon: Crown, description: "Kitchens on a paid premium plan." },
    ],
  },
  {
    title: "Support & compliance",
    items: [
      { label: "FSSAI", href: "/admin/fssai", icon: BadgeCheck, description: "FSSAI licence submissions and verification." },
      { label: "Support", href: "/admin/support", icon: LifeBuoy, description: "Support tickets and contact requests." },
      { label: "Waitlist", href: "/admin/waitlist", icon: Hourglass, description: "People waiting for launch in their city." },
    ],
  },
  {
    title: "System",
    items: [
      { label: "Audit log", href: "/admin/audit-log", icon: FileClock, description: "Who changed what, and when." },
      { label: "Settings", href: "/admin/settings", icon: Settings, description: "Platform configuration." },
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

