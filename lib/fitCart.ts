// Cart nutrition meter helpers. Mirrors app `src/features/fit/fit.utils.ts` (cartNutrition / cartVerdict / calcTargets).
import type { Cart } from "./commerceTypes";

export interface FitTargets { kcal: number; proteinG: number; carbsG: number; fatG: number }
export interface CartNutrition { kcal: number; proteinG: number; /** Items without nutrition data, so totals are a floor. */ unknownItems: number }

const FACTORS = { LIGHT: 1.375, MODERATE: 1.55, ACTIVE: 1.725 } as const;
const round5 = (n: number) => Math.round(n / 5) * 5;

/** Reads the profile saved by /my-fit (localStorage `fb_fit_profile`) and returns daily targets, or null. */
export function readStoredTargets(): FitTargets | null {
  try {
    const raw = window.localStorage.getItem("fb_fit_profile");
    if (!raw) return null;
    const p = JSON.parse(raw) as { sex: "MALE" | "FEMALE"; age: number; heightCm: number; weightKg: number; activity: keyof typeof FACTORS; goal: string };
    const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === "MALE" ? 5 : -161);
    const adjust = p.goal === "MUSCLE_GAIN" ? 300 : p.goal === "FAT_LOSS" ? -450 : 0;
    const kcal = Math.max(1200, round5(base * (FACTORS[p.activity] ?? 1.55) + adjust));
    const proteinG = Math.round(p.weightKg * (p.goal === "MUSCLE_GAIN" ? 2 : p.goal === "FAT_LOSS" ? 1.9 : 1.5));
    const fatG = Math.round((kcal * 0.27) / 9);
    const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4));
    return Number.isFinite(kcal) ? { kcal, proteinG, carbsG, fatG } : null;
  } catch {
    return null;
  }
}

export function cartNutrition(cart: Pick<Cart, "items"> | null | undefined): CartNutrition {
  let kcal = 0, proteinG = 0, unknownItems = 0;
  for (const line of cart?.items ?? []) {
    const { calories, proteinG: protein } = line.meal;
    if (calories == null && protein == null) unknownItems += 1;
    kcal += (calories ?? 0) * line.quantity;
    proteinG += (protein ?? 0) * line.quantity;
  }
  return { kcal: Math.round(kcal), proteinG: Math.round(proteinG), unknownItems };
}

export function cartVerdict(n: CartNutrition, targets: FitTargets | null): string {
  if (n.kcal === 0 && n.proteinG === 0) return "Nutrition info is not available for these items.";
  const density = n.kcal > 0 ? (n.proteinG / n.kcal) * 100 : 0;
  if (targets) {
    if (n.proteinG / targets.proteinG >= 0.4) return "Strong protein hit. This order covers a big share of your day.";
    if (density >= 6) return "Lean and protein-rich. Nice pick.";
    return "Add a high-protein side to cover more of your target.";
  }
  if (density >= 6) return "Lean and protein-rich. Nice pick.";
  if (density >= 4) return "A balanced plate.";
  return "Set a daily target to see how this fits your day.";
}
