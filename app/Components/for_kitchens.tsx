import Link from "next/link";
import { ArrowUpRight, Clapperboard, FileCheck2, ListOrdered, Megaphone, Percent, type LucideIcon } from "lucide-react";

const ROWS: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Clapperboard, title: "Reels and stories to get discovered", text: "Show your food to nearby customers at no cost." },
  { icon: FileCheck2, title: "FSSAI help", text: "No licence yet? We will help you get it filed." },
  { icon: ListOrdered, title: "Orders and payouts dashboard", text: "Accept orders, track earnings and withdraw to your bank." },
  { icon: Megaphone, title: "Grow with ads and subscriptions", text: "Boost your kitchen and turn first-time buyers into regulars." },
];

export default function ForKitchens() {
  return (
    <section id="kitchens" className="relative w-full font-sans py-20 lg:py-28 bg-[#F3F8F8]">
      <div className="max-w-7xl mx-auto px-6">
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[#0D1B1E] leading-[1.05] mb-10 max-w-2xl">
          Cook well?{" "}
          <span className="italic text-[#12865F]" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>We&apos;ll get you seen.</span>
        </h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative overflow-hidden sm:col-span-2 lg:row-span-2 rounded-[2.5rem] bg-[linear-gradient(150deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] text-white p-8 lg:p-10 flex flex-col">
            <div className="pointer-events-none absolute -top-20 -right-20 w-72 h-72 rounded-full bg-[#FFC21A]/25 blur-3xl" />
            <span className="relative w-14 h-14 rounded-2xl bg-white/15 flex items-center justify-center mb-8"><Percent size={26} /></span>
            <h3 className="relative text-3xl lg:text-4xl font-extrabold mb-3">Free to list your kitchen</h3>
            <p className="relative text-white/80 text-base lg:text-lg max-w-md mb-8">For tiffin services, cloud kitchens, restaurants and cafés. No joining fee.</p>
            <Link href="/signup" className="group relative mt-auto self-start inline-flex items-center gap-2 font-extrabold text-[#FFC21A] border-b-2 border-[#FFC21A]/40 pb-1 hover:border-[#FFC21A]">
              Register your kitchen
              <ArrowUpRight size={18} className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
            </Link>
          </div>
          {ROWS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-[2rem] bg-white border border-slate-100 p-6 transition-all hover:-translate-y-1 hover:shadow-[0_24px_50px_-28px_rgba(18,134,95,0.5)]">
              <span className="w-12 h-12 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center mb-5"><Icon size={22} /></span>
              <h3 className="font-extrabold text-[#0D1B1E] text-lg leading-snug mb-2">{title}</h3>
              <p className="text-sm text-slate-500 leading-relaxed">{text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
