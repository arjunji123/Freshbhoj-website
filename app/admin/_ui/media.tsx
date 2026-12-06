"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { Star } from "lucide-react";
import { cn } from "./cn";

/** Square/rounded thumbnail with graceful fallback (initials or an icon). */
export function Thumb({ src, alt = "", size = 36, rounded = "lg", fallback, className }: { src?: string | null; alt?: string; size?: number; rounded?: "lg" | "full"; fallback?: ReactNode; className?: string }) {
  const r = rounded === "full" ? "rounded-full" : "rounded-lg";
  return (
    <span className={cn("relative inline-grid shrink-0 place-items-center overflow-hidden bg-[#E6F6EF] text-[12px] font-bold text-[#0C6446]", r, className)} style={{ width: size, height: size }}>
      <span className="absolute inset-0 grid place-items-center">{fallback}</span>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={alt} loading="lazy" className="relative h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = "none")} />
      ) : null}
    </span>
  );
}

export const initials = (name?: string | null) =>
  (name ?? "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

/** Rating as star + number (compact) or 5-star row. */
export function Rating({ value, count, stars, className }: { value: number | null | undefined; count?: number | null; stars?: boolean; className?: string }) {
  if (stars) {
    const v = value ?? 0;
    return (
      <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${v} out of 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cn("h-3.5 w-3.5", i <= Math.round(v) ? "fill-[#F2A900] text-[#F2A900]" : "text-[#D3DDD9]")} />
        ))}
      </span>
    );
  }
  if (!value && !count) return <span className="text-[#8A9791]">—</span>;
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap tabular-nums", className)}>
      <Star className="h-3.5 w-3.5 fill-[#F2A900] text-[#F2A900]" />
      <span className="font-semibold">{(value ?? 0).toFixed(1)}</span>
      {count !== undefined && count !== null && <span className="text-[#8A9791]">({count})</span>}
    </span>
  );
}

/** Indian veg / non-veg mark. */
export function FoodMark({ type, className }: { type?: string | null; className?: string }) {
  const t = (type ?? "").toUpperCase();
  const color = t === "NON_VEG" ? "#C43030" : t === "EGG" ? "#E8A100" : "#12865F";
  return (
    <span title={t.replace("_", "-").toLowerCase()} className={cn("inline-grid h-4 w-4 shrink-0 place-items-center rounded-[3px] border-[1.5px]", className)} style={{ borderColor: color }}>
      <span className="h-2 w-2 rounded-full" style={{ background: color }} />
    </span>
  );
}

/** Video / image preview for the moderation drawers; falls back to a note if the file cannot load. */
export function MediaPreview({ src, poster, type }: { src: string; poster?: string | null; type: "video" | "image" }) {
  const [bad, setBad] = useState(false);
  return (
    <div className="overflow-hidden rounded-xl border border-[#E6ECE9] bg-[#0B1A15]">
      {bad ? (
        <div className="grid h-48 w-full place-items-center px-6 text-center text-[13px] text-white/70">
          The media file could not be loaded.
          <a href={src} target="_blank" rel="noreferrer" className="mt-2 block font-semibold text-white underline">
            Open the original link
          </a>
        </div>
      ) : type === "video" ? (
        <video src={src} poster={poster ?? undefined} controls preload="metadata" playsInline className="mx-auto max-h-[460px] w-full" onError={() => setBad(true)} />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={poster || src} alt="" className="mx-auto max-h-[460px] w-full object-contain" onError={() => setBad(true)} />
      )}
    </div>
  );
}
