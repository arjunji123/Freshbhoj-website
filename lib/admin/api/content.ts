// Typed wrappers for /admin/content/{reels,stories,reviews} (moderation).
import { adminDelete, adminGet, adminPatch, adminPost, type Paged, type QueryParams } from "../adminApi";

export interface ReelRow {
  id: string;
  kitchenId: string;
  mealId: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
  caption: string | null;
  hashtags: string[];
  durationSec: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  isPaused: boolean;
  isSponsored: boolean;
  moderationReason: string | null;
  moderatedAt: string | null;
  viewCount: number;
  likeCount: number;
  shareCount: number;
  commentCount: number;
  publishedAt: string | null;
  createdAt: string;
  kitchen: { id: string; name: string; city: string | null };
  hidden: boolean;
}
export interface ReelDetail extends ReelRow {
  hideLikeCount: boolean;
  updatedAt: string;
  meal: { id: string; name: string; price: number } | null;
  campaigns: Array<{ id: string; status: string; dailyBudgetRs: number; durationDays: number; endDate: string | null; createdAt: string }>;
  saves: number;
  attributedOrders: number;
  attributedRevenueRs: number;
}

export interface StoryRow {
  id: string;
  kitchenId: string;
  mediaType: "IMAGE" | "VIDEO";
  mediaUrl: string;
  thumbnailUrl: string | null;
  caption: string | null;
  city: string | null;
  durationSec: number;
  viewCount: number;
  likeCount: number;
  shareCount: number;
  isActive: boolean;
  expiresAt: string;
  createdAt: string;
  kitchen: { id: string; name: string };
  state: "active" | "expired" | "removed";
}
export interface StoryDetail extends StoryRow {
  hideLikeCount: boolean;
  meal: { id: string; name: string } | null;
  attributedOrders: number;
}

export interface ReviewRow {
  id: string;
  rating: number;
  comment: string | null;
  photos: string[];
  tags: string[];
  isVerified: boolean;
  likeCount: number;
  isHidden: boolean;
  hiddenReason: string | null;
  hiddenAt: string | null;
  /** The kitchen's public reply (hidden together with the review). */
  replyText?: string | null;
  replyAt?: string | null;
  replyUpdatedAt?: string | null;
  createdAt: string;
  orderId: string | null;
  user: { id: string; fullName: string | null; phone: string };
  kitchen: { id: string; name: string };
  meal: { id: string; name: string } | null;
}
export interface ReviewDetail extends ReviewRow {
  updatedAt: string;
  order: { id: string; orderNumber: string; status: string; totalAmount: number } | null;
}
export interface KitchenRating {
  rating: number;
  ratingCount: number;
}

export const contentApi = {
  reels: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<ReelRow>>("/admin/content/reels", q, { signal }),
  reel: (id: string, signal?: AbortSignal) => adminGet<ReelDetail>(`/admin/content/reels/${id}`, undefined, { signal }),
  hideReel: (id: string, hidden: boolean, reason?: string) => adminPatch<ReelDetail>(`/admin/content/reels/${id}/hidden`, { hidden, ...(reason ? { reason } : {}) }),
  deleteReel: (id: string) => adminDelete(`/admin/content/reels/${id}`, undefined, { query: { confirm: "true" } }),

  stories: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<StoryRow>>("/admin/content/stories", q, { signal }),
  story: (id: string, signal?: AbortSignal) => adminGet<StoryDetail>(`/admin/content/stories/${id}`, undefined, { signal }),
  removeStory: (id: string, reason: string) => adminPost<StoryDetail>(`/admin/content/stories/${id}/remove`, { reason }),
  deleteStory: (id: string) => adminDelete(`/admin/content/stories/${id}`, undefined, { query: { confirm: "true" } }),

  reviews: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<ReviewRow>>("/admin/content/reviews", q, { signal }),
  review: (id: string, signal?: AbortSignal) => adminGet<ReviewDetail>(`/admin/content/reviews/${id}`, undefined, { signal }),
  hideReview: (id: string, hidden: boolean, reason?: string) => adminPatch<ReviewDetail & { kitchenRating: KitchenRating | null }>(`/admin/content/reviews/${id}/hidden`, { hidden, ...(reason ? { reason } : {}) }),
  deleteReview: (id: string, reason?: string) => adminDelete<{ ok: true; kitchenRating: KitchenRating | null }>(`/admin/content/reviews/${id}`, undefined, { query: { confirm: "true", ...(reason ? { reason } : {}) } }),
};
