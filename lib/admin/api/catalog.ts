// Typed wrappers for /admin/catalog (meals + taxonomy).
import { adminDelete, adminGet, adminPatch, type Paged, type QueryParams } from "../adminApi";

export type FoodType = "VEG" | "EGG" | "NON_VEG" | "VEGAN";
export type MealSlot = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACKS";

export interface MealRow {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  price: number;
  mrp: number | null;
  discountPct: number;
  foodType: FoodType;
  isJainAvailable: boolean;
  slots: MealSlot[];
  isAvailable: boolean;
  isBestseller: boolean;
  rating: number;
  ratingCount: number;
  orderCount: number;
  prepTimeMins: number | null;
  createdAt: string;
  kitchen: { id: string; name: string; slug: string; status: string; city: string | null };
  category: { id: string; name: string; slug: string } | null;
  cuisine: { id: string; name: string; slug: string } | null;
}

export interface MealStats {
  all: number;
  available: number;
  unavailable: number;
  bestsellers: number;
  uncategorised: number;
  hiddenByKitchenStatus: number;
  byFoodType: Record<string, number>;
}

export interface CustomizationOption {
  id: string;
  name: string;
  priceDelta: number;
  isDefault: boolean;
  isAvailable: boolean;
  sortOrder: number;
}
export interface CustomizationGroup {
  id: string;
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  sortOrder: number;
  options: CustomizationOption[];
}

export interface MealDetail {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  images: string[];
  price: number;
  mrp: number | null;
  foodType: FoodType;
  isJainAvailable: boolean;
  slots: MealSlot[];
  goalTags: string[];
  ingredients: string[];
  allergens: string[];
  prepTimeMins: number | null;
  isAvailable: boolean;
  isBestseller: boolean;
  rating: number;
  ratingCount: number;
  orderCount: number;
  calories?: number | null;
  createdAt: string;
  updatedAt: string;
  kitchen: { id: string; name: string; slug: string; status: string; isAcceptingOrders: boolean; city: string | null };
  category: { id: string; name: string; slug: string } | null;
  cuisine: { id: string; name: string; slug: string } | null;
  categoryId: string | null;
  cuisineId: string | null;
  customizationGroups: CustomizationGroup[];
  visibleToCustomers: boolean;
  stats: { orderLines: number; reviews: number; favourites: number; reels: number; stories: number; inCarts: number; deliveredUnits: number; deliveredRevenue: number };
  recentReviews: Array<{ id: string; rating: number; comment: string | null; createdAt: string; user: { id: string; fullName: string | null } | null }>;
}

export interface TaxonomyItem {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  mealsCount: number;
}

export interface UpdateMealBody {
  name?: string;
  description?: string;
  price?: number;
  mrp?: number | null;
  foodType?: FoodType;
  isJainAvailable?: boolean;
  slots?: MealSlot[];
  prepTimeMins?: number;
  categoryId?: string | null;
  cuisineId?: string | null;
}

export const catalogApi = {
  meals: (query: QueryParams, signal?: AbortSignal) => adminGet<Paged<MealRow>>("/admin/catalog/meals", query, { signal }),
  mealStats: (signal?: AbortSignal) => adminGet<MealStats>("/admin/catalog/meals/stats", undefined, { signal }),
  meal: (id: string, signal?: AbortSignal) => adminGet<MealDetail>(`/admin/catalog/meals/${id}`, undefined, { signal }),
  setAvailability: (id: string, isAvailable: boolean) => adminPatch(`/admin/catalog/meals/${id}/availability`, { isAvailable }),
  setBestseller: (id: string, isBestseller: boolean) => adminPatch(`/admin/catalog/meals/${id}/bestseller`, { isBestseller }),
  update: (id: string, body: UpdateMealBody) => adminPatch<MealDetail>(`/admin/catalog/meals/${id}`, body),
  remove: (id: string, confirm: string) => adminDelete(`/admin/catalog/meals/${id}`, undefined, { query: { confirm } }),
  categories: (signal?: AbortSignal) => adminGet<{ items: TaxonomyItem[] }>("/admin/catalog/categories", undefined, { signal }),
  cuisines: (signal?: AbortSignal) => adminGet<{ items: TaxonomyItem[] }>("/admin/catalog/cuisines", undefined, { signal }),
};
