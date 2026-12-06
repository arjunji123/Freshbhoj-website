// Browse-side shapes returned by the backend (mirrors the mobile app's api/types.ts).

export interface PageMeta {
  page: number;
  limit: number;
  total: number | null;
  totalPages: number;
  hasNextPage: boolean;
  /** Cursor mode (`?cursor=`): opaque token for the next page; `total` is null there. */
  nextCursor?: string | null;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export type FoodType = 'VEG' | 'VEGAN' | 'EGG' | 'NON_VEG';
export type MealSlot = 'BREAKFAST' | 'LUNCH' | 'DINNER' | 'SNACKS';
export type MediaType = 'IMAGE' | 'VIDEO';
export type GoalTag =
  | 'HIGH_PROTEIN'
  | 'LOW_CALORIE'
  | 'WEIGHT_LOSS'
  | 'MUSCLE_GAIN'
  | 'HEALTHY_LIFESTYLE';
// ── Catalog ─────────────────────────────────────────────────────────────────

export interface MealCategory {
  id: string;
  slug: string;
  name: string;
  iconUrl: string | null;
  slot: MealSlot | null;
}

export interface GoalTagOption {
  key: GoalTag;
  label: string;
  icon: string;
  description: string;
}

/**
 * Style of food (Thali, Biryani…), distinct from `MealCategory` which is a
 * time slot (Breakfast, Lunch). Drives the Home pill row and cover-flow
 * carousel.
 */
export interface Cuisine {
  id: string;
  slug: string;
  name: string;
  iconUrl: string | null;
  imageUrl: string | null;
  mealCount: number;
}
export interface KitchenCard {
  /** Additive CDN-sized variants from the backend (160px logo / 640px cover). */
  logoThumbUrl?: string | null;
  coverThumbUrl?: string | null;
  id: string;
  slug: string;
  /** Unique @handle (null for kitchens that predate usernames). */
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
  openingHours: { opensAt: string; closesAt: string };
  isOpenNow: boolean;
  /** Scheduled closure (holiday mode): last closed day (IST, YYYY-MM-DD) + the kitchen's message. */
  closure?: { until: string; message: string | null } | null;
  signatureDish: { id: string; name: string; image: string | null; price: number } | null;
}

export interface KitchenDetail extends KitchenCard {
  description: string | null;
  address: {
    line: string | null;
    locality: string | null;
    city: string;
    state: string;
    pincode: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  contactPhone: string | null;
  fssaiLicense: string | null;
  hygieneScore: number | null;
  counts: { meals: number; reels: number; reviews: number };
  isFollowing: boolean;
  memberSince: string;
}

export interface KitchenMedia {
  id: string;
  type: 'IMAGE' | 'VIDEO';
  url: string;
  thumbnailUrl: string | null;
  caption: string | null;
  createdAt: string;
}

// ── Subscription Plans ───────────────────────────────────────────────────────
// Reusable plan templates a kitchen authors; customers browse them on the
// kitchen profile's Subscriptions tab and request a subscription from one.
// Separate from the bespoke customer-request subscription flow.

// ── Kitchen Stories (city-scoped, 24h) ──────────────────────────────────────

export interface StoryKitchenRef {
  id: string;
  slug: string;
  username: string | null;
  name: string;
  logoUrl: string | null;
  isVerified: boolean;
  locality: string | null;
  isOpenNow: boolean;
}

export interface StoryMealRef {
  id: string;
  name: string;
  price: number;
  image: string | null;
  foodType: FoodType;
}

export interface StoryItem {
  posterUrl?: string | null;
  streamUrl?: string | null;
  id: string;
  mediaType: MediaType;
  mediaUrl: string;
  thumbnailUrl: string | null;
  caption: string | null;
  durationSec: number;
  viewCount: number;
  likeCount: number;
  /** The kitchen keeps the like count private — show the heart, never the number. */
  hideLikeCount: boolean;
  shareCount: number;
  publishedAt: string;
  expiresAt: string;
  isSeen: boolean;
  isLiked: boolean;
  meal: StoryMealRef | null;
}

/** One rail entry — a kitchen's stories, grouped, newest-unseen first. */
export interface KitchenStoryGroup {
  kitchen: StoryKitchenRef;
  items: StoryItem[];
  storyCount: number;
  hasUnseen: boolean;
  coverImage: string | null;
}

// ── Meals ───────────────────────────────────────────────────────────────────

export interface MealNutrition {
  calories: number | null;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}

export interface MealCard {
  /** 400px CDN variant of `image`. */
  thumbnailUrl?: string | null;
  imageThumbUrl?: string | null;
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
  slots: MealSlot[];
  nutrition: MealNutrition;
  rating: number;
  ratingCount: number;
  prepTimeMins: number;
  isBestseller: boolean;
  isAvailable: boolean;
  isOrderable: boolean;
  isFavorite: boolean;
  category: { id: string; slug: string; name: string } | null;
  kitchen: {
    id: string;
    name: string;
    slug: string;
    isVerified: boolean;
    rating: number;
    locality: string | null;
    isOpenNow: boolean;
    closure?: { until: string; message: string | null };
  };
}

/** A MealCard plus how far it is from the customer — Trending Near You. */
export interface NearbyMealCard extends MealCard {
  distanceKm: number;
  distanceLabel: string;
}

export interface CustomizationOption {
  id: string;
  name: string;
  priceDelta: number;
  isDefault: boolean;
}

export interface CustomizationGroup {
  id: string;
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  options: CustomizationOption[];
}

export interface MealDetail extends Omit<MealCard, 'nutrition'> {
  nutrition: MealNutrition & {
    fiberG: number | null;
    macroSplit: { proteinPercent: number; carbsPercent: number; fatPercent: number };
  };
  servingSize: string | null;
  ingredients: string[];
  allergens: string[];
  orderCount: number;
  customizationGroups: CustomizationGroup[];
}

// ── Cart ────────────────────────────────────────────────────────────────────

// ── Reviews ─────────────────────────────────────────────────────────────────

export interface Review {
  id: string;
  rating: number;
  comment: string | null;
  photos: string[];
  tags: string[];
  isVerified: boolean;
  likeCount: number;
  isHelpful: boolean;
  createdAt: string;
  meal: { id: string; name: string } | null;
  author: { id: string; name: string; avatar: string | null; initials: string };
  /** The kitchen's public reply to this review, if any. */
  reply?: { text: string; at: string; updatedAt: string | null; kitchenName: string | null } | null;
}

export interface ReviewSummary {
  average: number;
  total: number;
  distribution: Array<{ star: number; count: number; percent: number }>;
}

export interface PendingReviewPrompt {
  orderId: string;
  orderNumber: string;
  deliveredAt: string | null;
  kitchen: { id: string; name: string; logoUrl: string | null };
  highlightItem: { name: string; imageUrl: string | null; mealId: string | null } | null;
}

// ── Reels ───────────────────────────────────────────────────────────────────

export interface Reel {
  /** Backend-provided poster + mobile-friendly rendition; fall back to thumbnailUrl / videoUrl. */
  posterUrl?: string | null;
  streamUrl?: string | null;
  id: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  caption: string | null;
  hashtags: string[];
  durationSec: number;
  publishedAt: string;
  stats: {
    views: number;
    likes: number;
    shares: number;
    comments: number;
    viewsLabel: string;
    likesLabel: string;
    /** The kitchen keeps the like count private — show the heart, never the number. */
    hideLikeCount: boolean;
  };
  isLiked: boolean;
  isSaved: boolean;
  /** True when the kitchen is paying to promote this reel. */
  isSponsored?: boolean;
  kitchen: {
    id: string;
    slug: string;
    name: string;
    logoUrl: string | null;
    isVerified: boolean;
    rating: number;
    locality: string | null;
  };
  meal: {
    id: string;
    name: string;
    price: number;
    mrp: number | null;
    image: string | null;
    foodType: FoodType;
    calories: number | null;
    proteinG: number | null;
    isAvailable: boolean;
  } | null;
}

// ── Home ────────────────────────────────────────────────────────────────────

export type PromoCtaType = "ROUTE" | "MEAL" | "KITCHEN" | "CATEGORY" | "URL" | "BHOJ_FIT" | "SUBSCRIPTIONS";

export interface PromoBanner {
  id: string;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  gradientFrom: string | null;
  gradientTo: string | null;
  ctaLabel: string | null;
  ctaType: PromoCtaType | null;
  ctaTarget: string | null;
  placement: "HOME_TOP" | "HOME_MID";
  sortOrder: number;
}

export interface HomeFeed {
  banners?: PromoBanner[];
  greeting: string;
  currentSlot: MealSlot;
  goalTags: GoalTagOption[];
  categories: MealCategory[];
  trendingReels: Reel[];
  activeOrders: unknown[];
}

export interface SearchSuggestions {
  trendingSearches: string[];
  popularKitchens: Array<{
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    isVerified: boolean;
  }>;
  goalTags: GoalTagOption[];
}

// ── Support ─────────────────────────────────────────────────────────────────
