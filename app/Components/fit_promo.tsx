"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Droplets, Gauge, SlidersHorizontal, Target } from "lucide-react";
import BhojFitIcon from "./BhojFitIcon";
import { BhojuText } from "./bhoju_brand";

const PERKS = [
  { icon: Target, text: "Goal-based daily targets" },
  { icon: SlidersHorizontal, text: "High protein and low kcal filters" },
  { icon: Gauge, text: "Live cart nutrition meter" },
  { icon: Droplets, text: "Hydration tracker" },
] as const;

// Illustrative numbers for the preview card (labelled "Example day" on screen).
const GOALS = [
  { label: "Lose weight", kcal: 1600, eaten: 1040, protein: 62, carbs: 48, fat: 55 },
  { label: "Stay fit", kcal: 2000, eaten: 1420, protein: 70, carbs: 68, fat: 60 },
  { label: "Build muscle", kcal: 2500, eaten: 1980, protein: 84, carbs: 76, fat: 64 },
] as const;

const R = 74;
const CIRC = 2 * Math.PI * R;

/** Home-page section for /bhojfit. */
export default function FitPromo() {
  const [goal, setGoal] = useState(1);
  const g = GOALS[goal];

  return (
    <section className="relative w-full overflow-hidden font-sans py-20 lg:py-28 bg-[#07261B] text-white">
      <div className="pointer-events-none absolute inset-0 jaali-dark [mask-image:radial-gradient(ellipse_at_left,black,transparent_70%)]" />
      <div className="pointer-events-none absolute -top-32 right-[10%] w-[460px] h-[460px] rounded-full bg-[#C6F432]/10 blur-[110px]" />

      <div className="relative max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-14 lg:gap-20 items-center">
        <div>
          <div className="flex items-center gap-3 mb-6">
            <BhojFitIcon size={52} />
            <span className="text-2xl font-extrabold"><BhojuText fitClassName="text-[#C6F432]">Bhoj Fit</BhojuText></span>
          </div>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.05] mb-4">
            Eat for your{" "}
            <span className="italic text-[#C6F432]" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>goal.</span>
          </h2>
          <p className="text-white/70 text-base lg:text-lg leading-relaxed max-w-lg mb-8">
            A daily calorie and protein target, with macros on every meal.
          </p>
          <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-4 mb-9">
            {PERKS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm font-bold">
                <span className="w-9 h-9 shrink-0 rounded-xl bg-white/10 text-[#C6F432] flex items-center justify-center"><Icon size={17} /></span>
                {text}
              </li>
            ))}
          </ul>
          <Link href="/bhojfit" className="group inline-flex items-center gap-2 text-lg font-extrabold text-[#C6F432] border-b-2 border-[#C6F432]/40 pb-1 hover:border-[#C6F432] transition-colors">
            <BhojuText fitClassName="text-[#C6F432]">Explore Bhoj Fit</BhojuText>
            <ArrowUpRight size={20} className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
          </Link>
        </div>

        <div className="w-full max-w-md mx-auto rounded-[2.5rem] bg-white text-[#0D1B1E] p-6 md:p-8 shadow-[0_50px_100px_-40px_rgba(0,0,0,0.7)]">
          <div className="grid grid-cols-3 gap-1 rounded-full bg-[#F3F8F8] p-1 mb-7" role="group" aria-label="Preview a goal">
            {GOALS.map((x, i) => (
              <button
                key={x.label}
                type="button"
                aria-pressed={i === goal}
                onClick={() => setGoal(i)}
                className={`rounded-full py-2.5 text-xs sm:text-sm font-bold transition-colors cursor-pointer ${i === goal ? "bg-[#0C4A38] text-white" : "text-slate-500 hover:text-[#0D1B1E]"}`}
              >
                {x.label}
              </button>
            ))}
          </div>

          <div className="relative w-48 h-48 mx-auto mb-7">
            <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90" aria-hidden>
              <circle cx="90" cy="90" r={R} fill="none" stroke="#EEFBF4" strokeWidth="16" />
              <circle
                cx="90" cy="90" r={R} fill="none" stroke="#12865F" strokeWidth="16" strokeLinecap="round"
                strokeDasharray={CIRC}
                strokeDashoffset={CIRC * (1 - g.eaten / g.kcal)}
                className="transition-[stroke-dashoffset] duration-700 ease-out"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-4xl font-extrabold tabular-nums">{g.kcal - g.eaten}</span>
              <span className="text-xs font-semibold text-slate-500">kcal left of {g.kcal}</span>
            </div>
          </div>

          <div className="flex flex-col gap-4">
            {([["Protein", g.protein, "bg-[#12865F]"], ["Carbs", g.carbs, "bg-[#FFC21A]"], ["Fat", g.fat, "bg-[#34C98A]"]] as const).map(([name, pct, color]) => (
              <div key={name}>
                <div className="flex justify-between text-xs font-bold mb-1.5">
                  <span>{name}</span>
                  <span className="text-slate-500 tabular-nums">{pct}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-[#F3F8F8] overflow-hidden">
                  <div className={`h-full rounded-full ${color} transition-[width] duration-700 ease-out`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="text-center text-[11px] font-semibold text-slate-400 mt-6">Example day. Your targets are set from your own goal.</p>
        </div>
      </div>
    </section>
  );
}
