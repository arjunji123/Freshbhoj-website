// Typed wrappers for /admin/content/{coupons,banners,ads,referrals,premium}. Amounts are in RUPEES.
import { adminDelete, adminGet, adminPatch, adminPost, type Paged, type QueryParams } from "../adminApi";

const B = "/admin/content";

// ── Coupons ────────────────────────────────────────────────────────────────
export type CouponType = "PERCENT" | "FLAT";
export type CouponStatus = "ACTIVE" | "INACTIVE" | "EXPIRED" | "SCHEDULED" | "EXHAUSTED";
export interface CouponUsage {
  redemptions: number;
  discountGivenRs: number;
  uniqueUsers: number;
  revenueRs: number;
}
export interface Coupon {
  id: string;
  code: string;
  title: string;
  description: string | null;
  type: CouponType;
  value: number;
  minOrderValue: number;
  maxDiscount: number | null;
  validFrom: string;
  validTill: string;
  usageLimit: number | null;
  perUserLimit: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  status: CouponStatus;
  usage: CouponUsage;
  /** FreshBhoj or a kitchen partner. */
  createdBy?: "PLATFORM" | "KITCHEN";
  kitchen?: { id: string; name: string } | null;
}
export interface CouponOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  discount: number;
  coinsRedeemed: number;
  createdAt: string;
  user: { id: string; fullName: string | null } | null;
}
export interface CouponDetail extends Coupon {
  recentOrders: CouponOrder[];
}
export interface CouponInput {
  code?: string;
  title: string;
  description?: string;
  type: CouponType;
  value: number;
  minOrderValue?: number;
  maxDiscount?: number | null;
  validFrom?: string;
  validTill?: string;
  usageLimit?: number | null;
  perUserLimit?: number;
  isActive?: boolean;
}
export const couponsApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<Coupon>>(`${B}/coupons`, q, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<CouponDetail>(`${B}/coupons/${id}`, undefined, { signal }),
  create: (b: CouponInput & { validTill: string }) => adminPost<CouponDetail>(`${B}/coupons`, b),
  update: (id: string, b: Partial<CouponInput>) => adminPatch<CouponDetail>(`${B}/coupons/${id}`, b),
  setActive: (id: string, on: boolean) => adminPost<CouponDetail>(`${B}/coupons/${id}/${on ? "activate" : "deactivate"}`),
  remove: (id: string) => adminDelete<{ ok: true }>(`${B}/coupons/${id}`, undefined, { query: { confirm: "true" } }),
};

// ── Banners ────────────────────────────────────────────────────────────────
export type BannerPlacement = "HOME_TOP" | "HOME_MID" | "HOME_BOTTOM" | string;
export type BannerCtaType = "ROUTE" | "MEAL" | "KITCHEN" | "CATEGORY" | "URL" | "BHOJ_FIT" | "SUBSCRIPTIONS";
export type BannerStatus = "LIVE" | "SCHEDULED" | "EXPIRED" | "INACTIVE";
export interface Banner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  gradientFrom: string | null;
  gradientTo: string | null;
  ctaLabel: string | null;
  ctaType: BannerCtaType | null;
  ctaTarget: string | null;
  placement: BannerPlacement;
  city: string | null;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  status: BannerStatus;
}
export type BannerInput = Partial<Omit<Banner, "id" | "createdAt" | "updatedAt" | "status">>;
export const bannersApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<Banner>>(`${B}/banners`, q, { signal }),
  create: (b: BannerInput) => adminPost<Banner>(`${B}/banners`, b),
  update: (id: string, b: BannerInput) => adminPatch<Banner>(`${B}/banners/${id}`, b),
  reorder: (ids: string[]) => adminPost<{ ok: true; items: Banner[] }>(`${B}/banners/reorder`, { ids }),
  remove: (id: string) => adminDelete<{ ok: true }>(`${B}/banners/${id}`, undefined, { query: { confirm: "true" } }),
};

// ── Ads (reel campaigns) ───────────────────────────────────────────────────
export type AdStatus = "ACTIVE" | "PAUSED" | "ENDED" | string;
export interface Ad {
  id: string;
  kitchenId: string;
  reelId: string;
  dailyBudgetRs: number;
  durationDays: number | null;
  endDate: string | null;
  status: AdStatus;
  accruedSpendRs: number;
  accrualAnchor: string | null;
  pausedAt: string | null;
  endedAt: string | null;
  createdAt: string;
  kitchen: { id: string; name: string; city: string | null };
  reel: { id: string; caption: string | null; thumbnailUrl: string | null };
  impressions: number;
  clicks: number;
  ctrPct: number;
  totalBudgetRs: number | null;
}
export interface AdDetail extends Ad {
  updatedAt: string;
  attributedOrders: number;
  attributedRevenueRs: number;
  dailyStats: Array<{ date: string; impressions: number; clicks: number }>;
  walletTransactions: Array<{ type: string; reason: string; amountRs: number; description: string | null; createdAt: string }>;
}
export const adsApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<Ad>>(`${B}/ads`, q, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<AdDetail>(`${B}/ads/${id}`, undefined, { signal }),
  act: (id: string, fn: "stop" | "pause" | "resume") => adminPost<AdDetail>(`${B}/ads/${id}/${fn}`),
};

// ── Referrals ──────────────────────────────────────────────────────────────
export interface ReferralPerson {
  id: string;
  name: string | null;
  phone: string | null;
}
export interface Referral {
  referrer: ReferralPerson;
  referred: ReferralPerson;
  joinedAt: string;
  status: "REWARDED" | "JOINED";
  coinsToReferrer: number;
  coinsToReferred: number;
  coinsPaid: number;
  rewardedAt: string | null;
}
export interface ReferralTotals {
  referrals: number;
  coinsToReferrers: number;
  coinsToReferred: number;
  totalCoinsPaid: number;
}
export interface TopReferrer {
  id: string;
  name: string | null;
  phone: string | null;
  referralCode: string | null;
  referrals: number;
  coinsEarned: number;
}
export const referralsApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<Referral> & { totals: ReferralTotals }>(`${B}/referrals`, q, { signal }),
  top: (limit: number, signal?: AbortSignal) => adminGet<{ items: TopReferrer[] }>(`${B}/referrals/top`, { limit }, { signal }),
};

// ── Premium kitchens ───────────────────────────────────────────────────────
export type PremiumTier = "BASIC" | "PRO" | "ELITE";
export interface PremiumSub {
  id: string;
  kitchenId: string;
  tier: PremiumTier;
  status: "ACTIVE" | "EXPIRED";
  priceRs: number;
  currentPeriodEnd: string;
  autoRenew: boolean;
  createdAt: string;
  kitchen: { id: string; name: string; city: string | null };
}
export interface PremiumTotal {
  tier: PremiumTier;
  status: "ACTIVE" | "EXPIRED";
  count: number;
  priceSumRs: number;
}
export interface PremiumDetail extends Omit<PremiumSub, "kitchen"> {
  kitchen: { id: string; name: string; city: string | null; status: string };
  recentCharges: Array<{ amountRs: number; description: string | null; createdAt: string }>;
  [k: string]: unknown;
}
export const premiumApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<PremiumSub> & { totals: PremiumTotal[] }>(`${B}/premium`, q, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<PremiumDetail>(`${B}/premium/${id}`, undefined, { signal }),
};
