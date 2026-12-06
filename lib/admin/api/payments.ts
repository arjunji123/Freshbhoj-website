// Typings for /admin/payments (summary, COD, transactions, payouts, withdrawals). Amounts are whole RUPEES.
export interface PaymentsSummary {
  range: { from: string; to: string };
  commissionPercent: number;
  /** Revenue / GMV of delivered orders: items + delivery + GST - discounts, WITHOUT tips. */
  gmv: number;
  /** Tips (pass-through to kitchens) on delivered orders; not revenue. */
  tips: number;
  deliveredOrders: number;
  itemsSubtotal: number;
  discountsGiven: number;
  gstCollected: number;
  deliveryFees: number;
  commissionBase: number;
  commissionEarned: number;
  kitchenNetEarnings: number;
  grossOrderValueByPaymentMethod: Array<{ paymentMethod: string; orders: number; value: number; tips?: number }>;
  refunds: { amount: number; walletRefunds: number; refundedOrders: number };
  walletTopups: { customer: { amount: number; count: number }; kitchen: { amount: number; count: number } };
  walletLiabilities: { customerWallets: number; customerWalletCount: number; kitchenWallets: number; asOf: string };
  kitchenPayouts: { paid: { amount: number; count: number }; pending: { amount: number; count: number; asOf: string } };
  adRevenue: { gross: number; refunded: number; net: number };
  premiumRevenue: { amount: number; count: number };
  cod: { orders: number; collected: number; tips?: number; commissionDue: number; kitchenNet: number; settled: number | null; note: string };
  timeseries: Array<{ date: string; orders: number; revenue: number; tips?: number; commission: number }>;
}
export interface CodReport {
  range: { from: string; to: string };
  orders: number;
  collected: number;
  tips?: number;
  commissionDue: number;
  kitchenNet: number;
  settled: number | null;
  note: string;
  byKitchen: Array<{ kitchenId: string; name: string; orders: number; collected: number; commissionDue: number; kitchenNet: number }>;
}
export interface CustomerTxn {
  id: string;
  type: "CREDIT" | "DEBIT";
  reason: string;
  amountRs: number;
  description: string | null;
  reference: string | null;
  createdAt: string;
  balanceAfter: number | null;
  currentWalletBalance: number;
  user: { id: string; fullName: string | null; phone: string };
}
export interface KitchenTxn {
  id: string;
  type: "CREDIT" | "DEBIT";
  reason: string;
  amountRs: number;
  description: string | null;
  reference: string | null;
  createdAt: string;
  balanceAfter: number | null;
  currentWalletBalance: number;
  kitchen: { id: string; name: string };
}
export type PayoutStatus = "REQUESTED" | "PROCESSING" | "PAID" | "FAILED";
export interface PayoutRow {
  id: string;
  amount: number;
  status: PayoutStatus;
  transferRef: string | null;
  utr: string | null;
  failureReason: string | null;
  requestedAt: string;
  processedAt: string | null;
  paidAt: string | null;
  kitchen: { id: string; name: string } | null;
  owner: { accountId: string; name: string | null; phone: string };
  /** MANUAL (kitchen requested) or WEEKLY_BATCH (calculated by the weekly job). */
  source?: string;
  windowStart?: string | null;
  windowEnd?: string | null;
  batchOrderCount?: number | null;
  batchGrossAmount?: number | null;
  batchCommission?: number | null;
  batchRefunds?: number | null;
}
export interface PayoutBatchResult {
  window: { start: string; end: string };
  dryRun: boolean;
  created: number;
  existing: number;
  totalAmount: number;
  kitchens: Array<{ kitchenId: string; orders: number; gross: number; refunds: number; commission: number; net: number; amount: number; outcome: string }>;
}
export interface PayoutDetail extends PayoutRow {
  bankAccount: { ifsc?: string; bankName?: string; accountHolderName?: string; accountNumberLast4?: string; [k: string]: unknown } | null;
  earningsAtRequest: { deliveredOrders: number; commissionBase: number; netEarnings: number; commissionPercent: number };
  orders: {
    note: string;
    items: Array<{ id: string; orderNumber: string; itemsTotal: number; discount: number; taxes: number; deliveryFee: number; totalAmount: number; paymentMethod: string; deliveredAt: string }>;
  };
  otherPayouts: Array<{ id: string; amount: number; status: PayoutStatus; requestedAt: string; paidAt: string | null }>;
}
export type WithdrawalStatus = PayoutStatus;
export interface WithdrawalRow {
  id: string;
  amountRs: number;
  status: WithdrawalStatus;
  statusLabel: "PENDING" | "APPROVED" | "PAID" | "REJECTED";
  destination: Record<string, unknown> | null;
  failureReason: string | null;
  requestedAt: string;
  processedAt: string | null;
  paidAt: string | null;
  user: { id: string; fullName: string | null; phone: string };
  walletBalance: number;
}
export interface WithdrawalDetail extends WithdrawalRow {
  utr: string | null;
  walletTransactions: Array<{ id: string; type: "CREDIT" | "DEBIT"; reason: string; amountRs: number; description: string | null; createdAt: string }>;
  history: Array<{ action: string; at: string; note?: string; utr?: string; reason?: string }>;
}
