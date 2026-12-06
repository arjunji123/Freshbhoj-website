// Typings for /admin/orders. Amounts are whole RUPEES.
export type OrderStatus = "PENDING_PAYMENT" | "SCHEDULED" | "PLACED" | "ACCEPTED" | "PREPARING" | "OUT_FOR_DELIVERY" | "DELIVERED" | "CANCELLED";
export type PaymentMethod = "UPI" | "CARD" | "WALLET" | "COD";
export type PaymentStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "REFUNDED";

export const ORDER_STATUSES: OrderStatus[] = ["PENDING_PAYMENT", "SCHEDULED", "PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"];
export const ACTIVE_ORDER_STATUSES: OrderStatus[] = ["PLACED", "ACCEPTED", "PREPARING", "OUT_FOR_DELIVERY"];
/** The only forward step the admin API accepts (cancelling is a separate action). */
export const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PLACED: "ACCEPTED",
  ACCEPTED: "PREPARING",
  PREPARING: "OUT_FOR_DELIVERY",
  OUT_FOR_DELIVERY: "DELIVERED",
};
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Awaiting payment",
  SCHEDULED: "Scheduled",
  PLACED: "Placed",
  ACCEPTED: "Accepted",
  PREPARING: "Preparing",
  OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
};

export interface PartyRef {
  id: string;
  fullName: string | null;
  phone: string;
}
export interface OrderRow {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  itemsTotal: number;
  deliveryFee: number;
  taxes: number;
  discount: number;
  tipAmount?: number;
  totalAmount: number;
  couponCode: string | null;
  slotType: "NOW" | "SCHEDULED";
  scheduledFor: string | null;
  etaMinutes: number;
  placedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  createdAt: string;
  customer: PartyRef;
  kitchen: { id: string; name: string };
  itemLines: number;
  itemsCount: number;
  type: "instant" | "scheduled";
  eta: { etaMinutes: number; expectedAt: string };
}
export interface OrderStats {
  counts: Record<OrderStatus, number>;
  total: number;
  today: { date: string; placedOrders: number; placedValue: number; placedTips?: number; discountsGiven: number; deliveredOrders: number; deliveredValue: number; deliveredTips?: number; cancelledOrders: number };
}
export interface OrderItem {
  id: string;
  mealId: string | null;
  name: string;
  imageUrl: string | null;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  customizations: Array<{ id?: string; name?: string; groupName?: string; priceDelta?: number; price?: number; [k: string]: unknown }> | null;
  specialInstructions: string | null;
}
export interface OrderEvent {
  id: string;
  status: OrderStatus;
  note: string | null;
  createdAt: string;
}
export interface OrderMessage {
  id: string;
  sender: "KITCHEN" | "CUSTOMER";
  body: string;
  createdAt: string;
}
export interface WalletTxn {
  id: string;
  type: "CREDIT" | "DEBIT";
  reason: string;
  amountRs: number;
  description: string | null;
  referenceId?: string | null;
  createdAt: string;
}
export interface OrderDetail {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  type: "instant" | "scheduled";
  slotType: "NOW" | "SCHEDULED";
  scheduledFor: string | null;
  etaMinutes: number;
  placedAt: string | null;
  acceptedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  orderNotes: string | null;
  createdAt: string;
  updatedAt: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  customer: PartyRef & { email: string | null };
  kitchen: { id: string; name: string; slug: string; contactPhone: string | null; locality: string | null };
  items: OrderItem[];
  bill: { subtotal: number; discount: number; couponCode: string | null; couponDiscount: number; coinsRedeemed: number; gst: number; deliveryFee: number; tip?: number; total: number };
  address: { label?: string; customLabel?: string | null; line1?: string; line2?: string | null; landmark?: string | null; locality?: string; city?: string; state?: string; pincode?: string; receiverName?: string | null; receiverPhone?: string | null } | null;
  timeline: OrderEvent[];
  payment: { method: PaymentMethod; status: PaymentStatus; ref: string | null; paidAmount: number; refundedAmount: number; refundOwedAmount?: number; refundableAmount: number };
  chat: OrderMessage[];
  deliveryPartner: { id: string; name: string; phone: string; vehicleNumber: string | null; photoUrl: string | null } | null;
  reviews: Array<{ id: string; rating: number; comment: string | null; isHidden: boolean; createdAt: string }>;
  walletTransactions: WalletTxn[];
  refunds: Array<{ amount: number; reason: string; to: string; idempotencyKey: string | null; refundedTotal: number; remainingRefundable: number; at: string }>;
  notes: Array<{ id: string; note: string; at: string }>;
}
export interface RefundResult {
  to: string;
  ok: true;
  amount: number;
  replay: boolean;
  remainingRefundable: number;
  refundedTotal: number;
}
