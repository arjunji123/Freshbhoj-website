// Typed wrappers for /admin/ledger and the per-user paged ledgers.
import { adminGet, type Paged, type QueryParams } from "../adminApi";

export type LedgerSource = "CUSTOMER_WALLET" | "COINS" | "KITCHEN_WALLET";
export interface LedgerRow {
  id: string;
  source: LedgerSource;
  type: "CREDIT" | "DEBIT";
  reason: string;
  /** Magnitude; `type` carries the sign. Rupees for wallets, coins for COINS. */
  amount: number;
  unit: "INR" | "COINS";
  description: string | null;
  /** Internal admin note (ADMIN_ADJUSTMENT). */
  note: string | null;
  subject: { kind: "user" | "kitchen"; id: string; name: string | null };
  referenceId: string | null;
  createdAt: string;
}

export const ledgerApi = {
  list: (q: QueryParams, signal?: AbortSignal) => adminGet<Paged<LedgerRow>>("/admin/ledger", q, { signal }),
  userWallet: (userId: string, q: QueryParams, signal?: AbortSignal) => adminGet<Paged<UserWalletTx>>(`/admin/users/${userId}/wallet-transactions`, q, { signal }),
  userCoins: (userId: string, q: QueryParams, signal?: AbortSignal) => adminGet<Paged<UserCoinTx>>(`/admin/users/${userId}/coin-transactions`, q, { signal }),
};

export interface UserWalletTx {
  id: string;
  type: "CREDIT" | "DEBIT";
  reason: string;
  amountRs: number;
  description: string | null;
  note: string | null;
  referenceId: string | null;
  createdAt: string;
}
export interface UserCoinTx {
  id: string;
  amount: number;
  reason: string;
  note: string | null;
  createdAt: string;
}

/** Human label for a ledger reason; unknown codes are title-cased, never shown raw. */
export const REASON_LABEL: Record<string, string> = {
  TOPUP: "Top-up",
  ORDER_PAYMENT: "Order payment",
  SUBSCRIPTION_PAYMENT: "Subscription payment",
  WITHDRAWAL: "Withdrawal",
  REFUND: "Refund",
  ADMIN_ADJUSTMENT: "Admin adjustment",
  REFERRAL_REFERRER_BONUS: "Referral bonus (referrer)",
  REFERRAL_REFEREE_BONUS: "Referral bonus (friend)",
  ORDER_REDEMPTION: "Used on an order",
  SUBSCRIPTION_REDEMPTION: "Used on a subscription",
  ORDER_REFUND: "Returned (order cancelled)",
  AD_BOOST: "Ad boost",
  PREMIUM_PLAN: "Premium plan",
  AD_REFUND: "Ad refund",
};
export const reasonLabel = (r: string) => REASON_LABEL[r] ?? r.toLowerCase().replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
