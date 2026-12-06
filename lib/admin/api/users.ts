// Typed wrappers for /admin/users (see backend src/modules/admin/users).
import { adminDelete, adminGet, adminPatch, adminPost, type Paged, type QueryParams } from "../adminApi";

export type UserStatus = "ACTIVE" | "INACTIVE" | "BANNED" | "PENDING_PROFILE" | "DELETED";
export type UserRole = "USER" | "VENDOR" | "ADMIN";

export interface UserRow {
  id: string;
  name: string | null;
  phone: string;
  email: string | null;
  profileImage: string | null;
  role: UserRole;
  status: UserStatus;
  city: string | null;
  ordersCount: number;
  totalSpent: number;
  walletBalance: number;
  coins: number;
  referralCode: string | null;
  createdAt: string;
  lastActive: string | null;
}

export interface UserStats {
  all: number;
  active: number;
  banned: number;
  deleted: number;
  pendingProfile: number;
  inactive: number;
  byRole: Record<string, number>;
  withOrders: number;
  newLast7d: number;
  newLast30d: number;
  activeLast30d: number;
}

export interface WalletTx {
  id: string;
  type: "CREDIT" | "DEBIT";
  reason: string;
  amountRs: number;
  description: string | null;
  referenceId: string | null;
  createdAt: string;
}
export interface CoinTx {
  id: string;
  amount: number;
  reason: string;
  createdAt: string;
}

export interface UserAddress {
  id: string;
  label: string;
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
  isDefault: boolean;
}

export interface UserDetail {
  profile: {
    id: string;
    phone: string;
    fullName: string | null;
    email: string | null;
    profileImage: string | null;
    role: UserRole;
    status: UserStatus;
    isPhoneVerified: boolean;
    city: string | null;
    state: string | null;
    pincode: string | null;
    address: string | null;
    createdAt: string;
    updatedAt: string;
    lastLoginAt: string | null;
  };
  addresses: UserAddress[];
  wallet: { balanceRs: number; pendingWithdrawals: number; recentTransactions: WalletTx[] };
  coins: { balance: number; recentTransactions: CoinTx[] };
  orders: {
    total: number;
    delivered: number;
    cancelled: number;
    inProgress: number;
    /** Delivered spend WITHOUT tips. */
    totalSpent: number;
    totalTips?: number;
    avgOrderValue: number;
    byStatus: Record<string, number>;
    recent: Array<{ id: string; orderNumber: string; status: string; paymentStatus: string; paymentMethod: string | null; totalAmount: number; createdAt: string; kitchen: { id: string; name: string } | null }>;
  };
  subscriptions: Array<{ id: string; planName: string | null; status: string; billingCycle: string | null; pricePerCycle: number | null; startDate: string | null; kitchen: { id: string; name: string } | null }>;
  reviewsCount: number;
  referral: {
    code: string | null;
    referredBy: { id: string; fullName: string | null; phone: string; referralCode: string | null } | null;
    referredCount: number;
    recentReferred: Array<{ id: string; fullName: string | null; phone: string; createdAt: string }>;
  };
  preferences: Record<string, unknown> | null;
  device: { hasPushToken: boolean; activeSessions: Array<{ id: string; deviceInfo: string | null; ipAddress: string | null; createdAt: string }> };
  favourites: { meals: number; kitchensFollowed: number; reelsLiked: number; reelsSaved: number };
  savedPaymentMethods: { cards: number; upiIds: number };
  ownedKitchens: Array<{ id: string; name: string; slug: string; status: string }>;
}

export interface UpdateUserBody {
  fullName?: string;
  email?: string;
  city?: string;
  state?: string;
  pincode?: string;
}

const base = (id: string) => `/admin/users/${id}`;

export const usersApi = {
  list: (query: QueryParams, signal?: AbortSignal) => adminGet<Paged<UserRow>>("/admin/users", query, { signal }),
  stats: (signal?: AbortSignal) => adminGet<UserStats>("/admin/users/stats", undefined, { signal }),
  detail: (id: string, signal?: AbortSignal) => adminGet<UserDetail>(base(id), undefined, { signal }),
  update: (id: string, body: UpdateUserBody) => adminPatch(base(id), body),
  ban: (id: string, reason: string) => adminPost(`${base(id)}/ban`, { reason }),
  unban: (id: string) => adminPost(`${base(id)}/unban`),
  forceLogout: (id: string) => adminPost<{ ok: true; revokedSessions: number }>(`${base(id)}/force-logout`),
  walletAdjust: (id: string, body: { amount: number; type: "CREDIT" | "DEBIT"; reason: string }) => adminPost<{ balanceRs: number }>(`${base(id)}/wallet-adjust`, body),
  coinsAdjust: (id: string, body: { coins: number; reason: string }) => adminPost<{ coinsBalance: number }>(`${base(id)}/coins-adjust`, body),
  remove: (id: string, confirm: string) => adminDelete(base(id), undefined, { query: { confirm } }),
};
