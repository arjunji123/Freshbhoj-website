import { kitchenAuthApi, ApiError } from "../../../lib/kitchenApi";
import { CustomerApiError, customerAuthApi, toE164, type CustomerVerifyResult } from "../../../lib/customerApi";
import type { KitchenAccount, KitchenTokenPair } from "../../../lib/types";

export type AuthRole = "user" | "kitchen";

export interface KitchenVerifyResult {
  isNewAccount: boolean;
  account: KitchenAccount;
  tokens: KitchenTokenPair;
}

export type VerifyOutcome =
  | { role: "user"; result: CustomerVerifyResult }
  | { role: "kitchen"; result: KitchenVerifyResult };

/** Friendly message for any failure from either API client (rate limits already carry their own wording). */
export function authErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof CustomerApiError || err instanceof ApiError) return err.message || fallback;
  return fallback;
}

export function isValidPhone(digits: string): boolean {
  return /^[6-9]\d{9}$/.test(digits.replace(/\D/g, ""));
}

export async function sendOtpFor(role: AuthRole, digits: string): Promise<{ devOtp?: string }> {
  const phone = toE164(digits);
  const res = role === "kitchen" ? await kitchenAuthApi.sendOtp(phone) : await customerAuthApi.sendOtp(phone);
  return { devOtp: res.devOtp };
}

export async function verifyOtpFor(role: AuthRole, digits: string, otp: string): Promise<VerifyOutcome> {
  const phone = toE164(digits);
  if (role === "kitchen") return { role, result: await kitchenAuthApi.verifyOtp(phone, otp) };
  return { role, result: await customerAuthApi.verifyOtp(phone, otp) };
}

/** Only same-site absolute paths are honoured for `?next=`. */
export function safeNext(next: string | null | undefined, fallback = "/explore"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  return next;
}

/**
 * Persists the kitchen tokens and returns the page the kitchen belongs on, using the
 * same rule the partner login used: ACTIVE -> dashboard, everything else -> onboarding.
 * (`/partner/**` mounts its own provider, which picks the tokens up from storage.)
 */
export function completeKitchenSignIn(result: KitchenVerifyResult): string {
  kitchenAuthApi.setTokens(result.tokens);
  return result.account.status === "ACTIVE" ? "/partner/dashboard" : "/partner/onboarding";
}
