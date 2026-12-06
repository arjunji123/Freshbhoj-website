// Cart / checkout / orders / subscriptions endpoints. Same paths + payloads as the mobile app
// (`freshbhoj app/src/api/endpoints/*`). Everything goes through `customerFetch`.
import { customerFetch } from "./customerApi";
import type {
  Address,
  AddressInput,
  Cart,
  Coupon,
  CreateBespokeSubscriptionInput,
  CreateSubscriptionFromPlanInput,
  SubscriptionDeliveryEntry,
  SubscriptionPlan,
  CreateReviewInput,
  CustomerSubscriptionDetail,
  CustomerSubscriptionSummary,
  KitchenLite,
  OrderCard,
  OrderChatMessage,
  OrderDetail,
  OrderStatus,
  OrderTracking,
  Paginated,
  PendingReviewPrompt,
  PlaceOrderInput,
  PricingConfig,
  OrderSupportThread,
  ScheduleSlots,
  SupportIssueType,
  SubscriptionQuoteInput,
  SubscriptionQuoteResult,
  WalletSummary,
} from "./commerceTypes";

export const cartApi = {
  get: () => customerFetch<Cart>("/customer/cart"),
  count: () => customerFetch<{ itemCount: number; lineCount: number }>("/customer/cart/count"),
  updateItem: (itemId: string, quantity: number) =>
    customerFetch<Cart>(`/customer/cart/items/${itemId}`, { method: "PATCH", body: { quantity } }),
  removeItem: (itemId: string) => customerFetch<Cart>(`/customer/cart/items/${itemId}`, { method: "DELETE" }),
  clear: () => customerFetch<Cart>("/customer/cart", { method: "DELETE" }),
  applyCoupon: (code: string) => customerFetch<Cart>("/customer/cart/coupon", { method: "POST", body: { code } }),
  removeCoupon: () => customerFetch<Cart>("/customer/cart/coupon", { method: "DELETE" }),
  applyCoins: () => customerFetch<Cart>("/customer/cart/coins", { method: "POST" }),
  removeCoins: () => customerFetch<Cart>("/customer/cart/coins", { method: "DELETE" }),
};

export const couponsApi = {
  list: (itemsTotal = 0) => customerFetch<Coupon[]>("/coupons", { query: { itemsTotal } }),
};

export const addressesApi = {
  list: () => customerFetch<Address[]>("/customer/addresses"),
  create: (input: AddressInput) => customerFetch<Address>("/customer/addresses", { method: "POST", body: input }),
  update: (id: string, input: Partial<AddressInput>) => customerFetch<Address>(`/customer/addresses/${id}`, { method: "PATCH", body: input }),
  setDefault: (id: string) => customerFetch<Address>(`/customer/addresses/${id}/default`, { method: "PATCH" }),
  remove: (id: string) => customerFetch<{ id: string }>(`/customer/addresses/${id}`, { method: "DELETE" }),
};

export const configApi = {
  pricing: () => customerFetch<PricingConfig>("/config/pricing", { skipAuth: true }),
};

export const walletApi = {
  summary: () => customerFetch<WalletSummary>("/customer/wallet"),
};

/** Printable invoice / order receipt. The link is a short-lived signed URL, so a new tab can open it without headers. */
export async function openOrderInvoice(orderId: string): Promise<void> {
  // Open the tab synchronously (popup blockers only allow it inside the click), then point it at the signed link.
  const tab = window.open("", "_blank");
  try {
    const { path } = await customerFetch<{ path: string }>(`/customer/orders/${orderId}/invoice-link`, { method: "POST" });
    const url = `${process.env.NEXT_PUBLIC_BASE_URL}/api/v1${path}`;
    if (tab) tab.location.href = url;
    else window.location.href = url;
  } catch (e) {
    tab?.close();
    throw e;
  }
}

export const ordersApi = {
  place: (input: PlaceOrderInput) => customerFetch<OrderDetail>("/customer/orders", { method: "POST", body: input }),
  history: (params: { page?: number; limit?: number; status?: OrderStatus[] } = {}) =>
    customerFetch<Paginated<OrderCard>>("/customer/orders", { query: params as Record<string, unknown> }),
  active: () => customerFetch<OrderDetail[]>("/customer/orders/active"),
  detail: (id: string) => customerFetch<OrderDetail>(`/customer/orders/${id}`),
  tracking: (id: string) => customerFetch<OrderTracking>(`/customer/orders/${id}/tracking`),
  cancel: (id: string, reason?: string) =>
    customerFetch<OrderDetail>(`/customer/orders/${id}/cancel`, { method: "POST", body: { reason } }),
  scheduleSlots: (kitchenId: string) => customerFetch<ScheduleSlots>("/customer/orders/schedule-slots", { query: { kitchenId } }),
  reorder: (id: string) =>
    customerFetch<{ cart: Cart; addedCount: number; skippedItems: string[] }>(`/customer/orders/${id}/reorder`, { method: "POST" }),
};

/** Post-order help ("Get help with this order"): one ticket thread per order, replies from FreshBhoj support. */
export const orderSupportApi = {
  get: (orderId: string) => customerFetch<OrderSupportThread>(`/customer/orders/${orderId}/support`),
  open: (orderId: string, issueType: SupportIssueType, message: string) =>
    customerFetch<OrderSupportThread & { created: boolean }>(`/customer/orders/${orderId}/support`, { method: "POST", body: { issueType, message } }),
  reply: (orderId: string, message: string) =>
    customerFetch<OrderSupportThread>(`/customer/orders/${orderId}/support/messages`, { method: "POST", body: { message } }),
};

export const orderChatApi = {
  list: (orderId: string) => customerFetch<OrderChatMessage[]>(`/customer/orders/${orderId}/messages`),
  send: (orderId: string, body: string) =>
    customerFetch<OrderChatMessage>(`/customer/orders/${orderId}/messages`, { method: "POST", body: { body } }),
};

export const reviewsApi = {
  create: (kitchenId: string, input: CreateReviewInput) =>
    customerFetch<unknown>(`/customer/reviews/kitchens/${kitchenId}`, { method: "POST", body: input }),
  pending: () => customerFetch<PendingReviewPrompt[]>("/customer/reviews/pending"),
};

export const subscriptionsApi = {
  list: () => customerFetch<CustomerSubscriptionSummary[]>("/customer/subscriptions"),
  detail: (id: string) => customerFetch<CustomerSubscriptionDetail>(`/customer/subscriptions/${id}`),
  createBespoke: (input: CreateBespokeSubscriptionInput) =>
    customerFetch<{ id: string; status: string }>("/customer/subscriptions", { method: "POST", body: input }),
  createFromPlan: (input: CreateSubscriptionFromPlanInput) =>
    customerFetch<{ id: string; status: string }>("/customer/subscriptions", { method: "POST", body: input }),
  /** `date` must be `YYYY-MM-DD`. */
  swapMeal: (id: string, date: string, mealId: string) =>
    customerFetch<SubscriptionDeliveryEntry>(`/customer/subscriptions/${id}/deliveries/${date}/meal`, { method: "POST", body: { mealId } }),
  quote: (input: SubscriptionQuoteInput) =>
    customerFetch<SubscriptionQuoteResult>("/customer/subscriptions/quote", { method: "POST", body: input }),
  pause: (id: string, days?: number) =>
    customerFetch<CustomerSubscriptionDetail>(`/customer/subscriptions/${id}/pause`, { method: "POST", body: days ? { days } : undefined }),
  resume: (id: string) => customerFetch<CustomerSubscriptionDetail>(`/customer/subscriptions/${id}/resume`, { method: "POST" }),
  cancel: (id: string) => customerFetch<CustomerSubscriptionDetail>(`/customer/subscriptions/${id}/cancel`, { method: "POST" }),
  pauseAll: (days: number) =>
    customerFetch<{ pausedCount: number; pausedUntil: string }>("/customer/subscriptions/pause-all", { method: "POST", body: { days } }),
};

export const kitchenPlansApi = {
  list: (kitchenId: string) => customerFetch<SubscriptionPlan[]>(`/kitchens/${kitchenId}/subscription-plans`),
};

export const kitchenSearchApi = {
  list: (q?: string, page = 1) =>
    customerFetch<Paginated<KitchenLite>>("/kitchens", { skipAuth: true, query: { q, page, limit: 12 } }),
};
