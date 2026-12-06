// Registry of every routable page, grouped by who may see it. Dynamic ids are resolved from the live API.
import { getJson, newApi } from "./api";

export interface PageDef { path: string; name: string; /** extra text that must be visible (regex source) */ expect?: string }

export const PUBLIC_PAGES: PageDef[] = [
  { path: "/", name: "home" },
  { path: "/bhojfit", name: "bhojfit" },
  { path: "/contact-us", name: "contact" },
  { path: "/privacy-policy", name: "privacy" },
  { path: "/terms-of-service", name: "terms" },
  { path: "/refund-policy", name: "refund" },
  { path: "/delete-account", name: "delete-account" },
  { path: "/info", name: "info" },
  { path: "/signin", name: "signin" },
  { path: "/signup", name: "signup" },
];

export const CUSTOMER_PAGES: PageDef[] = [
  { path: "/explore", name: "explore" },
  { path: "/feed", name: "feed" },
  { path: "/my-fit", name: "my-fit" },
  { path: "/cart", name: "cart" },
  { path: "/orders", name: "orders" },
  { path: "/favourites", name: "favourites" },
  { path: "/following", name: "following" },
  { path: "/notifications", name: "notifications" },
  { path: "/referral", name: "referral" },
  { path: "/wallet", name: "wallet" },
  { path: "/subscriptions", name: "subscriptions" },
  { path: "/subscriptions/new", name: "subscriptions-new" },
  { path: "/profile", name: "profile" },
  { path: "/profile/edit", name: "profile-edit" },
  { path: "/profile/addresses", name: "addresses" },
  { path: "/profile/payment-methods", name: "payment-methods" },
  { path: "/profile/settings", name: "settings" },
  { path: "/profile/help", name: "help" },
  { path: "/profile/whats-new", name: "whats-new" },
];

export const PARTNER_PAGES: PageDef[] = [
  "dashboard", "orders", "menu", "menu/new", "menu/upload-guide", "timings", "reviews", "payouts", "wallet", "plans",
  "premium", "premium/subscription", "coupons", "ads", "ads/insights", "ads/insights/history", "bhojai", "fssai-assistance",
  "notifications", "profile", "reels", "stories", "subscriptions", "support",
].map((p) => ({ path: `/partner/${p}`, name: `partner-${p.replace(/\//g, "-")}` }));

export const ADMIN_PAGES: PageDef[] = [
  "", "ads", "audit-log", "banners", "broadcasts", "coupons", "fssai", "kitchens", "meals", "notifications", "orders", "payments", "payouts",
  "premium", "reels", "referrals", "reviews", "settings", "stories", "subscriptions", "support", "users", "waitlist", "withdrawals",
].map((p) => ({ path: `/admin${p ? "/" + p : ""}`, name: `admin-${p || "overview"}` }));

export interface Discovered { kitchenSlug: string; kitchenId: string; mealId: string; demoKitchenSlug: string; demoMealId: string; livePhone: string; liveReelId: string | null }
let cached: Promise<Discovered> | undefined;
/**
 * Ids used by the specs. `kitchenSlug` / `kitchenId` / `mealId` belong to an always-open throwaway kitchen (orders can be
 * placed on it at any hour); `demoKitchenSlug` / `demoMealId` are the seeded demo kitchen, read-only in tests.
 */
export function discover(): Promise<Discovered> {
  cached ??= (async () => {
    const api = await newApi();
    const kitchens = (await (await api.get("kitchens?limit=50")).json()).data.items as { id: string; slug: string; name: string }[];
    const demo = kitchens.find((k) => /maa annapurna/i.test(k.name)) ?? kitchens[0];
    const menu = (await (await api.get(`kitchens/${demo.id}/menu?limit=5`)).json()).data.items as { id: string }[];
    await api.dispose();
    const { createLiveKitchen } = await import("./data");
    const lk = await createLiveKitchen();
    return { kitchenSlug: lk.kitchenSlug, kitchenId: lk.kitchenId, mealId: lk.mealId, demoKitchenSlug: demo.slug, demoMealId: menu[0]?.id, livePhone: lk.phone, liveReelId: lk.reelId };
  })();
  return cached;
}
export { getJson };
