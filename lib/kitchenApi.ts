import type {
  BhojAiHistoryResponse,
  BhojAiMessageResult,
  Campaign,
  CampaignReachEstimate,
  CampaignStatus,
  CampaignSuggestion,
  Cuisine,
  DashboardSummary,
  DayOfWeek,
  FssaiAssistanceDocumentType,
  FssaiAssistanceStatusResponse,
  HolidayOverride,
  KitchenAccount,
  KitchenAdvanceStatus,
  KitchenOrderCard,
  KitchenProfile,
  KitchenReel,
  KitchenStory,
  KitchenTokenPair,
  KitchenType,
  MealDetail,
  NotificationCategory,
  NotificationListResponse,
  NutritionAnalysisResult,
  OnboardingStatus,
  OperatingHoursDay,
  OrderChatMessage,
  OrderStatus,
  Paginated,
  Payout,
  PayoutSummary,
  PremiumSubscription,
  PremiumTier,
  PremiumTierCatalog,
  PublicKitchenDetail,
  CreateSubscriptionPlanInput,
  SubscriptionDelivery,
  SubscriptionDetail,
  SubscriptionListResponse,
  SubscriptionPlan,
  KitchenCoupon,
  KitchenCouponInput,
  KitchenCouponLimits,
  SubscriptionStatus,
  UpdateSubscriptionPlanInput,
  SuggestionListResponse,
  SuggestionStatus,
  TransactionListResponse,
  WalletSummary,
  WalletTopupResult,
  WalletTransactionListResponse,
  WeeklySchedule,
} from './types';

import { uploadFileDirect, type DirectSignResult, type UploadedFile, type UploadOptions } from './directUpload';

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;
const TOKENS_KEY = 'fb_kitchen_tokens';

interface ApiEnvelope<T> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
}

export type BulkMenuInput = {
  ids: string[];
  action: 'SET_AVAILABILITY' | 'CHANGE_PRICE' | 'DELETE';
  isAvailable?: boolean;
  priceMode?: 'PERCENT' | 'AMOUNT';
  priceValue?: number;
  preview?: boolean;
  confirm?: boolean;
};

export interface BulkMenuResult {
  action: BulkMenuInput['action'];
  preview: boolean;
  affected: number;
  unchanged: number;
  items: Array<{ id: string; name: string; from?: number | boolean; to?: number | boolean; mrpRemoved?: boolean }>;
}

export interface EarningsExport {
  from: string;
  to: string;
  filename: string;
  csv: string;
  totals: { orders: number; itemsTotal: number; commission: number; netEarnings: number; paidOut: number };
  rows: Array<{ date: string; type: 'ORDER' | 'PAYOUT'; reference: string; amount: number; commission: number | null; itemsTotal: number | null; status: string }>;
}

export class ApiError extends Error {
  status: number;
  /** Machine code from the backend, e.g. PAYMENTS_DISABLED or RATE_LIMITED. */
  code?: string;
  /** Seconds until a rate-limited action can be retried (429 RATE_LIMITED). */
  retryAfterSeconds?: number;
  constructor(status: number, message: string, extra?: { code?: string; retryAfterSeconds?: number }) {
    super(message);
    this.status = status;
    this.code = extra?.code;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
  }
}

function formatRetry(seconds: number): string {
  if (seconds < 90) return `${seconds} second${seconds === 1 ? '' : 's'}`;
  const mins = Math.ceil(seconds / 60);
  if (mins < 90) return `${mins} minutes`;
  const hrs = Math.ceil(mins / 60);
  return `${hrs} hour${hrs === 1 ? '' : 's'}`;
}

/** True for the backend's "payments are not switched on yet" 400. */
export function isPaymentsDisabled(err: unknown): boolean {
  return err instanceof ApiError && err.code === 'PAYMENTS_DISABLED';
}

function readTokens(): KitchenTokenPair | null {
  if (typeof window === 'undefined') return null;
  const raw = window.localStorage.getItem(TOKENS_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as KitchenTokenPair;
  } catch {
    return null;
  }
}

function writeTokens(tokens: KitchenTokenPair | null) {
  if (typeof window === 'undefined') return;
  if (tokens) window.localStorage.setItem(TOKENS_KEY, JSON.stringify(tokens));
  else window.localStorage.removeItem(TOKENS_KEY);
}

const SUSPENDED_KEY = 'fb_kitchen_suspended';

/** Remembered in sessionStorage so the guard can send a suspended partner to /partner/suspended instead of the sign-in page. */
export function markSuspended(value: boolean) {
  if (typeof window === 'undefined') return;
  if (value) window.sessionStorage.setItem(SUSPENDED_KEY, '1');
  else {
    window.sessionStorage.removeItem(SUSPENDED_KEY);
    window.sessionStorage.removeItem('fb_kitchen_suspended_info');
  }
}

export function wasSuspended(): boolean {
  return typeof window !== 'undefined' && window.sessionStorage.getItem(SUSPENDED_KEY) === '1';
}

/** What the backend told us about a suspension (ACCOUNT_SUSPENDED body): the admin's reason + support contacts. */
export interface SuspensionInfo {
  reason: string | null;
  kitchenName: string | null;
  support: { email: string | null; phone: string | null; whatsapp: string | null } | null;
}

const SUSPENDED_INFO_KEY = 'fb_kitchen_suspended_info';

export function getSuspensionInfo(): SuspensionInfo | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(SUSPENDED_INFO_KEY);
    return raw ? (JSON.parse(raw) as SuspensionInfo) : null;
  } catch {
    return null;
  }
}

/** Reads an ACCOUNT_SUSPENDED error body (login, refresh or any 401) and remembers it for /partner/suspended. */
export function captureSuspension(body: unknown): boolean {
  const b = body as { code?: unknown; reason?: unknown; kitchenName?: unknown; support?: SuspensionInfo['support'] } | null;
  if (!b || b.code !== 'ACCOUNT_SUSPENDED') return false;
  markSuspended(true);
  if (typeof window !== 'undefined') {
    const info: SuspensionInfo = {
      reason: typeof b.reason === 'string' ? b.reason : null,
      kitchenName: typeof b.kitchenName === 'string' ? b.kitchenName : null,
      support: b.support ?? null,
    };
    window.sessionStorage.setItem(SUSPENDED_INFO_KEY, JSON.stringify(info));
  }
  return true;
}

/** Set once from `KitchenAuthProvider` so a hard 401 (refresh also failed) can force a redirect. */
let onSessionExpired: (() => void) | null = null;
export function setOnSessionExpired(handler: (() => void) | null) {
  onSessionExpired = handler;
}

// The backend rotates refresh tokens on every use (single-use), so if two
// concurrent 401s each read the same refresh token and POST it independently,
// the "losing" call fails with 401 and would otherwise wipe out the tokens
// the "winning" call just wrote. Sharing one in-flight promise means every
// concurrent caller awaits the same refresh instead of racing.
//
// `rejected` = the server said the refresh token is dead (or there is none): the
// session is genuinely over. `unreachable` = network failure, timeout or 5xx: that
// says nothing about the session, so the partner must NOT be logged out over it.
type RefreshOutcome = { kind: "ok"; tokens: KitchenTokenPair } | { kind: "rejected" } | { kind: "unreachable" };

let refreshPromise: Promise<RefreshOutcome> | null = null;

const REFRESH_TIMEOUT_MS = 15_000;

async function refreshTokens(): Promise<RefreshOutcome> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async (): Promise<RefreshOutcome> => {
    const current = readTokens();
    if (!current) return { kind: "rejected" };

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REFRESH_TIMEOUT_MS);
    try {
      const res = await fetch(`${BASE_URL}/api/v1/partner/auth/token/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken: current.refreshToken }),
        signal: controller.signal,
      });
      if (res.status >= 500) return { kind: "unreachable" };
      if (!res.ok) {
        // Suspension revokes refresh tokens; the backend says so (with the admin's reason) instead of a bare 401.
        if (res.status === 401) captureSuspension(await res.json().catch(() => null));
        return { kind: "rejected" };
      }

      const body: ApiEnvelope<KitchenTokenPair> = await res.json();
      if (!body?.data?.accessToken) return { kind: "rejected" };
      writeTokens(body.data);
      return { kind: "ok", tokens: body.data };
    } catch {
      return { kind: "unreachable" };
    } finally {
      clearTimeout(timeout);
    }
  })();

  try {
    return await refreshPromise;
  } finally {
    refreshPromise = null;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  skipAuth?: boolean;
  isRetry?: boolean;
}

/**
 * Prefers the specific per-field reasons over the generic "Validation failed"
 * the backend sends alongside them, so the form can say what to fix.
 */
function errorMessage(envelope: { message?: string; errors?: unknown } | null, status: number): string {
  if (Array.isArray(envelope?.errors) && envelope.errors.length > 0) {
    return envelope.errors.filter((e): e is string => typeof e === "string").slice(0, 2).join(". ") || "Something went wrong, please try again";
  }
  if (typeof envelope?.message === "string" && envelope.message) return envelope.message;
  return status >= 500 ? "Something went wrong on our side. Please try again." : "Something went wrong, please try again";
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, skipAuth = false, isRetry = false } = options;
  const tokens = skipAuth ? null : readTokens();

  const isFormData = body instanceof FormData;
  const res = await fetch(`${BASE_URL}/api/v1${path}`, {
    method,
    headers: {
      ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
      ...(tokens ? { Authorization: `Bearer ${tokens.accessToken}` } : {}),
    },
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  });

  if (res.status === 401 && !skipAuth && !isRetry) {
    // An admin suspension revokes every session; refreshing would only fail, so show the dedicated screen instead.
    const peek: { message?: unknown } | null = await res.clone().json().catch(() => null);
    if (captureSuspension(peek) || (typeof peek?.message === "string" && /suspended/i.test(peek.message))) {
      writeTokens(null);
      markSuspended(true);
      onSessionExpired?.();
      throw new ApiError(401, "This kitchen account has been suspended");
    }
    const refreshed = await refreshTokens();
    if (refreshed.kind === "ok") return request<T>(path, { ...options, isRetry: true });
    if (refreshed.kind === "unreachable") {
      throw new ApiError(0, "Can't reach FreshBhoj right now. Check your connection and try again.");
    }
    writeTokens(null);
    onSessionExpired?.();
    throw new ApiError(401, 'Your session expired — please log in again');
  }

  const envelope: (ApiEnvelope<T> & { errors?: unknown }) | null = await res.json().catch(() => null);

  if (!res.ok || !envelope?.success) {
    // Suspended partner signing in (OTP verify) - send them to the suspended screen with the reason.
    if (res.status === 401) captureSuspension(envelope);
    const extra = envelope as { code?: unknown; retryAfterSeconds?: unknown } | null;
    const code = typeof extra?.code === 'string' ? extra.code : undefined;
    const retry = typeof extra?.retryAfterSeconds === 'number' && extra.retryAfterSeconds > 0 ? Math.ceil(extra.retryAfterSeconds) : undefined;
    let message = errorMessage(envelope, res.status);
    if (res.status === 429 && retry) message = `Too many attempts. Please try again in ${formatRetry(retry)}.`;
    else if (res.status === 429 && !envelope?.message) message = 'Too many attempts. Please wait a bit and try again.';
    throw new ApiError(res.status, message, { code, retryAfterSeconds: retry });
  }

  return envelope.data;
}

// ── Auth ──────────────────────────────────────────────────────────────────

export const kitchenAuthApi = {
  sendOtp: (phone: string) =>
    request<{ expiresInMinutes: number; devOtp?: string }>('/partner/auth/otp/send', {
      method: 'POST',
      body: { phone },
      skipAuth: true,
    }),

  verifyOtp: (phone: string, otp: string) =>
    request<{ isNewAccount: boolean; account: KitchenAccount; tokens: KitchenTokenPair }>(
      '/partner/auth/otp/verify',
      { method: 'POST', body: { phone, otp }, skipAuth: true },
    ),

  logout: () => request<null>('/partner/auth/logout', { method: 'POST' }),

  requestAccountDeletion: (phone: string) =>
    request<{ expiresInMinutes: number; devOtp?: string }>('/partner/auth/account-deletion/request', {
      method: 'POST',
      body: { phone },
      skipAuth: true,
    }),

  confirmAccountDeletion: (phone: string, otp: string) =>
    request<null>('/partner/auth/account-deletion/confirm', {
      method: 'POST',
      body: { phone, otp },
      skipAuth: true,
    }),

  getTokens: readTokens,
  setTokens: writeTokens,
};

// ── Onboarding ────────────────────────────────────────────────────────────

export interface UsernameAvailability {
  username: string;
  available: boolean;
  reason: string | null;
}

export const onboardingApi = {
  status: () => request<OnboardingStatus>('/partner/onboarding/status'),

  ownerDetails: (input: { ownerName: string; email?: string }) =>
    request<OnboardingStatus>('/partner/onboarding/owner-details', { method: 'POST', body: input }),

  kitchenDetails: (input: {
    name: string;
    username?: string;
    kitchenType: KitchenType;
    tagline?: string;
    description?: string;
    logoUrl?: string;
    coverImage?: string;
    contactPhone?: string;
    prepTimeMins?: number;
    opensAt?: string;
    closesAt?: string;
    cuisineSlugs?: string[];
  }) => request<OnboardingStatus>('/partner/onboarding/kitchen-details', { method: 'POST', body: input }),

  usernameAvailable: (username: string) =>
    request<UsernameAvailability>(`/partner/onboarding/username-available?username=${encodeURIComponent(username)}`),

  location: (input: {
    addressLine: string;
    locality: string;
    city?: string;
    state?: string;
    pincode: string;
    latitude: number;
    longitude: number;
    serviceRadiusKm: number;
  }) => request<OnboardingStatus>('/partner/onboarding/location', { method: 'POST', body: input }),

  uploadDocument: (input: { type: string; number?: string; fileUrl: string }) =>
    request<OnboardingStatus>('/partner/onboarding/documents', { method: 'POST', body: input }),

  bankDetails: (input: {
    accountHolderName: string;
    accountNumber: string;
    ifsc: string;
    bankName?: string;
    upiId?: string;
  }) => request<OnboardingStatus>('/partner/onboarding/bank-details', { method: 'POST', body: input }),

  submit: () => request<OnboardingStatus>('/partner/onboarding/submit', { method: 'POST' }),

  /** Dev-only — the backend refuses this in production. */
  simulateApprove: () => request<OnboardingStatus>('/partner/onboarding/simulate/approve', { method: 'POST' }),
};

// ── Profile ───────────────────────────────────────────────────────────────

// ── AI draft ──────────────────────────────────────────────────────────────
// Contract: POST /partner/profile/ai-draft (kitchen JWT). Everything in the
// response is optional and untrusted: it is normalised here and only ever lands
// in editable fields, never saved without the owner pressing Save.

export interface AiDraftRequest {
  kitchenName: string;
  cuisine?: string;
  kitchenType?: string;
  city?: string;
  area?: string;
  notes?: string;
  language?: 'en' | 'hi' | 'hinglish';
  includeMenu?: boolean;
}

export interface AiDraftHours {
  dayOfWeek: string;
  isClosed: boolean;
  session1Start?: string | null;
  session1End?: string | null;
  session2Start?: string | null;
  session2End?: string | null;
}

export interface AiDraftMenuItem {
  /** Body for POST /partner/menu once images + calories + proteinG are added. */
  meal: {
    name: string;
    description?: string;
    images: string[];
    price: number;
    foodType: string;
    isJainAvailable?: boolean;
    categorySlug?: string;
    cuisineSlug?: string;
    slots?: string[];
    prepTimeMins?: number;
    isAvailable?: boolean;
  };
  priceRange: { minRs: number; maxRs: number } | null;
}

export interface AiDraft {
  source: 'AI' | 'TEMPLATE';
  notice: string | null;
  /** Sent unchanged to PATCH /partner/kitchen. */
  profile: {
    tagline?: string;
    description?: string;
    cuisineSlugs?: string[];
    specialities?: string[];
    prepTimeMins?: number;
    opensAt?: string;
    closesAt?: string;
  };
  operatingHours: AiDraftHours[];
  suggestions: { minimumOrderRs: number | null; deliveryRadiusKm: number | null; platformMinimumOrderRs: number | null };
  menu: AiDraftMenuItem[];
  menuNeedsBeforeSave: string[];
  disclaimer: string | null;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strList = (v: unknown): string[] => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);
const hhmm = (v: unknown): string | undefined => (HHMM.test(str(v)) ? str(v) : undefined);

/** Defensive: the draft is only ever shown for review, so bad fields are dropped, never thrown on. */
export function normalizeAiDraft(raw: unknown): AiDraft {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const p = (r.profile && typeof r.profile === 'object' ? r.profile : {}) as Record<string, unknown>;
  const sg = (r.suggestions && typeof r.suggestions === 'object' ? r.suggestions : {}) as Record<string, unknown>;
  const prep = num(p.prepTimeMins);
  const profile: AiDraft['profile'] = {
    tagline: str(p.tagline).slice(0, 120) || undefined,
    description: str(p.description).slice(0, 1000) || undefined,
    cuisineSlugs: strList(p.cuisineSlugs),
    specialities: strList(p.specialities),
    prepTimeMins: prep !== null && prep >= 5 && prep <= 180 ? Math.round(prep) : undefined,
    opensAt: hhmm(p.opensAt),
    closesAt: hhmm(p.closesAt),
  };
  const operatingHours: AiDraftHours[] = (Array.isArray(r.operatingHours) ? r.operatingHours : [])
    .map((h): AiDraftHours | null => {
      const o = (h && typeof h === 'object' ? h : {}) as Record<string, unknown>;
      const dayOfWeek = str(o.dayOfWeek);
      if (!dayOfWeek) return null;
      return {
        dayOfWeek,
        isClosed: o.isClosed === true,
        session1Start: hhmm(o.session1Start) ?? null,
        session1End: hhmm(o.session1End) ?? null,
        session2Start: hhmm(o.session2Start) ?? null,
        session2End: hhmm(o.session2End) ?? null,
      };
    })
    .filter((h): h is AiDraftHours => h !== null);
  const menu: AiDraftMenuItem[] = [];
  for (const item of Array.isArray(r.menu) ? r.menu : []) {
    const o = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
    const m = (o.meal && typeof o.meal === 'object' ? o.meal : {}) as Record<string, unknown>;
    const name = str(m.name);
    if (!name) continue;
    const pr = (o.priceRange && typeof o.priceRange === 'object' ? o.priceRange : null) as Record<string, unknown> | null;
    const min = pr ? num(pr.minRs) : null;
    const max = pr ? num(pr.maxRs) : null;
    menu.push({
      meal: {
        name: name.slice(0, 80),
        description: str(m.description).slice(0, 500) || undefined,
        images: [],
        price: num(m.price) ?? 0,
        foodType: str(m.foodType) || 'VEG',
        isJainAvailable: typeof m.isJainAvailable === 'boolean' ? m.isJainAvailable : undefined,
        categorySlug: str(m.categorySlug) || undefined,
        cuisineSlug: str(m.cuisineSlug) || undefined,
        slots: strList(m.slots),
        prepTimeMins: num(m.prepTimeMins) ?? undefined,
        isAvailable: false,
      },
      priceRange: min !== null && max !== null ? { minRs: min, maxRs: max } : null,
    });
  }
  return {
    source: r.source === 'AI' ? 'AI' : 'TEMPLATE',
    notice: str(r.notice) || null,
    profile,
    operatingHours,
    suggestions: { minimumOrderRs: num(sg.minimumOrderRs), deliveryRadiusKm: num(sg.deliveryRadiusKm), platformMinimumOrderRs: num(sg.platformMinimumOrderRs) },
    menu,
    menuNeedsBeforeSave: strList(r.menuNeedsBeforeSave),
    disclaimer: str(r.disclaimer) || null,
  };
}

export const kitchenProfileApi = {
  aiDraft: async (input: AiDraftRequest): Promise<AiDraft> =>
    normalizeAiDraft(await request<unknown>('/partner/profile/ai-draft', { method: 'POST', body: input })),
  get: () => request<KitchenProfile>('/partner/kitchen'),
  update: (input: Partial<KitchenProfile>) =>
    request<KitchenProfile>('/partner/kitchen', { method: 'PATCH', body: input }),
  setAcceptingOrders: (isAcceptingOrders: boolean) =>
    request<KitchenProfile>('/partner/kitchen/accepting-orders', {
      method: 'PATCH',
      body: { isAcceptingOrders },
    }),
};

// ── Menu ──────────────────────────────────────────────────────────────────

export interface UpsertMealCustomizationOptionInput {
  name: string;
  priceDelta: number;
  isDefault?: boolean;
}

export interface UpsertMealCustomizationGroupInput {
  name: string;
  isRequired: boolean;
  minSelect: number;
  maxSelect: number;
  options: UpsertMealCustomizationOptionInput[];
}

export interface UpsertMealInput {
  name: string;
  description?: string;
  images: string[];
  price: number;
  mrp?: number;
  foodType: string;
  /** Only valid when foodType is VEG or VEGAN — the backend 400s otherwise. */
  isJainAvailable?: boolean;
  categorySlug?: string;
  cuisineSlug?: string;
  slots?: string[];
  goalTags?: string[];
  calories: number;
  proteinG: number;
  carbsG?: number;
  fatG?: number;
  fiberG?: number;
  servingSize?: string;
  ingredients?: string[];
  allergens?: string[];
  prepTimeMins?: number;
  isAvailable?: boolean;
  customizationGroups?: UpsertMealCustomizationGroupInput[];
}

/**
 * The menu read model echoes `id`s on customization groups/options, but the write
 * DTOs are strict (`forbidNonWhitelisted`) — sending an `id` back is a 400.
 * Whatever the caller hands in, only the whitelisted fields go out.
 */
function toMealPayload<T extends Partial<UpsertMealInput>>(input: T): T {
  if (!input.customizationGroups) return input;
  return {
    ...input,
    customizationGroups: input.customizationGroups.map((group) => ({
      name: group.name,
      isRequired: group.isRequired,
      minSelect: group.minSelect,
      maxSelect: group.maxSelect,
      options: group.options.map((option) => ({
        name: option.name,
        priceDelta: option.priceDelta,
        ...(option.isDefault !== undefined ? { isDefault: option.isDefault } : {}),
      })),
    })),
  };
}

export const kitchenMenuApi = {
  list: (includeUnavailable = true) =>
    request<MealDetail[]>(`/partner/menu?includeUnavailable=${includeUnavailable}`),
  get: (id: string) => request<MealDetail>(`/partner/menu/${id}`),
  create: (input: UpsertMealInput) => request<MealDetail>('/partner/menu', { method: 'POST', body: toMealPayload(input) }),
  update: (id: string, input: Partial<UpsertMealInput>) =>
    request<MealDetail>(`/partner/menu/${id}`, { method: 'PATCH', body: toMealPayload(input) }),
  setAvailability: (id: string, isAvailable: boolean) =>
    request<{ id: string; isAvailable: boolean }>(`/partner/menu/${id}/availability`, {
      method: 'PATCH',
      body: { isAvailable },
    }),
  remove: (id: string) => request<{ id: string }>(`/partner/menu/${id}`, { method: 'DELETE' }),
  /** Atomic bulk edit of up to 100 dishes. `preview: true` returns before/after without saving. */
  bulk: (input: BulkMenuInput) => request<BulkMenuResult>('/partner/menu/bulk', { method: 'POST', body: input }),
  analyze: (input: { name: string; description?: string; ingredients?: string[] }) =>
    request<NutritionAnalysisResult>('/partner/menu/analyze', { method: 'POST', body: input }),
};

// ── Orders ────────────────────────────────────────────────────────────────

/** Kitchen copy of a delivered order's invoice (short-lived signed link, opens in a new tab). */
export async function openKitchenInvoice(orderId: string): Promise<void> {
  const tab = window.open('', '_blank');
  try {
    const { path } = await request<{ path: string }>(`/partner/orders/${orderId}/invoice-link`, { method: 'POST' });
    const url = `${BASE_URL}/api/v1${path}`;
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (e) {
    tab?.close();
    throw e;
  }
}

export const kitchenOrdersApi = {
  incoming: () => request<KitchenOrderCard[]>('/partner/orders/incoming'),
  detail: (id: string) => request<KitchenOrderCard>(`/partner/orders/${id}`),
  /** Orders booked for later; they join the live queue shortly before their slot. */
  scheduled: () => request<KitchenOrderCard[]>('/partner/orders/scheduled'),
  advanceStatus: (id: string, status: OrderStatus, note?: string) =>
    request<KitchenOrderCard>(`/partner/orders/${id}/status`, { method: 'POST', body: { status, note } }),
  /** Powers the History view — any date range, any status, paginated. */
  list: (params: { page?: number; limit?: number; status?: OrderStatus[]; dateFrom?: string; dateTo?: string }) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.status?.length) query.set('status', params.status.join(','));
    if (params.dateFrom) query.set('dateFrom', params.dateFrom);
    if (params.dateTo) query.set('dateTo', params.dateTo);
    return request<Paginated<KitchenOrderCard>>(`/partner/orders?${query.toString()}`);
  },
};

// ── Stories ───────────────────────────────────────────────────────────────

export const kitchenStoriesApi = {
  list: () => request<KitchenStory[]>('/partner/stories'),
  publish: (input: {
    mediaType: string;
    mediaUrl: string;
    thumbnailUrl?: string;
    caption?: string;
    mealId?: string;
    hideLikeCount?: boolean;
    durationSec?: number;
  }) => request<KitchenStory>('/partner/stories', { method: 'POST', body: input }),
  deactivate: (id: string) => request<{ id: string }>(`/partner/stories/${id}`, { method: 'DELETE' }),
  updateCaption: (id: string, caption: string) =>
    request<KitchenStory>(`/partner/stories/${id}`, { method: 'PATCH', body: { caption } }),
  update: (id: string, input: { caption?: string; hideLikeCount?: boolean }) =>
    request<KitchenStory>(`/partner/stories/${id}`, { method: 'PATCH', body: input }),
};

// ── Dashboard ─────────────────────────────────────────────────────────────

export const kitchenDashboardApi = {
  summary: () => request<DashboardSummary>('/partner/dashboard/summary'),
};

// ── FSSAI Assistance ─────────────────────────────────────────────────────────

export const fssaiAssistanceApi = {
  status: () => request<FssaiAssistanceStatusResponse>('/partner/fssai-assistance/status'),
  start: () => request<FssaiAssistanceStatusResponse>('/partner/fssai-assistance/start', { method: 'POST' }),
  uploadDocument: (input: { type: FssaiAssistanceDocumentType; fileUrl: string }) =>
    request<FssaiAssistanceStatusResponse>('/partner/fssai-assistance/documents', { method: 'POST', body: input }),
  confirmPayment: () =>
    request<FssaiAssistanceStatusResponse>('/partner/fssai-assistance/confirm-payment', { method: 'POST' }),
  cancel: () => request<FssaiAssistanceStatusResponse>('/partner/fssai-assistance/cancel', { method: 'POST' }),
  /** Dev-only — the backend refuses this in production. */
  simulateAdvance: () =>
    request<FssaiAssistanceStatusResponse>('/partner/fssai-assistance/simulate/advance', { method: 'POST' }),
};

// ── Upload ────────────────────────────────────────────────────────────────

const MAX_MULTIPART_BYTES = 20 * 1024 * 1024;

async function uploadMultipart(file: File, purpose: string): Promise<UploadedFile> {
  // Fallback path (storage is not Cloudinary): the backend rejects anything over 20 MB, so fail fast.
  if (file.size > MAX_MULTIPART_BYTES) {
    throw new ApiError(413, `That file is too large (${Math.round(file.size / 1024 / 1024)} MB). Please pick one under 20 MB.`);
  }
  const form = new FormData();
  form.append('file', file);
  form.append('purpose', purpose);
  return request<UploadedFile>('/partner/upload', { method: 'POST', body: form });
}

export const kitchenUploadApi = {
  /** Direct-to-Cloudinary upload with progress; falls back to multipart when the backend has no direct storage. */
  upload: (file: File, purpose: string, opts: UploadOptions = {}): Promise<UploadedFile> =>
    uploadFileDirect(
      file,
      {
        sign: (info) => request<DirectSignResult>('/partner/upload/sign', { method: 'POST', body: { purpose, ...info } }),
        confirm: (info) => request<UploadedFile>('/partner/upload/confirm', { method: 'POST', body: { purpose, ...info } }),
        multipart: (f) => uploadMultipart(f, purpose),
        makeError: (message, status = 0) => new ApiError(status, message),
      },
      opts,
    ),
};

// ── BhojAI ────────────────────────────────────────────────────────────────

export const bhojaiApi = {
  sendMessage: (message: string) =>
    request<BhojAiMessageResult>('/partner/bhojai/message', { method: 'POST', body: { message } }),
  history: () => request<BhojAiHistoryResponse>('/partner/bhojai/history'),
  reset: () => request<null>('/partner/bhojai/reset', { method: 'POST' }),
};

// ── Notifications ─────────────────────────────────────────────────────────

export const notificationsApi = {
  list: (params: { category?: NotificationCategory; page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.category) query.set('category', params.category);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<NotificationListResponse>(`/partner/notifications${qs ? `?${qs}` : ''}`);
  },
  markRead: (id: string) => request<{ id: string; isRead: boolean }>(`/partner/notifications/${id}/read`, { method: 'POST' }),
  markAllRead: () => request<{ updatedCount: number }>('/partner/notifications/read-all', { method: 'POST' }),
};

// ── Payouts ───────────────────────────────────────────────────────────────

export const earningsExportApi = {
  /** Rows, totals and ready-to-save CSV text for a date range (IST, YYYY-MM-DD, max 1 year). */
  get: (from: string, to: string) => request<EarningsExport>(`/partner/earnings-export?from=${from}&to=${to}`),
};

export const payoutsApi = {
  summary: () => request<PayoutSummary>('/partner/payouts/summary'),
  request: () => request<Payout>('/partner/payouts/request', { method: 'POST' }),
  transactions: (params: { page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<TransactionListResponse>(`/partner/payouts${qs ? `?${qs}` : ''}`);
  },
};

// ── Operating Hours ───────────────────────────────────────────────────────

export const operatingHoursApi = {
  get: () => request<WeeklySchedule>('/partner/operating-hours'),
  updateDay: (
    dayOfWeek: DayOfWeek,
    input: { isClosed: boolean; isOvernight?: boolean; session1Start?: string; session1End?: string; session2Start?: string; session2End?: string },
  ) => request<OperatingHoursDay>(`/partner/operating-hours/${dayOfWeek}`, { method: 'PUT', body: input }),
  upsertHoliday: (input: {
    date: string;
    isClosed: boolean;
    session1Start?: string;
    session1End?: string;
    session2Start?: string;
    session2End?: string;
    note?: string;
  }) => request<HolidayOverride>('/partner/operating-hours/holidays', { method: 'POST', body: input }),
  removeHoliday: (date: string) => request<null>(`/partner/operating-hours/holidays/${date}`, { method: 'DELETE' }),
  /** Close the kitchen for a date range (IST, inclusive) with an optional message customers see. */
  createClosure: (input: { from: string; to: string; message?: string }) =>
    request<{ from: string; to: string; message: string | null; days: number }>('/partner/operating-hours/closures', { method: 'POST', body: input }),
  removeClosure: (from: string, to: string) =>
    request<{ from: string; to: string; daysRemoved: number }>(`/partner/operating-hours/closures?from=${from}&to=${to}`, { method: 'DELETE' }),
};

// ── Reels ─────────────────────────────────────────────────────────────────
// Powers the Reels management page at /partner/reels and the reel picker on
// /partner/ads. Upload the video (purpose REEL_VIDEO) and optional thumbnail
// (purpose REEL_THUMBNAIL) via kitchenUploadApi first, then publish the URLs.

export const kitchenReelsApi = {
  list: () => request<KitchenReel[]>('/partner/reels'),
  publish: (input: {
    videoUrl: string;
    thumbnailUrl?: string;
    caption?: string;
    hashtags?: string[];
    mealId?: string;
    hideLikeCount?: boolean;
    /** Backend accepts 3-120 seconds; omit when unknown. */
    durationSec?: number;
  }) =>
    request<KitchenReel>('/partner/reels', { method: 'POST', body: input }),
  update: (id: string, input: { caption?: string; hashtags?: string[]; hideLikeCount?: boolean }) =>
    request<KitchenReel>(`/partner/reels/${id}`, { method: 'PATCH', body: input }),
  archive: (id: string) => request<{ id: string }>(`/partner/reels/${id}`, { method: 'DELETE' }),
  pause: (id: string) => request<{ id: string; isPaused: boolean }>(`/partner/reels/${id}/pause`, { method: 'POST' }),
  resume: (id: string) => request<{ id: string; isPaused: boolean }>(`/partner/reels/${id}/resume`, { method: 'POST' }),
};

// ── Order Chat ────────────────────────────────────────────────────────────
// Calling `messages()` marks unread CUSTOMER messages as read (server-side side effect).

export const orderChatApi = {
  messages: (orderId: string) => request<OrderChatMessage[]>(`/partner/orders/${orderId}/messages`),
  send: (orderId: string, body: string, advanceToStatus?: KitchenAdvanceStatus) =>
    request<OrderChatMessage>(`/partner/orders/${orderId}/messages`, {
      method: 'POST',
      body: { body, advanceToStatus },
    }),
};

// ── Ads / Reel Campaigns ──────────────────────────────────────────────────

export const adsApi = {
  estimateReach: (dailyBudgetRs: number) =>
    request<CampaignReachEstimate>(`/partner/ads/campaigns/estimate?dailyBudgetRs=${dailyBudgetRs}`),
  /** `durationDays` is mandatory — the full `dailyBudgetRs × durationDays` cost is charged from the wallet immediately. */
  create: (input: { reelId: string; dailyBudgetRs: number; durationDays: number }) =>
    request<Campaign>('/partner/ads/campaigns', { method: 'POST', body: input }),
  list: (status?: CampaignStatus) =>
    request<Campaign[]>(`/partner/ads/campaigns${status ? `?status=${status}` : ''}`),
  get: (id: string) => request<Campaign>(`/partner/ads/campaigns/${id}`),
  analytics: (ids: string[]) =>
    request<Campaign[]>(`/partner/ads/campaigns/analytics?ids=${ids.map(encodeURIComponent).join(',')}`),
  pause: (id: string) => request<Campaign>(`/partner/ads/campaigns/${id}/pause`, { method: 'POST' }),
  resume: (id: string) => request<Campaign>(`/partner/ads/campaigns/${id}/resume`, { method: 'POST' }),
  stop: (id: string) => request<Campaign>(`/partner/ads/campaigns/${id}/stop`, { method: 'POST' }),
};

// ── AI Optimization Suggestions ───────────────────────────────────────────
// Capped to one real AI call per kitchen per IST calendar day — `generate()`
// called again the same day just re-returns that day's batch (expected, not
// an error). Can also 400 (zero ACTIVE campaigns) or 503 (Gemini is down);
// both are normal, retry-able error states callers should handle explicitly.

export const suggestionsApi = {
  generate: () => request<CampaignSuggestion[]>('/partner/ads/suggestions/generate', { method: 'POST' }),
  list: (params: { status?: SuggestionStatus; q?: string; page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.q) query.set('q', params.q);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<SuggestionListResponse>(`/partner/ads/suggestions${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<CampaignSuggestion>(`/partner/ads/suggestions/${id}`),
  /** Only callable while `status === 'NEW'` — 400 otherwise. */
  apply: (id: string) => request<CampaignSuggestion>(`/partner/ads/suggestions/${id}/apply`, { method: 'POST' }),
  /** Only callable while `status === 'NEW'` — 400 otherwise. */
  dismiss: (id: string) => request<CampaignSuggestion>(`/partner/ads/suggestions/${id}/dismiss`, { method: 'POST' }),
};

// ── Wallet ────────────────────────────────────────────────────────────────

export const walletApi = {
  summary: () => request<WalletSummary>('/partner/wallet'),
  transactions: (params: { page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<WalletTransactionListResponse>(`/partner/wallet/transactions${qs ? `?${qs}` : ''}`);
  },
  /** Completes immediately — no payment gateway wired, same as every other payment-adjacent flow in this app. */
  topup: (amountRs: number) =>
    request<WalletTopupResult>('/partner/wallet/topup', { method: 'POST', body: { amountRs } }),
};

// ── Kitchen Premium Plans ─────────────────────────────────────────────────

export const premiumApi = {
  listTiers: () => request<PremiumTierCatalog[]>('/partner/premium/tiers'),
  subscription: () => request<PremiumSubscription>('/partner/premium/subscription'),
  /** Same endpoint serves first purchase and upgrading from an existing tier. Charges the wallet immediately. */
  purchase: (tier: PremiumTier) =>
    request<PremiumSubscription>('/partner/premium/purchase', { method: 'POST', body: { tier } }),
};

// ── Subscriptions (kitchen-facing) ────────────────────────────────────────

export const subscriptionsApi = {
  list: (params: { status?: SubscriptionStatus; q?: string; page?: number; limit?: number } = {}) => {
    const query = new URLSearchParams();
    if (params.status) query.set('status', params.status);
    if (params.q) query.set('q', params.q);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return request<SubscriptionListResponse>(`/partner/subscriptions${qs ? `?${qs}` : ''}`);
  },
  get: (id: string) => request<SubscriptionDetail>(`/partner/subscriptions/${id}`),
  approve: (id: string) => request<SubscriptionDetail>(`/partner/subscriptions/${id}/approve`, { method: 'POST' }),
  reject: (id: string, reason: string) =>
    request<SubscriptionDetail>(`/partner/subscriptions/${id}/reject`, { method: 'POST', body: { reason } }),
  pause: (id: string) => request<SubscriptionDetail>(`/partner/subscriptions/${id}/pause`, { method: 'POST' }),
  resume: (id: string) => request<SubscriptionDetail>(`/partner/subscriptions/${id}/resume`, { method: 'POST' }),
  dispatchDelivery: (id: string, date: string) =>
    request<SubscriptionDelivery>(`/partner/subscriptions/${id}/deliveries/${date}/dispatch`, { method: 'POST' }),
  skipDelivery: (id: string, date: string, reason?: string) =>
    request<SubscriptionDelivery>(`/partner/subscriptions/${id}/deliveries/${date}/skip`, {
      method: 'POST',
      body: reason ? { reason } : undefined,
    }),
};

// ── Subscription Plans (kitchen-facing) ─────────────────────────────────────

export const subscriptionPlansApi = {
  list: () => request<SubscriptionPlan[]>('/partner/subscription-plans'),
  create: (input: CreateSubscriptionPlanInput) =>
    request<SubscriptionPlan>('/partner/subscription-plans', { method: 'POST', body: input }),
  update: (id: string, input: UpdateSubscriptionPlanInput) =>
    request<SubscriptionPlan>(`/partner/subscription-plans/${id}`, { method: 'PATCH', body: input }),
};

// ── Catalog (public) ──────────────────────────────────────────────────────

export interface MealCategoryOption {
  id: string;
  slug: string;
  name: string;
  slot: string | null;
}

export const catalogApi = {
  cuisines: () => request<Cuisine[]>('/catalog/cuisines', { skipAuth: true }),
  categories: () => request<MealCategoryOption[]>('/catalog/categories', { skipAuth: true }),
};

// ── Kitchens (public) ─────────────────────────────────────────────────────

export const kitchensPublicApi = {
  get: (idOrSlug: string) => request<PublicKitchenDetail>(`/kitchens/${encodeURIComponent(idOrSlug)}`, { skipAuth: true }),
};

// ── Reviews (public read endpoints, filtered to this kitchen's id) ─────────

export interface KitchenReview {
  id: string;
  rating: number;
  comment: string | null;
  photos: string[];
  tags: string[];
  createdAt: string;
  meal: { id: string; name: string } | null;
  author: { name: string; initials: string; avatar: string | null };
  /** The kitchen's public reply, if any. */
  reply?: { text: string; at: string; updatedAt: string | null; kitchenName: string | null } | null;
}

export interface ReviewSummary {
  average: number;
  total: number;
  distribution: { star: number; count: number; percent: number }[];
}

export const kitchenReviewsApi = {
  reply: (reviewId: string, text: string) =>
    request<{ id: string; replyText: string | null; replyAt: string | null; replyUpdatedAt: string | null }>(`/partner/reviews/${reviewId}/reply`, {
      method: 'PUT',
      body: { text },
    }),
  deleteReply: (reviewId: string) => request<{ id: string; removed: boolean }>(`/partner/reviews/${reviewId}/reply`, { method: 'DELETE' }),
  summary: (kitchenId: string) =>
    request<ReviewSummary>(`/kitchens/${encodeURIComponent(kitchenId)}/reviews/summary`, { skipAuth: true }),
  list: (kitchenId: string, params: { page?: number; limit?: number; sortBy?: string; rating?: number } = {}) => {
    const query = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) query.set(k, String(v));
    const qs = query.toString();
    return request<Paginated<KitchenReview>>(`/kitchens/${encodeURIComponent(kitchenId)}/reviews${qs ? `?${qs}` : ''}`, { skipAuth: true });
  },
};

// ── Support (public) ──────────────────────────────────────────────────────

export const kitchenSupportApi = {
  contact: () =>
    request<{
      whatsapp: { number: string; url: string } | null;
      email: string | null;
      phone: string | null;
      hours: string | null;
    }>('/config/support', { skipAuth: true }),
  faqs: () => request<{ id: string; category: string; question: string; answer: string }[]>('/config/faqs', { skipAuth: true }),
};

// ── Public config (no auth) ───────────────────────────────────────────────

export const kitchenConfigApi = {
  pricing: () =>
    request<{ partnerCommissionPercent: number; paymentsEnabled: boolean }>('/config/pricing', { skipAuth: true }),
};

// ── Kitchen coupons ───────────────────────────────────────────────────────

export const kitchenCouponsApi = {
  list: () => request<{ limits: KitchenCouponLimits; items: KitchenCoupon[] }>('/partner/coupons'),
  create: (input: KitchenCouponInput) => request<KitchenCoupon>('/partner/coupons', { method: 'POST', body: input }),
  update: (id: string, input: KitchenCouponInput) => request<KitchenCoupon>(`/partner/coupons/${id}`, { method: 'PATCH', body: input }),
  setActive: (id: string, isActive: boolean) => request<KitchenCoupon>(`/partner/coupons/${id}/active`, { method: 'POST', body: { isActive } }),
  remove: (id: string) => request<{ deleted: boolean }>(`/partner/coupons/${id}`, { method: 'DELETE' }),
};
