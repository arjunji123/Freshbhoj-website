"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import type { PromoBanner } from "../../../lib/browseTypes";
import OptimizedImage from "../../Components/OptimizedImage";

const ROUTE_NAMES: Record<string, string> = {
  referral: "/referral",
  wallet: "/wallet",
  orders: "/orders",
  cart: "/cart",
  favourites: "/favourites",
  favorites: "/favourites",
  following: "/following",
  notifications: "/notifications",
  profile: "/profile",
  explore: "/explore",
  home: "/explore",
  feed: "/feed",
  foodfeed: "/feed",
  subscriptions: "/subscriptions",
  mysubscriptions: "/subscriptions",
  bhojfit: "/my-fit",
  myfit: "/my-fit",
};

const safeSegment = (s: string) => encodeURIComponent(s.trim());

/** Resolve a banner CTA to either an internal path or an external http(s) URL. Unknown/unsafe targets resolve to null (no CTA). */
export function resolveBannerCta(b: PromoBanner): { href: string; external: boolean } | null {
  const t = (b.ctaTarget ?? "").trim();
  switch (b.ctaType) {
    case "MEAL": return t ? { href: `/meal/${safeSegment(t)}`, external: false } : null;
    case "KITCHEN": return t ? { href: `/k/${safeSegment(t)}`, external: false } : null;
    case "CATEGORY": return t ? { href: `/category/${safeSegment(t)}`, external: false } : null;
    case "BHOJ_FIT": return { href: "/my-fit", external: false };
    case "SUBSCRIPTIONS": return { href: "/subscriptions", external: false };
    case "URL": {
      try {
        const u = new URL(t);
        return u.protocol === "http:" || u.protocol === "https:" ? { href: u.toString(), external: true } : null;
      } catch {
        return null;
      }
    }
    case "ROUTE": {
      const key = t.replace(/^\//, "").replace(/[\s_-]/g, "").toLowerCase();
      const href = ROUTE_NAMES[key];
      return href ? { href, external: false } : null;
    }
    default:
      return null;
  }
}

const HEX = /^#[0-9a-f]{3,8}$/i;

function Slide({ b }: { b: PromoBanner }) {
  const from = b.gradientFrom && HEX.test(b.gradientFrom) ? b.gradientFrom : "#12865F";
  const to = b.gradientTo && HEX.test(b.gradientTo) ? b.gradientTo : "#0C4A38";
  const cta = resolveBannerCta(b);
  const label = b.ctaLabel || "Learn more";
  const ctaCls = "inline-flex items-center gap-1.5 h-10 px-5 rounded-full bg-white text-[#0C4A38] text-sm font-extrabold hover:bg-[#EEFBF4] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
  return (
    <div
      className="relative snap-center shrink-0 w-full rounded-[1.75rem] overflow-hidden text-white min-h-[150px] sm:min-h-[180px] flex items-center"
      style={{ background: `linear-gradient(120deg, ${from}, ${to})` }}
    >
      {b.imageUrl ? (
        <OptimizedImage src={b.imageUrl} alt="" sizes="(min-width:640px) 40vw, 50vw" className="absolute inset-y-0 right-0 h-full w-1/2 sm:w-2/5 object-cover [mask-image:linear-gradient(to_left,black_60%,transparent)]" />
      ) : null}
      <div className="relative p-6 sm:p-8 max-w-[75%] sm:max-w-[60%]">
        <h3 className="text-xl sm:text-2xl font-extrabold leading-tight">{b.title}</h3>
        {b.subtitle ? <p className="text-sm sm:text-base text-white/85 mt-1.5 line-clamp-2">{b.subtitle}</p> : null}
        {cta ? (
          <div className="mt-4">
            {cta.external ? (
              <a href={cta.href} target="_blank" rel="noopener noreferrer" className={ctaCls}>{label} <ArrowRight size={15} /></a>
            ) : (
              <Link href={cta.href} className={ctaCls}>{label} <ArrowRight size={15} /></Link>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default function PromoBanners({ banners, label }: { banners: PromoBanner[] | null | undefined; label: string }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const items = (banners ?? []).filter((b) => b && b.title).sort((a, b) => a.sortOrder - b.sortOrder);
  if (items.length === 0) return null;

  const onScroll = () => {
    const el = track.current;
    if (!el || !el.clientWidth) return;
    setActive(Math.round(el.scrollLeft / el.clientWidth));
  };
  const goTo = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: "smooth" });

  return (
    <section aria-label={label} aria-roledescription="carousel">
      <div ref={track} onScroll={onScroll} className="flex gap-4 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((b) => <Slide key={b.id} b={b} />)}
      </div>
      {items.length > 1 ? (
        <div className="flex justify-center gap-2 mt-3" role="group" aria-label="Choose banner">
          {items.map((b, i) => (
            <button key={b.id} type="button" aria-label={`Show banner ${i + 1} of ${items.length}`} aria-current={i === active} onClick={() => goTo(i)} className={`h-2 rounded-full transition-all ${i === active ? "w-6 bg-[#12865F]" : "w-2 bg-slate-300"}`} />
          ))}
        </div>
      ) : null}
    </section>
  );
}
