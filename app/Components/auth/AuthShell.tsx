import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, Clapperboard, ShieldCheck, Truck } from "lucide-react";
import BrandLogo from "../BrandLogo";

const POINTS = [
  { icon: Clapperboard, text: "Watch food being made in Reels" },
  { icon: BadgeCheck, text: "Kitchens inspected in person" },
  { icon: Truck, text: "Order in a couple of taps" },
];

const FLOATERS = [
  { src: "/food/momo.webp", className: "left-[2%] top-[14%] w-28 xl:w-32 animate-float", rotate: "-8deg" },
  { src: "/food/mango.webp", className: "right-[4%] top-[34%] w-24 xl:w-28 animate-float [animation-delay:1.2s]", rotate: "10deg" },
  { src: "/food/naan.webp", className: "left-[8%] bottom-[10%] w-28 xl:w-32 animate-float [animation-delay:2.2s]", rotate: "6deg" },
];

/**
 * Two-pane auth layout: brand panel (desktop) + form card. On mobile the brand panel
 * collapses into a compact green header above the card.
 */
export default function AuthShell({
  heading,
  subheading,
  children,
  brandTitle,
  brandText,
}: {
  heading: React.ReactNode;
  subheading?: React.ReactNode;
  children: React.ReactNode;
  brandTitle: React.ReactNode;
  brandText: string;
}) {
  return (
    <div className="min-h-screen w-full grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[1.1fr_1fr] overflow-x-clip bg-[#F3F8F8] lg:bg-white font-sans">
      {/* Brand panel */}
      <aside className="relative overflow-hidden text-white bg-[linear-gradient(160deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] px-6 pt-7 pb-24 lg:pb-10 lg:px-12 lg:py-10 flex flex-col lg:sticky lg:top-0 lg:h-screen">
        <div className="pointer-events-none absolute -top-24 -left-20 w-96 h-96 rounded-full bg-[#5EE6D0]/30 blur-3xl animate-[drift_14s_ease-in-out_infinite]" />
        <div className="pointer-events-none absolute -bottom-32 -right-20 w-[28rem] h-[28rem] rounded-full bg-[#FFC21A]/15 blur-3xl animate-[drift_18s_ease-in-out_infinite_reverse]" />
        <div className="pointer-events-none absolute inset-0 opacity-[0.12] [background-image:radial-gradient(#fff_1px,transparent_1px)] [background-size:26px_26px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />

        <div className="relative flex items-center justify-between">
          <Link href="/" aria-label="FreshBhoj home">
            <BrandLogo variant="white" className="w-[140px] sm:w-[168px]" />
          </Link>
          <Link href="/" className="lg:hidden inline-flex items-center gap-1 text-sm font-semibold text-white/80 hover:text-white">
            <ArrowLeft size={15} /> Home
          </Link>
        </div>

        <div className="relative mt-8 lg:mt-14 fb-rise">
          <h2 className="text-[1.65rem] sm:text-3xl lg:text-4xl xl:text-5xl font-extrabold leading-[1.08] mb-3 max-w-xl">{brandTitle}</h2>
          <p className="text-white/80 text-sm lg:text-lg max-w-md leading-relaxed">{brandText}</p>
          <ul className="hidden lg:flex flex-col gap-3 mt-8">
            {POINTS.map(({ icon: Icon, text }, i) => (
              <li key={text} className="fb-rise flex items-center gap-3 text-white/90 font-semibold" style={{ animationDelay: `${180 + i * 90}ms` }}>
                <span className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center"><Icon size={18} /></span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        {/* Visuals (desktop only) */}
        <div className="relative hidden lg:block flex-1 min-h-0 mt-6" aria-hidden>
          <div className="absolute inset-x-0 bottom-[-12%] mx-auto h-[115%] aspect-[9/18.5] max-w-full drop-shadow-[0_40px_40px_rgba(0,0,0,0.3)]">
            <Image src="/phone_image1.png" alt="" fill sizes="360px" className="object-contain" priority />
          </div>
          {FLOATERS.map((f) => (
            <div key={f.src} className={`absolute ${f.className}`}>
              <Image src={f.src} alt="" width={140} height={140} className="drop-shadow-[0_18px_24px_rgba(0,0,0,0.3)]" style={{ transform: `rotate(${f.rotate})` }} />
            </div>
          ))}
        </div>
      </aside>

      {/* Form pane */}
      <main className="relative flex items-start lg:items-center justify-center px-4 sm:px-6 -mt-16 lg:mt-0 pb-12 lg:py-12">
        <Link href="/" className="hidden lg:inline-flex absolute top-8 left-8 items-center gap-2 text-sm font-semibold text-slate-400 hover:text-[#12865F] transition-colors">
          <ArrowLeft size={16} /> Back to home
        </Link>
        <div className="fb-rise w-full max-w-md rounded-[2rem] bg-white p-6 sm:p-8 shadow-[0_30px_80px_-30px_rgba(12,74,56,0.35)] lg:shadow-none lg:p-0 lg:rounded-none">
          <h1 className="text-[1.75rem] sm:text-3xl md:text-4xl font-extrabold text-[#0D1B1E] mb-2">{heading}</h1>
          {subheading ? <p className="text-slate-500 mb-7">{subheading}</p> : <div className="mb-7" />}
          {children}
          <div className="mt-7 flex items-start gap-3 rounded-2xl bg-[#EEFBF4] border border-[#12865F]/10 p-4">
            <ShieldCheck size={20} className="text-[#12865F] shrink-0 mt-0.5" aria-hidden />
            <p className="text-xs text-slate-500 leading-relaxed">No password to remember. We only text you a one-time code to confirm it is you.</p>
          </div>
        </div>
      </main>
    </div>
  );
}
