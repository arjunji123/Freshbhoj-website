// Browse-side endpoints (home, search, meals, kitchens, stories, reels). Same paths and
// payloads as the mobile app's `src/api/endpoints/*`. Uses the shared customerFetch.
import { customerFetch } from "./customerApi";
import { cachedGet } from "./apiCache";
import { hasSession, whenSignedIn } from "./guestGate";
import { addGuestItem } from "./guestCart";
import type {
  Cuisine,
  FoodType,
  GoalTag,
  HomeFeed,
  KitchenCard,
  KitchenDetail,
  KitchenMedia,
  KitchenStoryGroup,
  MealCard,
  MealCategory,
  MealDetail,
  MealSlot,
  PromoBanner,
  NearbyMealCard,
  Paginated,
  Reel,
  Review,
  ReviewSummary,
  SearchSuggestions,
} from "./browseTypes";

type Q = Record<string, unknown>;

export type MealSortBy = "recommended" | "rating" | "price_low" | "price_high" | "calories_low" | "protein_high" | "prep_time_low" | "newest";

export interface MealListParams {
  page?: number;
  limit?: number;
  q?: string;
  goalTags?: GoalTag[];
  slots?: MealSlot[];
  foodTypes?: FoodType[];
  category?: string;
  cuisine?: string;
  kitchenId?: string;
  minPrice?: number;
  maxPrice?: number;
  minProtein?: number;
  maxCalories?: number;
  openOnly?: boolean;
  sortBy?: MealSortBy;
}

export interface KitchenListParams {
  page?: number;
  limit?: number;
  q?: string;
  city?: string;
  verifiedOnly?: boolean;
  openOnly?: boolean;
  sortBy?: "recommended" | "rating" | "newest" | "popular";
}

export type ReelFeedType = "for_you" | "following" | "trending";

export interface ReelFeedParams {
  page?: number;
  limit?: number;
  feed?: ReelFeedType;
  kitchenId?: string;
  cuisineId?: string;
  q?: string;
  /** Cursor pagination (preferred; `meta.nextCursor`). Falls back to `page` when the backend does not return a cursor. */
  cursor?: string;
}

export interface AddCartItemInput {
  mealId: string;
  quantity?: number;
  customizationIds?: string[];
  specialInstructions?: string;
  /** Set after the user confirms the "replace cart?" prompt on a kitchen conflict (error code CART_KITCHEN_CONFLICT). */
  replaceCart?: boolean;
  sourceStoryId?: string;
  /** Set when the dish was opened from a reel, so the order is attributed to it (kitchen + admin reel analytics). */
  sourceReelId?: string;
}

export const homeApi = {
  feed: () => customerFetch<HomeFeed>("/home/feed"),
  banners: (placement: "HOME_TOP" | "HOME_MID", city?: string) => cachedGet(`banners:${placement}:${city ?? ""}`, () => customerFetch<PromoBanner[]>("/home/banners", { skipAuth: true, query: { placement, city } }), 2 * 60_000),
  searchSuggestions: () => customerFetch<SearchSuggestions>("/home/search-suggestions"),
};

export const catalogApi = {
  categories: () => cachedGet("catalog:categories", () => customerFetch<MealCategory[]>("/catalog/categories"), 10 * 60_000),
  cuisines: () => cachedGet("catalog:cuisines", () => customerFetch<Cuisine[]>("/catalog/cuisines"), 10 * 60_000),
};

export const mealsApi = {
  list: (params: MealListParams = {}, signal?: AbortSignal) => customerFetch<Paginated<MealCard>>("/meals", { query: params as Q, signal }),
  trendingNearby: (params: { lat: number; lng: number; radiusKm?: number; page?: number; limit?: number }) =>
    customerFetch<Paginated<NearbyMealCard>>("/meals/trending-nearby", { query: params as Q }),
  detail: (id: string) => customerFetch<MealDetail>(`/meals/${id}`),
  similar: (id: string) => customerFetch<MealCard[]>(`/meals/${id}/similar`),
  toggleFavorite: (id: string) =>
    whenSignedIn({ kind: "favorite-meal", mealId: id }, () => customerFetch<{ mealId: string; isFavorite: boolean }>(`/meals/${id}/favorite`, { method: "POST" })),
  reviews: (id: string, params: { page?: number; limit?: number } = {}) => customerFetch<Paginated<Review>>(`/meals/${id}/reviews`, { query: params }),
};

export const kitchensApi = {
  list: (params: KitchenListParams = {}, signal?: AbortSignal) => customerFetch<Paginated<KitchenCard>>("/kitchens", { query: params as Q, signal }),
  detail: (idOrSlug: string) => customerFetch<KitchenDetail>(`/kitchens/${idOrSlug}`),
  media: (id: string) => customerFetch<KitchenMedia[]>(`/kitchens/${id}/media`),
  menu: (id: string, params: { page?: number; limit?: number } = {}) => customerFetch<Paginated<MealCard>>(`/kitchens/${id}/menu`, { query: params }),
  reviews: (id: string, params: { page?: number; limit?: number } = {}) => customerFetch<Paginated<Review>>(`/kitchens/${id}/reviews`, { query: params }),
  reviewSummary: (id: string) => customerFetch<ReviewSummary>(`/kitchens/${id}/reviews/summary`),
  toggleFollow: (id: string) =>
    whenSignedIn({ kind: "follow-kitchen", kitchenId: id }, () => customerFetch<{ kitchenId: string; isFollowing: boolean; followerCount: number }>(`/kitchens/${id}/follow`, { method: "POST" })),
};

export const storiesApi = {
  feed: (city?: string, limit?: number) => customerFetch<KitchenStoryGroup[]>("/stories", { query: { city, limit } }),
  forKitchen: (kitchenId: string) => customerFetch<KitchenStoryGroup>(`/stories/kitchens/${kitchenId}`),
  markSeen: (storyId: string) => customerFetch<{ storyId: string }>(`/stories/${storyId}/seen`, { method: "POST" }),
  toggleLike: (storyId: string) =>
    whenSignedIn({ kind: "like-story", storyId }, () => customerFetch<{ storyId: string; isLiked: boolean; likeCount: number }>(`/stories/${storyId}/like`, { method: "POST" })),
};

export const reelsApi = {
  feed: (params: ReelFeedParams = {}, signal?: AbortSignal) => customerFetch<Paginated<Reel>>("/reels", { query: params as Q, signal }),
  detail: (id: string) => customerFetch<Reel>(`/reels/${id}`),
  toggleLike: (id: string) =>
    whenSignedIn({ kind: "like-reel", reelId: id }, () => customerFetch<{ reelId: string; isLiked: boolean; likeCount: number }>(`/reels/${id}/like`, { method: "POST" })),
  toggleSave: (id: string) =>
    whenSignedIn({ kind: "save-reel", reelId: id }, () => customerFetch<{ reelId: string; isSaved: boolean }>(`/reels/${id}/save`, { method: "POST" })),
  recordView: (id: string) => customerFetch<unknown>(`/reels/${id}/view`, { method: "POST" }).catch(() => undefined),
  recordShare: (id: string) => customerFetch<unknown>(`/reels/${id}/share`, { method: "POST" }).catch(() => undefined),
  saved: (params: { page?: number; limit?: number } = {}) => customerFetch<Paginated<Reel>>("/reels/saved", { query: params }),
};

/**
 * Add a dish to the cart (`POST /customer/cart/items`). A cart holds one kitchen at a time:
 * when the cart has another kitchen's items the backend answers with code `CART_KITCHEN_CONFLICT`;
 * ask the user, then call again with `replaceCart: true`. Resolves with the updated cart (typed
 * loosely, the commerce agent's cart page owns its shape).
 */
export async function addToCart(input: AddCartItemInput): Promise<unknown> {
  // Signed-out visitors build a local guest cart (merged into their account after sign-in) instead of hitting a sign-in wall.
  if (!hasSession()) {
    await addGuestItem(input);
    return null;
  }
  const cart = await customerFetch<unknown>("/customer/cart/items", { method: "POST", body: input });
  // Tell the shared cart store (top-bar badge, /cart) to refresh.
  if (typeof window !== "undefined") window.dispatchEvent(new Event("fb-cart-changed"));
  return cart;
}

// ── Small shared helpers ──────────────────────────────────────────────────

export const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export const FOOD_TYPE_LABEL: Record<FoodType, string> = { VEG: "Veg", VEGAN: "Vegan", EGG: "Egg", NON_VEG: "Non-veg" };

export function ratingLabel(rating: number | null | undefined, count: number | null | undefined): string {
  return !count || !rating || rating <= 0 ? "New" : rating.toFixed(1);
}
