import { ArrowRight } from "lucide-react";

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;
export const BRAND_GRADIENT: [string, string] = ["#1F8A4C", "#0F5C32"];

export interface PreviewBanner {
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  gradientFrom?: string | null;
  gradientTo?: string | null;
  ctaLabel?: string | null;
}

/** Pixel-faithful copy of the app's Home banner card (HomeBanners.tsx): gradient or image + dark scrim, orb, white title, white CTA pill. */
export default function BannerPreview({ banner, className = "" }: { banner: PreviewBanner; className?: string }) {
  const from = banner.gradientFrom && HEX.test(banner.gradientFrom) ? banner.gradientFrom : null;
  const to = banner.gradientTo && HEX.test(banner.gradientTo) ? banner.gradientTo : null;
  const [a, b] = from && to ? [from, to] : from || to ? [from ?? to!, from ?? to!] : BRAND_GRADIENT;
  const hasImage = !!banner.imageUrl && /^https?:\/\//i.test(banner.imageUrl);
  return (
    <div
      className={`relative flex min-h-[124px] w-full items-center overflow-hidden rounded-[22px] p-5 shadow-[0_8px_22px_rgba(18,134,95,.28)] ${className}`}
      style={hasImage ? { backgroundImage: `url(${banner.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center", backgroundColor: "#0F1F1A" } : { backgroundImage: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {hasImage ? (
        <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(90deg, rgba(0,0,0,.62), rgba(0,0,0,.05))" }} />
      ) : (
        <div className="pointer-events-none absolute -right-[50px] -top-[80px] h-[190px] w-[190px] rounded-full bg-white/30 opacity-30" />
      )}
      <div className="relative flex max-w-[85%] flex-col items-start gap-1.5">
        <div className="line-clamp-2 text-[18px] font-extrabold leading-snug tracking-tight text-white">{banner.title || "Banner title"}</div>
        {banner.subtitle ? <div className="line-clamp-2 text-[13px] leading-snug text-white/90">{banner.subtitle}</div> : null}
        {banner.ctaLabel ? (
          <span className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-2 text-[13px] font-extrabold text-[#0B3D2A]">
            {banner.ctaLabel}
            <ArrowRight className="h-3.5 w-3.5" strokeWidth={2.8} />
          </span>
        ) : null}
      </div>
    </div>
  );
}

/** Small thumbnail used in the manager list. */
export function BannerThumb({ banner }: { banner: PreviewBanner }) {
  const from = banner.gradientFrom && HEX.test(banner.gradientFrom) ? banner.gradientFrom : null;
  const to = banner.gradientTo && HEX.test(banner.gradientTo) ? banner.gradientTo : null;
  const [a, b] = from && to ? [from, to] : from || to ? [from ?? to!, from ?? to!] : BRAND_GRADIENT;
  const hasImage = !!banner.imageUrl && /^https?:\/\//i.test(banner.imageUrl);
  return (
    <div
      className="relative flex h-[64px] w-[112px] shrink-0 items-center overflow-hidden rounded-xl p-2.5"
      style={hasImage ? { backgroundImage: `url(${banner.imageUrl})`, backgroundSize: "cover", backgroundPosition: "center", backgroundColor: "#0F1F1A" } : { backgroundImage: `linear-gradient(135deg, ${a}, ${b})` }}
    >
      {hasImage && <div className="absolute inset-0" style={{ backgroundImage: "linear-gradient(90deg, rgba(0,0,0,.62), rgba(0,0,0,.05))" }} />}
      <span className="relative line-clamp-3 text-[10.5px] font-extrabold leading-tight text-white">{banner.title}</span>
    </div>
  );
}
