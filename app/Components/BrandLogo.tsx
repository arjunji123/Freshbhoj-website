/* eslint-disable @next/next/no-img-element */
import React from "react";

/**
 * The FreshBhoj logo (Paytone wordmark + leaf). Pick the variant that reads on the
 * surface it sits on:
 *  - "color"     two-tone green  -> white / light surfaces
 *  - "white"     all white       -> brand-green gradients, hero, photos
 *  - "on-dark"   white + lime    -> near-black / very dark surfaces (footer)
 *  - "mono-dark" solid deep green -> print-style / single-colour spots
 *  - "green"     solid brand green -> light surfaces, quieter
 * Size it with a width class (the aspect ratio is fixed at ~4.24:1).
 */
export type BrandLogoVariant = "color" | "white" | "on-dark" | "mono-dark" | "green";

export default function BrandLogo({
  variant = "color",
  className = "w-[150px]",
}: {
  variant?: BrandLogoVariant;
  className?: string;
}) {
  return (
    <img
      src={`/logo/logo-${variant}.svg`}
      alt="FreshBhoj"
      width={424}
      height={100}
      draggable={false}
      className={`block h-auto select-none ${className}`}
    />
  );
}
