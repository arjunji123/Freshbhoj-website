// Types for the signed-in account area. Mirrors the mobile app's `src/api/types.ts` (same backend).

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export type FoodType = "VEG" | "VEGAN" | "EGG" | "NON_VEG";
export type GoalTag = "HIGH_PROTEIN" | "LOW_CALORIE" | "WEIGHT_LOSS" | "MUSCLE_GAIN" | "HEALTHY_LIFESTYLE";
export type AddressLabel = "HOME" | "WORK" | "OTHER";

export interface Address {
  id: string;
  label: AddressLabel;
  customLabel: string | null;
  receiverName: string | null;
  receiverPhone: string | null;
  line1: string;
  line2: string | null;
  landmark: string | null;
  locality: string | null;
  city: string;
  state: string;
  pincode: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
}

export interface AddressInput {
  label?: AddressLabel;
  customLabel?: string;
  receiverName?: string;
  receiverPhone?: string;
  line1: string;
  line2?: string;
  landmark?: string;
  locality?: string;
  city?: string;
  state?: string;
  pincode: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
}

export interface MealCard {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  image: string | null;
  images: string[];
  price: number;
  mrp: number | null;
  discountPercent: number;
  foodType: FoodType;
  goalTags: GoalTag[];
  nutrition: { calories: number | null; proteinG: number | null; carbsG: number | null; fatG: number | null };
  rating: number;
  ratingCount: number;
  prepTimeMins: number;
  isBestseller: boolean;
  isAvailable: boolean;
  isOrderable: boolean;
  isFavorite: boolean;
  kitchen: { id: string; name: string; slug: string; isVerified: boolean; rating: number; locality: string | null; isOpenNow: boolean };
}

export interface KitchenCard {
  id: string;
  slug: string;
  username: string | null;
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  coverImage: string | null;
  isVerified: boolean;
  rating: number;
  ratingCount: number;
  followerCount: number;
  locality: string | null;
  city: string;
  prepTimeMins: number;
  isOpenNow: boolean;
  signatureDish: { id: string; name: string; image: string | null; price: number } | null;
}

export interface Reel {
  id: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  caption: string | null;
  stats: { viewsLabel: string; likesLabel: string; hideLikeCount: boolean };
  isSaved: boolean;
  kitchen: { id: string; slug: string; name: string; logoUrl: string | null; isVerified: boolean };
  meal: { id: string; name: string; price: number; image: string | null } | null;
}

export interface ProfileStats {
  orderCount: number;
  favoriteCount: number;
  followingCount: number;
  addressCount: number;
}

export interface NotificationPreferences {
  orderUpdates: boolean;
  promotions: boolean;
  newKitchens: boolean;
  reelActivity: boolean;
  whatsappUpdates: boolean;
  subscriptionReminders: boolean;
  dailyAiRecommendations: boolean;
}

export interface SupportContact {
  whatsapp: { number: string; url: string } | null;
  email: string | null;
  phone: string | null;
  hours: string | null;
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export type WalletTransactionReason = "TOPUP" | "ORDER_PAYMENT" | "SUBSCRIPTION_PAYMENT" | "WITHDRAWAL" | "REFUND" | "ADMIN_ADJUSTMENT";

export interface WalletSummary {
  balanceRs: number;
  totalCreditsRs: number;
  thisMonthSpentRs: number;
}

export interface WalletTransaction {
  id: string;
  type: "CREDIT" | "DEBIT";
  reason: WalletTransactionReason;
  amountRs: number;
  description: string | null;
  createdAt: string;
}

export interface TopUpResult {
  wallet: WalletSummary;
  transaction: WalletTransaction;
}

export interface WalletWithdrawal {
  id: string;
  amountRs: number;
  status: "REQUESTED" | "PROCESSING" | "PAID" | "FAILED";
  destination: Record<string, string>;
  failureReason: string | null;
  requestedAt: string;
  processedAt: string | null;
  paidAt: string | null;
}

export interface ReferralSummary {
  code: string;
  coinsBalance: number;
  invitesCount: number;
  hasRedeemed: boolean;
  referrerBonusCoins: number;
  refereeBonusCoins: number;
}

export type NotificationCategory = "ORDER" | "SUBSCRIPTION" | "WALLET" | "BROADCAST";

export interface CustomerNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  body: string;
  /** `deepLink` (broadcasts only) is a whitelisted in-app path such as `/k/<slug>` or `/orders`. */
  data: { orderId?: string; subscriptionId?: string; walletTransactionId?: string; status?: string; deepLink?: string; broadcastId?: string } | null;
  isRead: boolean;
  createdAt: string;
}

export type UnreadByCategory = Record<NotificationCategory, number>;

export interface NotificationReadResult {
  readAt: string;
  category?: NotificationCategory | null;
  unreadCount: number;
  categoryUnreadCount?: number;
  unreadByCategory: UnreadByCategory;
}

export interface ReferralFriend {
  id: string;
  name: string;
  joinedAt: string;
  status: "JOINED" | "REWARDED";
  coinsEarned: number;
  rewardedAt: string | null;
}

export interface ReferralHistory {
  items: ReferralFriend[];
  meta: { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean };
  totals: { friendsJoined: number; totalCoinsEarned: number };
}

export interface NotificationInbox extends Paginated<CustomerNotification> {
  unreadCount: number;
}

export interface FitOverview {
  proteinChampions: MealCard[];
  lightAndLean: MealCard[];
  kitchens: Array<{ id: string; name: string; slug: string; locality: string | null; isVerified: boolean; rating: number; mealCount: number; avgProteinG: number }>;
}

export interface FitStreak {
  current: number;
  best: number;
  todayDone: boolean;
  week: Array<{ date: string; done: boolean }>;
}

export interface MealListParams {
  page?: number;
  limit?: number;
  goalTags?: GoalTag[];
  foodTypes?: FoodType[];
  maxCalories?: number;
  minProtein?: number;
  openOnly?: boolean;
}

// ── Payment methods (GET /customer/payment-methods[/upi]) ───────────────────

export type CardBrand = "VISA" | "MASTERCARD" | "RUPAY" | "AMEX" | "DINERS" | "UNKNOWN";

export interface SavedCard {
  id: string;
  brand: CardBrand;
  last4: string;
  maskedNumber: string;
  /** "MM/YY" */
  expiry: string;
  isExpired: boolean;
  holderName: string | null;
  isDefault: boolean;
  createdAt: string;
}

export interface UpiPaymentMethod {
  id: string;
  vpa: string;
  label: string | null;
  isDefault: boolean;
  createdAt: string;
}
