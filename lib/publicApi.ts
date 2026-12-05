// Unauthenticated reads used by the public marketing pages (and a few partner
// pages). Every function resolves to `null` / `[]` on any failure so a page can
// hide the section instead of showing invented placeholder data.

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL;
const TIMEOUT_MS = 8000;

async function publicGet<T>(path: string): Promise<T | null> {
  if (!BASE_URL) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${BASE_URL}/api/v1${path}`, { signal: controller.signal });
    if (!res.ok) return null;
    const body = await res.json().catch(() => null);
    if (!body || body.success === false) return null;
    return (body.data ?? null) as T | null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// ── Support contact (GET /config/support) ────────────────────────────────

export interface SupportContact {
  whatsapp: { number: string; url: string } | null;
  email: string | null;
  phone: string | null;
  hours: string | null;
}

export async function getSupportContact(): Promise<SupportContact | null> {
  const raw = await publicGet<Partial<SupportContact>>("/config/support");
  if (!raw) return null;
  return {
    whatsapp: raw.whatsapp?.url ? { number: raw.whatsapp.number ?? "", url: raw.whatsapp.url } : null,
    email: raw.email ?? null,
    phone: raw.phone ?? null,
    hours: raw.hours ?? null,
  };
}

export interface FaqItem {
  id: string;
  category: string;
  question: string;
  answer: string;
}

export async function getFaqs(category?: string): Promise<FaqItem[]> {
  const list = await publicGet<FaqItem[]>(`/config/faqs${category ? `?category=${encodeURIComponent(category)}` : ""}`);
  return Array.isArray(list) ? list.filter((f) => f?.question && f?.answer) : [];
}

// ── Platform config (GET /config/pricing) ─────────────────────────────────

export interface PublicConfig {
  commissionPercent: number | null;
  /** False until a payment gateway is live: top-ups, premium, ad boosts and FSSAI fees are refused server-side. */
  paymentsEnabled: boolean;
}

export const PUBLIC_CONFIG_PATH = "/config/pricing";

export async function getPublicConfig(): Promise<PublicConfig | null> {
  const raw = await publicGet<{ partnerCommissionPercent?: unknown; paymentsEnabled?: unknown }>(PUBLIC_CONFIG_PATH);
  if (!raw) return null;
  const pct = raw.partnerCommissionPercent;
  return {
    commissionPercent: typeof pct === "number" && Number.isFinite(pct) ? pct : null,
    // Anything other than an explicit `true` is treated as disabled.
    paymentsEnabled: raw.paymentsEnabled === true,
  };
}

// ── Cities & categories (GET /config/cities, /config/categories) ──────────

export interface ConfigCity {
  city: string;
  state: string;
  areas: { locality: string; pincode: string }[];
}

export async function getServiceableCities(): Promise<ConfigCity[]> {
  const list = await publicGet<ConfigCity[]>("/config/cities");
  return Array.isArray(list) ? list.filter((c) => c?.city) : [];
}

export interface ConfigCategory {
  id?: string;
  slug: string;
  name: string;
}

export async function getConfigCategories(): Promise<ConfigCategory[]> {
  const list = await publicGet<ConfigCategory[]>("/config/categories");
  return Array.isArray(list) ? list.filter((c) => c?.slug && c?.name) : [];
}

// ── Kitchens (GET /kitchens) ──────────────────────────────────────────────

export interface PublicKitchenCard {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  logoUrl: string | null;
  coverImage: string | null;
  isVerified: boolean;
  /** null when the kitchen has no reviews yet. */
  rating: number | null;
  ratingCount: number;
  locality: string | null;
  city: string;
  prepTimeMins: number | null;
  isOpenNow: boolean;
}

export async function getPublicKitchens(limit = 6): Promise<PublicKitchenCard[]> {
  const page = await publicGet<{ items?: PublicKitchenCard[] }>(`/kitchens?limit=${limit}`);
  return Array.isArray(page?.items) ? page.items.filter((k) => k?.id && k?.name) : [];
}

// ── Bhoj Fit sample (GET /meals/fit) ──────────────────────────────────────

export interface FitMeal {
  id: string;
  name: string;
  image: string | null;
  nutrition: { calories: number | null; proteinG: number | null; carbsG: number | null; fatG: number | null };
  kitchen: { name: string; isVerified?: boolean } | null;
}

export async function getTopFitMeal(): Promise<FitMeal | null> {
  const data = await publicGet<{ proteinChampions?: FitMeal[] }>("/meals/fit?limit=1");
  const meal = data?.proteinChampions?.[0];
  if (!meal?.nutrition || meal.nutrition.proteinG == null) return null;
  return meal;
}

/** "New" for a kitchen/dish with no reviews, never a misleading 0.0. */
export function formatRating(rating: number | null | undefined, count: number | null | undefined): string {
  if (!count || !rating || rating <= 0) return "New";
  return rating.toFixed(1);
}
