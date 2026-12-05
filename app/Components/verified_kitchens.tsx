"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Torana } from "./desi";
import { BadgeCheck, MapPinned, ClipboardCheck, Star, Clock3, Search } from "lucide-react";
import { formatRating, getPublicKitchens, type PublicKitchenCard } from "../../lib/publicApi";

const STEPS = [
  {
    icon: MapPinned,
    title: "We visit in person",
    description: "The FreshBhoj team physically visits every kitchen. No paper-only approvals.",
  },
  {
    icon: ClipboardCheck,
    title: "Hygiene & quality audit",
    description: "Cleanliness, storage, ingredients and licences are all checked against our checklist.",
  },
  {
    icon: BadgeCheck,
    title: "Badge and a dedicated section",
    description: "Kitchens that pass earn a Verified badge and their own Verified section in the app.",
  },
] as const;

export default function VerifiedKitchens() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [kitchens, setKitchens] = useState<PublicKitchenCard[]>([]);
  const [onlyVerified, setOnlyVerified] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => entry.isIntersecting && setVisible(true), { threshold: 0.15 });
    if (ref.current) observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    getPublicKitchens(6).then((list) => {
      if (cancelled) return;
      setKitchens(list);
      // Start on the Verified tab only when there is something to show there.
      setOnlyVerified(list.some((k) => k.isVerified));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // highlight the steps one after another once visible
  useEffect(() => {
    if (!visible) return;
    const t = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2600);
    return () => clearInterval(t);
  }, [visible]);

  const hasVerified = kitchens.some((k) => k.isVerified);
  const list = kitchens.filter((k) => !onlyVerified || k.isVerified);

  return (
    <section ref={ref} id="verified" className="relative w-full font-sans pt-24 pb-16 lg:pt-32 lg:pb-28 bg-gradient-to-b from-white via-[#EEFBF4] to-white overflow-hidden">
      <Torana />
      {/* dotted grid + glows */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:radial-gradient(#12865F_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_70%)]" />
      <div className="pointer-events-none absolute top-10 -left-24 w-[420px] h-[420px] rounded-full bg-[#34C98A]/20 blur-[110px]" />
      <div className="pointer-events-none absolute bottom-0 right-0 w-[380px] h-[380px] rounded-full bg-[#1E7BD8]/15 blur-[110px]" />

      <div
        className={`relative w-full max-w-7xl mx-auto px-6 grid grid-cols-1 ${kitchens.length > 0 ? "lg:grid-cols-2" : "max-w-3xl"} gap-14 lg:gap-20 items-center transition-all duration-1000 ease-out ${
          visible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
        }`}
      >
        {/* Left: story + timeline */}
        <div>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[#0D1B1E] mb-6 leading-[1.05] tracking-tight">
            Trust you can{" "}
            <span className="inline-block pr-[0.14em] -mr-[0.14em] bg-gradient-to-r from-[#34C98A] via-[#12865F] to-[#0C4A38] bg-clip-text text-transparent"><span className="italic" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>actually see.</span></span>
          </h2>
          <p className="text-slate-500 text-base md:text-xl leading-relaxed mb-8 max-w-xl">
            Kitchens we visit and verify ourselves earn a Verified badge, so you always know where your food comes from.
          </p>

          <ol className="relative flex flex-col gap-3">
            <span className="absolute left-[27px] top-8 bottom-8 w-px bg-gradient-to-b from-[#34C98A] via-[#12865F]/40 to-transparent" />
            {STEPS.map(({ icon: Icon, title, description }, i) => {
              const on = i === step;
              return (
                <li
                  key={title}
                  onMouseEnter={() => setStep(i)}
                  className={`relative flex items-start gap-4 rounded-3xl p-4 pr-5 border transition-all duration-500 cursor-default ${
                    on ? "bg-white border-[#12865F]/20 shadow-[0_20px_40px_-20px_rgba(18, 134, 95,0.45)] translate-x-1" : "bg-transparent border-transparent"
                  }`}
                >
                  <span
                    className={`relative z-10 w-12 h-12 shrink-0 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                      on ? "bg-gradient-to-br from-[#34C98A] to-[#0C4A38] text-white scale-105" : "bg-white text-[#12865F] border border-slate-200"
                    }`}
                  >
                    <Icon size={20} strokeWidth={2.2} />
                  </span>
                  <div className="pt-0.5">
                    <h3 className="font-extrabold text-[#0D1B1E] text-lg mb-1">{title}</h3>
                    <p className="text-slate-500 text-sm md:text-base leading-relaxed">{description}</p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Right: live kitchens from the public API; hidden when there are none */}
        {kitchens.length > 0 ? (
        <div className="relative flex justify-center py-10">
          {/* glow behind card */}
          <div className="absolute inset-x-10 top-16 bottom-0 rounded-[3rem] bg-gradient-to-br from-[#34C98A]/40 via-[#1E7BD8]/20 to-[#FFC21A]/30 blur-3xl" />

          {/* phone-like card */}
          <div className="relative w-full max-w-[420px] rounded-[2.5rem] bg-[#0D1B1E] p-3 shadow-[0_40px_80px_-30px_rgba(11,79,108,0.6)] ring-1 ring-white/10 mt-10">
            <div className="rounded-[2rem] bg-[#F3F8F8] p-5 min-h-[470px]">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Near you</p>
                  <p className="font-extrabold text-[#0D1B1E] text-lg">Kitchens</p>
                </div>
                <span className="w-9 h-9 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-500"><Search size={16} /></span>
              </div>

              {/* segmented */}
              {hasVerified ? (
              <div className="relative grid grid-cols-2 p-1 rounded-full bg-white border border-slate-200 mb-4">
                <span
                  className="absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-full bg-[#0D1B1E] transition-transform duration-300"
                  style={{ transform: onlyVerified ? "translateX(100%)" : "translateX(0)" }}
                />
                {[
                  { label: "All", v: false },
                  { label: "Verified", v: true },
                ].map((o) => (
                  <button
                    key={o.label}
                    onClick={() => setOnlyVerified(o.v)}
                    className={`relative z-10 py-2 text-sm font-bold rounded-full transition-colors flex items-center justify-center gap-1.5 ${onlyVerified === o.v ? "text-white" : "text-slate-500"}`}
                  >
                    {o.v ? <BadgeCheck size={14} className={onlyVerified === o.v ? "text-[#5EE6D0]" : ""} /> : null}
                    {o.label}
                  </button>
                ))}
              </div>
              ) : null}

              <div className="flex flex-col gap-3">
                {list.map((k) => (
                  <Link
                    key={k.id}
                    href={`/kitchen/${k.slug}`}
                    className={`flex items-center gap-3 rounded-2xl bg-white p-3 border transition-all animate-[fadeUp_0.4s_ease-out] ${
                      k.isVerified ? "border-[#1E7BD8]/25 shadow-[0_12px_24px_-16px_rgba(30,123,216,0.6)]" : "border-slate-100"
                    }`}
                  >
                    <div className="relative w-16 h-16 shrink-0 rounded-2xl bg-gradient-to-br from-[#D5F5E4] to-[#5EE6D0] flex items-center justify-center overflow-hidden">
                      {k.logoUrl || k.coverImage ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={(k.logoUrl || k.coverImage) as string} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <span className="text-xl font-extrabold text-[#0C4A38]">{k.name.charAt(0).toUpperCase()}</span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <h4 className="font-extrabold text-[#0D1B1E] text-sm truncate">{k.name}</h4>
                        {k.isVerified ? <BadgeCheck size={16} className="text-[#1E7BD8] shrink-0" aria-label="Verified" /> : null}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">{[k.locality, k.city].filter(Boolean).join(", ") || k.tagline || ""}</p>
                      <div className="flex items-center gap-3 mt-1.5 text-xs font-semibold text-[#0D1B1E]">
                        <span className="inline-flex items-center gap-1"><Star size={12} className="fill-[#FFC21A] text-[#FFC21A]" />{formatRating(k.rating, k.ratingCount)}</span>
                        {k.prepTimeMins ? <span className="inline-flex items-center gap-1 text-slate-500"><Clock3 size={12} />{k.prepTimeMins} min prep</span> : null}
                        <span className={k.isOpenNow ? "text-emerald-600" : "text-slate-400"}>{k.isOpenNow ? "Open" : "Closed"}</span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>

        </div>
        ) : null}
      </div>
    </section>
  );
}
