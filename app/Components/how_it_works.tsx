import { CalendarSync, Clapperboard, Leaf, ShoppingBag, type LucideIcon } from "lucide-react";
import { Torana } from "./desi";

const serif = { fontFamily: "var(--font-instrument), Georgia, serif" };

const STEPS: { icon: LucideIcon; title: string; text: string; tone: string }[] = [
  { icon: Clapperboard, title: "Watch it cook", text: "Short reels and stories show the dish before you order it.", tone: "from-[#34C98A] to-[#12865F] text-white" },
  { icon: Leaf, title: "Check what's inside", text: "Calories and protein are shown on every dish.", tone: "from-[#D5F5E4] to-[#A7F3D0] text-[#0C4A38]" },
  { icon: ShoppingBag, title: "Order with trust", text: "Look for the Verified badge: we have visited that kitchen.", tone: "from-[#FFD65A] to-[#FFC21A] text-[#0D1B1E]" },
  { icon: CalendarSync, title: "Make it a habit", text: "Turn a favourite into a daily tiffin you can pause any day.", tone: "from-[#12865F] to-[#0C4A38] text-white" },
];

export default function HowItWorks() {
  return (
    <section id="how" className="relative w-full font-sans pt-24 pb-20 lg:pt-32 lg:pb-28 bg-white overflow-hidden">
      <Torana />
      <div className="relative max-w-7xl mx-auto px-6">
        <div className="max-w-2xl mx-auto text-center mb-14">
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[#0D1B1E] leading-[1.05] mb-4">
            From reel to{" "}
            <span className="italic text-[#12865F]" style={serif}>your plate.</span>
          </h2>
          <p className="text-slate-500 text-base md:text-lg">See it first, then decide. Four simple steps.</p>
        </div>

        <ol className="relative grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          <span aria-hidden className="hidden lg:block absolute top-[60px] left-[10%] right-[10%] border-t-2 border-dashed border-[#12865F]/25" />
          {STEPS.map(({ icon: Icon, title, text, tone }, i) => (
            <li key={title} className="group relative rounded-[2rem] bg-[#F3F8F8] p-7 transition-all duration-300 hover:-translate-y-2 hover:bg-white hover:shadow-[0_30px_60px_-30px_rgba(18,134,95,0.5)]">
              <span className={`relative w-16 h-16 rounded-2xl bg-gradient-to-br ${tone} flex items-center justify-center shadow-lg mb-8 transition-transform group-hover:-rotate-6`}>
                <Icon size={28} />
              </span>
              <span aria-hidden className="absolute top-5 right-6 text-6xl italic text-[#12865F]/15" style={serif}>{i + 1}</span>
              <h3 className="text-xl font-extrabold text-[#0D1B1E] mb-2">{title}</h3>
              <p className="text-slate-500 text-sm leading-relaxed">{text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
