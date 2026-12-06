// Account-area endpoints. Same paths and payloads as the mobile app's `src/api/endpoints/*`.
import { customerFetch } from "./customerApi";
import { uploadFileDirect, type DirectSignResult, type UploadedFile } from "./directUpload";
import type { CustomerUser } from "./customerApi";
import type {
  Address,
  SavedCard,
  UpiPaymentMethod,
  AddressInput,
  FaqItem,
  FitOverview,
  FitStreak,
  KitchenCard,
  MealCard,
  MealListParams,
  NotificationCategory,
  NotificationInbox,
  NotificationPreferences,
  NotificationReadResult,
  ReferralHistory,
  Paginated,
  ProfileStats,
  ReferralSummary,
  Reel,
  SupportContact,
  TopUpResult,
  WalletSummary,
  WalletTransaction,
  WalletWithdrawal,
} from "./accountTypes";

type Page = { page?: number; limit?: number };

export const addressesApi = {
  list: () => customerFetch<Address[]>("/customer/addresses"),
  create: (input: AddressInput) => customerFetch<Address>("/customer/addresses", { method: "POST", body: input }),
  update: (id: string, input: Partial<AddressInput>) => customerFetch<Address>(`/customer/addresses/${id}`, { method: "PATCH", body: input }),
  setDefault: (id: string) => customerFetch<Address>(`/customer/addresses/${id}/default`, { method: "PATCH" }),
  remove: (id: string) => customerFetch<{ id: string }>(`/customer/addresses/${id}`, { method: "DELETE" }),
};

export const profileApi = {
  stats: () => customerFetch<ProfileStats>("/support/profile-stats"),
  /** Edit profile: name/email ride the same multipart `complete` endpoint the app uses. */
  save: (input: { fullName: string; email?: string }) => {
    const form = new FormData();
    form.append("fullName", input.fullName);
    if (input.email) form.append("email", input.email);
    return customerFetch<CustomerUser>("/customer/profile/complete", { method: "POST", body: form });
  },
  /** Direct-to-Cloudinary (no 4.5 MB serverless body cap); falls back to the multipart endpoint when storage is not Cloudinary. */
  updateImage: async (file: Blob, onProgress?: (percent: number) => void) => {
    const asFile = file instanceof File ? file : new File([file], "profile.jpg", { type: file.type || "image/jpeg" });
    let savedByFallback = false;
    const result = await uploadFileDirect(
      asFile,
      {
        sign: (info) => customerFetch<DirectSignResult>("/uploads/sign", { method: "POST", body: info }),
        confirm: (info) => customerFetch<UploadedFile>("/uploads/confirm", { method: "POST", body: info }),
        multipart: async (f) => {
          const form = new FormData();
          form.append("profileImage", f);
          const r = await customerFetch<{ profileImage: string }>("/customer/profile/image", { method: "PATCH", body: form });
          savedByFallback = true;
          return { url: r.profileImage };
        },
        makeError: (message) => new Error(message),
      },
      { onProgress },
    );
    // Direct path: the verified URL still has to be saved on the profile. (The multipart fallback saved it already.)
    if (savedByFallback) return { profileImage: result.url };
    return customerFetch<{ profileImage: string }>("/customer/profile/image-url", { method: "PATCH", body: { url: result.url } });
  },
};

export const supportApi = {
  contact: () => customerFetch<SupportContact>("/config/support", { skipAuth: true }),
  faqs: (category?: string) => customerFetch<FaqItem[]>("/config/faqs", { skipAuth: true, query: { category } }),
  preferences: () => customerFetch<NotificationPreferences>("/support/notification-preferences"),
  updatePreferences: (input: Partial<NotificationPreferences>) =>
    customerFetch<NotificationPreferences>("/support/notification-preferences", { method: "PATCH", body: input }),
};

export const favouritesApi = {
  meals: (p: Page = {}) => customerFetch<Paginated<MealCard>>("/meals/favorites", { query: p }),
  toggleMeal: (id: string) => customerFetch<{ mealId: string; isFavorite: boolean }>(`/meals/${id}/favorite`, { method: "POST" }),
  savedReels: (p: Page = {}) => customerFetch<Paginated<Reel>>("/reels/saved", { query: p }),
  toggleReelSave: (id: string) => customerFetch<{ reelId: string; isSaved: boolean }>(`/reels/${id}/save`, { method: "POST" }),
};

export const followingApi = {
  list: (p: Page = {}) => customerFetch<Paginated<KitchenCard>>("/kitchens/following", { query: p }),
  toggle: (id: string) =>
    customerFetch<{ kitchenId: string; isFollowing: boolean; followerCount: number }>(`/kitchens/${id}/follow`, { method: "POST" }),
};

export const walletApi = {
  summary: () => customerFetch<WalletSummary>("/customer/wallet"),
  transactions: (page = 1, limit = 20) => customerFetch<Paginated<WalletTransaction>>("/customer/wallet/transactions", { query: { page, limit } }),
  topUp: (amountRs: number) => customerFetch<TopUpResult>("/customer/wallet/topup", { method: "POST", body: { amountRs } }),
  withdrawals: (page = 1, limit = 20) => customerFetch<Paginated<WalletWithdrawal>>("/customer/wallet/withdrawals", { query: { page, limit } }),
  withdraw: (amountRs: number, destination: Record<string, string>) =>
    customerFetch<WalletWithdrawal>("/customer/wallet/withdraw", { method: "POST", body: { amountRs, destination } }),
};

export const referralApi = {
  me: () => customerFetch<ReferralSummary>("/referral/me"),
  history: (page = 1, limit = 20) => customerFetch<ReferralHistory>("/referral/history", { query: { page, limit } }),
  redeem: (code: string) => customerFetch<ReferralSummary & { coinsEarned: number }>("/referral/redeem", { method: "POST", body: { code } }),
};

export const notificationsApi = {
  inbox: (p: Page & { category?: NotificationCategory } = {}) => customerFetch<NotificationInbox>("/customer/notifications", { query: p }),
  unreadCount: (category?: NotificationCategory) => customerFetch<{ unreadCount: number }>("/customer/notifications/unread-count", { query: { category } }),
  markRead: (id: string) => customerFetch<NotificationReadResult>(`/customer/notifications/${id}/read`, { method: "POST" }),
  markAllRead: (category?: NotificationCategory) =>
    customerFetch<NotificationReadResult>("/customer/notifications/read-all", { method: "POST", body: category ? { category } : {} }),
};

export const fitApi = {
  overview: (limit = 8) => customerFetch<FitOverview>("/meals/fit", { query: { limit } }),
  streak: () => customerFetch<FitStreak>("/customer/orders/fit-streak"),
  meals: (p: MealListParams) => customerFetch<Paginated<MealCard>>("/meals", { query: p as Record<string, unknown> }),
};

/** Saved cards (read / default / remove only: no gateway SDK anywhere yet) + UPI IDs. Same paths as the app. */
export const paymentMethodsApi = {
  listCards: () => customerFetch<SavedCard[]>("/customer/payment-methods"),
  setDefaultCard: (id: string) => customerFetch<SavedCard>(`/customer/payment-methods/${id}/default`, { method: "PATCH" }),
  removeCard: (id: string) => customerFetch<{ id: string }>(`/customer/payment-methods/${id}`, { method: "DELETE" }),
  listUpi: () => customerFetch<UpiPaymentMethod[]>("/customer/payment-methods/upi"),
  addUpi: (input: { vpa: string; label?: string; isDefault?: boolean }) => customerFetch<UpiPaymentMethod>("/customer/payment-methods/upi", { method: "POST", body: input }),
  setDefaultUpi: (id: string) => customerFetch<UpiPaymentMethod>(`/customer/payment-methods/upi/${id}/default`, { method: "PATCH" }),
  removeUpi: (id: string) => customerFetch<{ id: string }>(`/customer/payment-methods/upi/${id}`, { method: "DELETE" }),
};
