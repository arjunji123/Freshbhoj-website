// Typed wrappers for /admin/kitchens (see backend src/modules/admin/kitchens).
import { adminDelete, adminGet, adminPatch, adminPost, type Paged, type QueryParams } from "../adminApi";

export type KitchenStatus = "PENDING" | "ACTIVE" | "PAUSED" | "SUSPENDED";
export type KitchenType = "HOME_KITCHEN" | "CLOUD_KITCHEN" | "RESTAURANT" | "TIFFIN_SERVICE";
export type DocumentStatus = "PENDING" | "VERIFIED" | "REJECTED";

export interface KitchenRow {
  id: string;
  name: string;
  slug: string;
  username: string | null;
  logoUrl: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  city: string | null;
  locality: string | null;
  kitchenType: KitchenType;
  status: KitchenStatus;
  accountStatus: string | null;
  onboardingStep: string | null;
  rejectionReason: string | null;
  submittedAt: string | null;
  isVerified: boolean;
  isAcceptingOrders: boolean;
  isDemo?: boolean;
  rating: number;
  ratingCount: number;
  followerCount: number;
  mealsCount: number;
  ordersCount: number;
  revenue: number;
  createdAt: string;
  lastLoginAt: string | null;
}

export interface KitchenStats {
  all: number;
  pendingReview: number;
  onboarding: number;
  active: number;
  paused: number;
  suspended: number;
  rejected: number;
  kitchenPending: number;
  verified: number;
  acceptingOrders: number;
  withoutMenu: number;
}

export interface KitchenDocument {
  id: string;
  type: string;
  number: string | null;
  status: DocumentStatus;
  remarks: string | null;
  fileUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OperatingDay {
  id: string;
  dayOfWeek: string;
  isClosed: boolean;
  session1Start: string | null;
  session1End: string | null;
  session2Start: string | null;
  session2End: string | null;
}

export interface KitchenOrderLite {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  totalAmount: number;
  createdAt: string;
  user: { id: string; fullName: string | null; phone: string } | null;
}

export interface KitchenDetail {
  kitchen: {
    id: string;
    name: string;
    slug: string;
    username: string | null;
    tagline: string | null;
    description: string | null;
    logoUrl: string | null;
    coverImage: string | null;
    status: KitchenStatus;
    isVerified: boolean;
    isAcceptingOrders: boolean;
    /** Owner-set commission % for this kitchen (null = platform-wide value). */
    commissionPercentOverride?: number | null;
    effectiveCommissionPercent?: number;
    kitchenType: KitchenType;
    specialities: string[];
    capacity: number | null;
    contactPhone: string | null;
    addressLine: string | null;
    locality: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    latitude: number | null;
    longitude: number | null;
    serviceRadiusKm: number | null;
    prepTimeMins: number | null;
    opensAt: string | null;
    closesAt: string | null;
    createdAt: string;
    updatedAt: string;
  };
  account: {
    id: string;
    phone: string;
    email: string | null;
    ownerName: string | null;
    isPhoneVerified: boolean;
    status: string;
    onboardingStep: string;
    submittedAt: string | null;
    approvedAt: string | null;
    rejectionReason: string | null;
    lastLoginAt: string | null;
    createdAt: string;
  } | null;
  legacyOwner: { id: string; fullName: string | null; phone: string; email: string | null } | null;
  lastModeration: { action: string; reason: string | null; at: string } | null;
  /** Scheduled closure ranges (holiday mode), today onwards. */
  closures?: { from: string; to: string; message: string | null; days: number }[];
  documents: KitchenDocument[];
  bankAccount: { accountHolderName: string; accountNumberMasked: string; ifsc: string; bankName: string | null; upiId: string | null; isVerified: boolean } | null;
  operatingHours: OperatingDay[];
  fssai: {
    licenseNumber: string | null;
    hygieneScore: number | null;
    document: KitchenDocument | null;
    assistanceRequest: { id: string; status: string; licenseNumber: string | null; validFrom: string | null; validTill: string | null; rejectionReason: string | null; createdAt: string } | null;
  };
  premium: { tier: string; status: string; priceRs: number; currentPeriodEnd: string | null; autoRenew: boolean } | null;
  walletBalanceRs: number;
  orderStats: {
    total: number;
    delivered: number;
    cancelled: number;
    inProgress: number;
    /** Delivered revenue WITHOUT tips. */
    gmv: number;
    /** Tips (pass-through to the kitchen) on delivered orders. */
    tips?: number;
    avgOrderValue: number;
    last30d: { orders: number; gmv: number; tips?: number };
    byStatus: Record<string, number>;
  };
  ratingSummary: { rating: number; ratingCount: number; distribution: Record<string, number> };
  counts: { meals: number; reels: number; stories: number; followers: number; reviews: number; subscribers: number; activeSubscribers: number; plans: number };
  recentOrders: KitchenOrderLite[];
  recentReviews: Array<{ id: string; rating: number; comment: string | null; createdAt: string; isVerified: boolean; user: { id: string; fullName: string | null } | null; meal: { id: string; name: string } | null }>;
}

export interface UpdateKitchenBody {
  name?: string;
  tagline?: string;
  description?: string;
  contactPhone?: string;
  addressLine?: string;
  locality?: string;
  city?: string;
  state?: string;
  pincode?: string;
  prepTimeMins?: number;
  opensAt?: string;
  closesAt?: string;
  serviceRadiusKm?: number;
  kitchenType?: KitchenType;
  fssaiLicense?: string;
  hygieneScore?: number;
  username?: string;
}

const base = (id: string) => `/admin/kitchens/${id}`;

export const kitchensApi = {
  list: (query: QueryParams, signal?: AbortSignal) => adminGet<Paged<KitchenRow>>("/admin/kitchens", query, { signal }),
  stats: (signal?: AbortSignal) => adminGet<KitchenStats>("/admin/kitchens/stats", undefined, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<KitchenDetail>(base(id), undefined, { signal }),
  approve: (id: string) => adminPost(`${base(id)}/approve`),
  reject: (id: string, reason: string) => adminPost(`${base(id)}/reject`, { reason }),
  activate: (id: string) => adminPost(`${base(id)}/activate`),
  deactivate: (id: string, reason?: string) => adminPost(`${base(id)}/deactivate`, reason ? { reason } : {}),
  suspend: (id: string, reason: string) => adminPost(`${base(id)}/suspend`, { reason }),
  unsuspend: (id: string) => adminPost(`${base(id)}/unsuspend`),
  forceLogout: (id: string) => adminPost<{ ok: true; revokedSessions: number }>(`${base(id)}/force-logout`),
  setVerified: (id: string, isVerified: boolean) => adminPatch(`${base(id)}/verified`, { isVerified }),
  setAccepting: (id: string, isAcceptingOrders: boolean) => adminPatch(`${base(id)}/accepting`, { isAcceptingOrders }),
  update: (id: string, body: UpdateKitchenBody) => adminPatch(base(id), body),
  setCommission: (id: string, percent: number | null) => adminPatch<{ ok: true; commissionPercentOverride: number | null; effectivePercent: number }>(`${base(id)}/commission`, { percent }),
  updateOwner: (id: string, body: { ownerName?: string; email?: string }) => adminPatch(`${base(id)}/owner`, body),
  reviewDocument: (id: string, docId: string, status: DocumentStatus, note?: string) => adminPost(`${base(id)}/documents/${docId}/review`, { status, ...(note ? { note } : {}) }),
  remove: (id: string, confirm: string, deleteAccount: boolean) => adminDelete(base(id), undefined, { query: { confirm, ...(deleteAccount ? { deleteAccount: true } : {}) } }),
};
