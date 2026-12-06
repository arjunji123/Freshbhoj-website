// Types for cart / checkout / orders / subscriptions. Mirrors `freshbhoj app/src/api/types.ts`
// (same backend), trimmed to what the website uses.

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
export type MealSlot = "BREAKFAST" | "LUNCH" | "DINNER" | "SNACKS";
export type OrderStatus = "PENDING_PAYMENT" | "SCHEDULED" | "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
export type PaymentMethod = "UPI" | "CARD" | "WALLET" | "COD";
export type PaymentStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "REFUNDED";
export type AddressLabel = "HOME" | "WORK" | "OTHER";
export type DayOfWeek = "MONDAY" | "TUESDAY" | "WEDNESDAY" | "THURSDAY" | "FRIDAY" | "SATURDAY" | "SUNDAY";
export type BillingCycle = "WEEKLY" | "MONTHLY";

// ── Cart ──────────────────────────────────────────────────────────────────

export interface CartLine {
  id: string;
  quantity: number;
  specialInstructions: string | null;
  unitPrice: number;
  lineTotal: number;
  customizations: Array<{ id: string; name: string; priceDelta: number }>;
  meal: {
    id: string;
    name: string;
    image: string | null;
    basePrice: number;
    mrp: number | null;
    foodType: FoodType;
    calories: number | null;
    proteinG: number | null;
    isAvailable: boolean;
  };
}

export interface PriceBreakdown {
  itemsTotal: number;
  deliveryFee: number;
  taxes: number;
  couponDiscount: number;
  coinDiscount: number;
  discount: number;
  /** Optional tip (rupees); only present on order bills, never on the cart quote. */
  tipAmount?: number;
  totalAmount: number;
  freeDeliveryApplied: boolean;
  amountToFreeDelivery: number;
  minOrderValue: number;
  freeDeliveryAbove: number;
  isQuoted?: boolean;
}

export interface Cart {
  id: string;
  isEmpty: boolean;
  itemCount: number;
  kitchen: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    isVerified: boolean;
    prepTimeMins: number;
    isOpenNow: boolean;
  } | null;
  items: CartLine[];
  coupon: { code: string | null; title: string | null; discount: number; invalidReason: string | null };
  coins: {
    balance: number;
    applied: number;
    discount: number;
    maxRedeemable: number;
    minOrderValue: number;
    maxPerOrder: number;
    invalidReason: string | null;
  };
  pricing: PriceBreakdown;
  checkout: { canCheckout: boolean; blockers: string[] };
  updatedAt: string;
}

export interface Coupon {
  code: string;
  title: string;
  description: string | null;
  type: "FLAT" | "PERCENT";
  value: number;
  minOrderValue: number;
  maxDiscount: number | null;
  validTill: string;
  isApplicable: boolean;
  amountNeeded: number;
}

// ── Addresses ─────────────────────────────────────────────────────────────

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

// ── Config ────────────────────────────────────────────────────────────────

export interface ConfigPaymentMethod {
  value: PaymentMethod | string;
  label: string;
  available: boolean;
}
export interface PricingConfig {
  deliveryFeeRs?: number;
  freeDeliveryAboveRs?: number;
  minOrderValueRs?: number;
  paymentsEnabled?: boolean;
  paymentMethods?: ConfigPaymentMethod[];
  tip?: { maxRs: number; chips: number[] };
  scheduling?: { maxDaysAhead: number; bufferMins: number };
}

export interface WalletSummary {
  balanceRs: number;
  totalCreditsRs: number;
  thisMonthSpentRs: number;
}

// ── Orders ────────────────────────────────────────────────────────────────

export interface TrackingStep {
  status: OrderStatus;
  label: string;
  description: string;
  isDone: boolean;
  isCurrent: boolean;
  at: string | null;
}

export interface OrderCard {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  statusLabel: string;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  itemCount: number;
  thumbnails: string[];
  itemSummary: string;
  kitchen: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    isVerified: boolean;
    rating: number;
    contactPhone: string | null;
    locality: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  placedAt: string;
  deliveredAt: string | null;
  isActive: boolean;
  canReorder: boolean;
  isRated: boolean;
  createdAt: string;
}

export interface OrderDetail extends OrderCard {
  items: Array<{
    id: string;
    mealId: string | null;
    name: string;
    image: string | null;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    customizations: Array<{ id: string; name: string; priceDelta: number }>;
    specialInstructions: string | null;
  }>;
  pricing: {
    itemsTotal: number;
    deliveryFee: number;
    taxes: number;
    discount: number;
    couponDiscount: number;
    coinsRedeemed: number;
    coinDiscount: number;
    tipAmount: number;
    totalAmount: number;
    couponCode: string | null;
  };
  address: Record<string, unknown>;
  orderNotes: string | null;
  slot: { type: "NOW" | "SCHEDULED"; scheduledFor: string | null };
  eta: { etaMinutes: number; expectedAt: string; minutesRemaining: number; rangeLabel: string; text: string };
  tracking: { isCancelled: boolean; currentIndex: number; cancelledAt: string | null; steps: TrackingStep[]; timeline: Array<{ status: OrderStatus; label: string; note: string | null; at: string }> };
  refund: { state: "REFUNDED" | "PENDING" | "NONE"; amount: number; label: string } | null;
  deliveryPartner: { id: string; name: string; phone: string; photoUrl: string | null; vehicleNumber: string | null } | null;
  cancelReason: string | null;
  canCancel: boolean;
  support: { whatsapp: string; kitchenPhone: string | null };
}

export type OrderTracking = Pick<
  OrderDetail,
  "id" | "orderNumber" | "status" | "statusLabel" | "canCancel" | "tracking" | "eta" | "kitchen" | "deliveryPartner" | "support" | "refund" | "slot"
> & { hasUnreadKitchenMessages: boolean };

export interface PlaceOrderInput {
  addressId: string;
  paymentMethod?: PaymentMethod;
  slotType?: "NOW" | "SCHEDULED";
  scheduledFor?: string;
  /** Optional tip in whole rupees (0 to the configured max). */
  tipAmount?: number;
  orderNotes?: string;
}

/** Delivery-later slot grid from `GET /customer/orders/schedule-slots` (IST days, validated like placement). */
export interface ScheduleSlots {
  kitchenId: string;
  minLeadMins: number;
  maxDaysAhead: number;
  stepMins: number;
  days: Array<{ date: string; label: string; slots: Array<{ at: string; label: string }> }>;
}

export type SupportIssueType = "LATE" | "MISSING_ITEM" | "WRONG_ITEM" | "QUALITY" | "PAYMENT_REFUND" | "OTHER";

export interface OrderSupportThread {
  issueTypes: Array<{ value: SupportIssueType; label: string }>;
  canOpen: boolean;
  ticket: null | {
    id: string;
    status: "OPEN" | "RESOLVED";
    issueType: SupportIssueType | null;
    createdAt: string;
    resolvedAt: string | null;
    resolutionNote: string | null;
    messages: Array<{ id: string; sender: "CUSTOMER" | "SUPPORT"; body: string; createdAt: string }>;
  };
}

export interface OrderChatMessage {
  id: string;
  sender: "KITCHEN" | "CUSTOMER";
  body: string;
  triggeredStatus: OrderStatus | null;
  isRead: boolean;
  createdAt: string;
}

export interface PendingReviewPrompt {
  orderId: string;
  orderNumber: string;
  deliveredAt: string | null;
  kitchen: { id: string; name: string; logoUrl: string | null };
  highlightItem: { name: string; imageUrl: string | null; mealId: string | null } | null;
}

export interface CreateReviewInput {
  rating: number;
  orderId?: string;
  mealId?: string;
  comment?: string;
  tags?: string[];
}

// ── Subscriptions ─────────────────────────────────────────────────────────

export type CustomerSubscriptionStatus = "PENDING" | "ACTIVE" | "PAUSED" | "CANCELLED" | "REJECTED";

export interface CustomerSubscriptionSummary {
  id: string;
  planName: string;
  foodType: FoodType;
  mealsPerDay: number;
  deliveryDays: DayOfWeek[];
  deliveryTime: MealSlot;
  billingCycle: BillingCycle;
  pricePerCycle: number;
  paymentMethod: PaymentMethod;
  status: CustomerSubscriptionStatus;
  startDate: string;
  approvedAt: string | null;
  pausedAt: string | null;
  pausedUntil: string | null;
  cancelledAt: string | null;
  createdAt: string;
  kitchen: { id: string; name: string; logoUrl: string | null; slug: string };
}

export interface SubscriptionDeliveryEntry {
  date: string;
  status: "SCHEDULED" | "DISPATCHED" | "SKIPPED";
  dispatchedAt: string | null;
  skipReason: string | null;
  meal: { id: string; name: string; images: string[] } | null;
}

export interface CustomerSubscriptionDetail extends CustomerSubscriptionSummary {
  specialInstructions: string | null;
  rejectionReason: string | null;
  deliverySchedule: SubscriptionDeliveryEntry[];
  billingHistory: Array<{ cycleStart: string; amount: number; paymentStatus: PaymentStatus }>;
}

/** A kitchen-authored plan template (`GET /kitchens/:id/subscription-plans`, active plans only). */
export interface SubscriptionPlan {
  id: string;
  name: string;
  billingCycle: BillingCycle;
  deliveryDays: DayOfWeek[];
  mealsPerDay: number;
  priceRs: number;
  originalPriceRs: number | null;
  discountPercent: number;
  dietOptions: FoodType[];
  jainAvailable: boolean;
  slotOptions: MealSlot[];
  includesDescription: string;
  isPopular: boolean;
}

/** Plan-based request: planName/mealsPerDay/deliveryDays/billingCycle come from the plan, so they are omitted. */
export interface CreateSubscriptionFromPlanInput {
  kitchenId: string;
  planId: string;
  foodType: FoodType;
  deliveryTime: MealSlot;
  jainRequested?: boolean;
  specialInstructions?: string;
  addressId?: string;
  paymentMethod?: PaymentMethod;
  /** `YYYY-MM-DD` */
  startDate?: string;
}

export interface CreateBespokeSubscriptionInput {
  kitchenId: string;
  planName: string;
  foodType: FoodType;
  mealsPerDay: number;
  deliveryDays: DayOfWeek[];
  deliveryTime: MealSlot;
  billingCycle: BillingCycle;
  specialInstructions?: string;
  startDate?: string;
  addressId: string;
  paymentMethod: PaymentMethod;
  requestedCoins?: number;
}

export interface SubscriptionQuoteInput {
  kitchenId: string;
  planId?: string;
  mealsPerDay?: number;
  deliveryDays?: DayOfWeek[];
  billingCycle?: BillingCycle;
  paymentMethod?: PaymentMethod;
  requestedCoins?: number;
}

export interface SubscriptionQuoteResult {
  pricePerCycle: number;
  coinsDiscount: number;
  firstCycleAmount: number;
  coinsBalance: number;
  coinsEligible: boolean;
  maxRedeemableCoins: number;
}

/** Subset of the app's `KitchenCard`, enough for the wizard's kitchen picker. */
export interface KitchenLite {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  isVerified: boolean;
  rating: number;
  locality: string | null;
  city: string;
  isOpenNow: boolean;
}
