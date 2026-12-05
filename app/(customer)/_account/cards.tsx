"use client";

import Link from "next/link";
import { BadgeCheck, Flame, Star, UtensilsCrossed } from "lucide-react";
import type { KitchenCard, MealCard } from "../../../lib/accountTypes";
import { kitchenHref, mealHref } from "../../../lib/accountLinks";
import { formatINR } from "./ui";

const FOOD_DOT: Record<string, string> = { VEG: "#16A34A", VEGAN: "#16A34A", EGG: "#F59E0B", NON_VEG: "#DC2626" };

export function MealTile({ meal, action }: { meal: MealCard; action?: React.ReactNode }) {
  const { calories, proteinG } = meal.nutrition;
  return (
    <div className="group relative rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] overflow-hidden hover:shadow-[0_24px_50px_-24px_rgba(12,74,56,0.35)] motion-safe:hover:-translate-y-0.5 transition-all">
      <Link href={mealHref(meal.id)} className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]">
        <div className="aspect-[5/4] bg-slate-100 relative overflow-hidden">
          {meal.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={meal.image} alt={meal.name} loading="lazy" className="w-full h-full object-cover motion-safe:group-hover:scale-105 transition-transform duration-500" />
          ) : (
            <span className="w-full h-full flex items-center justify-center text-slate-300"><UtensilsCrossed size={36} /></span>
          )}
          <span className="absolute top-3 left-3 w-5 h-5 rounded bg-white flex items-center justify-center" aria-label={meal.foodType.replace("_", " ").toLowerCase()}>
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: FOOD_DOT[meal.foodType] ?? "#16A34A" }} />
          </span>
          {!meal.isAvailable ? <span className="absolute inset-0 bg-white/70 flex items-center justify-center font-extrabold text-slate-600">Unavailable</span> : null}
        </div>
        <div className="p-3 sm:p-4">
          <p className="font-bold text-[#0D1B1E] truncate">{meal.name}</p>
          <p className="text-sm text-slate-500 truncate">{meal.kitchen.name}</p>
          <div className="flex items-center justify-between mt-3">
            <span className="font-extrabold text-[#0C4A38]">{formatINR(meal.price)}{meal.mrp && meal.mrp > meal.price ? <s className="ml-1.5 text-xs font-semibold text-slate-400">{formatINR(meal.mrp)}</s> : null}</span>
            {meal.ratingCount > 0 ? <span className="inline-flex items-center gap-1 text-sm font-bold text-slate-700"><Star size={14} className="fill-[#FFC21A] text-[#FFC21A]" />{meal.rating.toFixed(1)}</span> : null}
          </div>
          {calories != null || proteinG != null ? (
            <p className="text-xs font-semibold text-slate-500 mt-2 inline-flex items-center gap-1"><Flame size={13} className="text-orange-500" />{calories ?? "-"} kcal{proteinG != null ? ` · ${Math.round(proteinG)}g protein` : ""}</p>
          ) : null}
        </div>
      </Link>
      {action}
    </div>
  );
}

export function KitchenTile({ kitchen, action }: { kitchen: KitchenCard; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] overflow-hidden hover:shadow-[0_24px_50px_-24px_rgba(12,74,56,0.35)] transition-shadow">
      <Link href={kitchenHref(kitchen.slug)} className="block focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]">
        <div className="h-24 sm:h-28 bg-[linear-gradient(150deg,#34C98A,#12865F)] relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {kitchen.coverImage ? <img src={kitchen.coverImage} alt="" loading="lazy" className="w-full h-full object-cover" /> : null}
        </div>
        <div className="px-3 sm:px-4 pb-4 -mt-8 relative">
          <span className="w-16 h-16 rounded-2xl bg-white border-4 border-white shadow flex items-center justify-center overflow-hidden text-[#12865F] font-extrabold text-xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {kitchen.logoUrl ? <img src={kitchen.logoUrl} alt="" className="w-full h-full object-cover" /> : kitchen.name[0]}
          </span>
          <p className="font-extrabold text-[#0D1B1E] mt-2 flex items-center gap-1.5 truncate">{kitchen.name}{kitchen.isVerified ? <BadgeCheck size={17} className="text-[#1E7BD8] shrink-0" aria-label="Verified" /> : null}</p>
          <p className="text-sm text-slate-500 truncate">{kitchen.username ? `@${kitchen.username} · ` : ""}{kitchen.locality ?? kitchen.city}</p>
          <div className="flex items-center gap-3 mt-2 text-sm font-semibold text-slate-600">
            {kitchen.ratingCount > 0 ? <span className="inline-flex items-center gap-1"><Star size={14} className="fill-[#FFC21A] text-[#FFC21A]" />{kitchen.rating.toFixed(1)}</span> : null}
            <span className={kitchen.isOpenNow ? "text-[#12865F]" : "text-slate-400"}>{kitchen.isOpenNow ? "Open now" : "Closed"}</span>
          </div>
        </div>
      </Link>
      {action ? <div className="px-4 pb-4">{action}</div> : null}
    </div>
  );
}
