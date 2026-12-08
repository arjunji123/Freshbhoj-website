"use client";

import { useState } from "react";
import { CalendarSync, Check, Pause, Repeat } from "lucide-react";

const WEEK = [
  { day: "Mon", dish: "Dal, roti & sabzi" },
  { day: "Tue", dish: "Rajma chawal" },
  { day: "Wed", dish: "Paneer thali" },
  { day: "Thu", dish: "Kadhi chawal" },
  { day: "Fri", dish: "Chole & roti" },
  { day: "Sat", dish: "Veg pulao & raita" },
  { day: "Sun", dish: "Sunday special" },
] as const;

const POINTS = [
  { icon: CalendarSync, text: "Pick a plan once, food comes daily" },
  { icon: Repeat, text: "Swap a meal when you want something else" },
  { icon: Pause, text: "Skip a day or pause the whole plan" },
] as const;

/** Tiffin subscriptions, with a sample week the visitor can try skipping days in. */
export default function TiffinWeek() {
  const [skipped, setSkipped] = useState<string[]>(["Sun"]);
  const toggle = (day: string) => setSkipped((s) => (s.includes(day) ? s.filter((d) => d !== day) : [...s, day]));
  const meals = WEEK.length - skipped.length;

  return (
    <section className="relative w-full font-sans py-20 lg:py-28 bg-white overflow-hidden">
      <div className="max-w-7xl mx-auto px-6">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8 mb-10">
          <div className="max-w-xl">
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[#0D1B1E] leading-[1.05] mb-4">
              Home-style tiffin,{" "}
              <span className="italic text-[#12865F]" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>on your terms.</span>
            </h2>
            <p className="text-slate-500 text-base md:text-lg">Daily meals from a kitchen you choose. Try it: tap any day to skip it.</p>
          </div>
          <ul className="flex flex-col gap-3">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm font-bold text-[#0D1B1E]">
                <span className="w-9 h-9 shrink-0 rounded-xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Icon size={17} /></span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-[2.5rem] bg-[#F3F8F8] p-4 md:p-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {WEEK.map(({ day, dish }) => {
              const off = skipped.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={!off}
                  onClick={() => toggle(day)}
                  className={`flex flex-col items-start text-left rounded-3xl p-4 min-h-[150px] border-2 transition-all cursor-pointer hover:-translate-y-1 ${
                    off ? "border-dashed border-slate-300 bg-transparent" : "border-transparent bg-white shadow-[0_18px_34px_-22px_rgba(18,134,95,0.6)]"
                  }`}
                >
                  <span className={`text-xs font-extrabold uppercase tracking-widest ${off ? "text-slate-400" : "text-[#12865F]"}`}>{day}</span>
                  <span className={`mt-2 mb-3 font-extrabold leading-snug ${off ? "text-slate-400 line-through" : "text-[#0D1B1E]"}`}>{dish}</span>
                  <span className={`mt-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${off ? "bg-slate-200 text-slate-500" : "bg-[#EEFBF4] text-[#0C4A38]"}`}>
                    {off ? <Pause size={11} /> : <Check size={11} />}
                    {off ? "Skipped" : "Coming"}
                  </span>
                </button>
              );
            })}
            <div className="flex flex-col justify-center items-center text-center rounded-3xl p-4 min-h-[150px] bg-[#0C4A38] text-white sm:col-span-1 lg:hidden">
              <span className="text-4xl font-extrabold tabular-nums">{meals}</span>
              <span className="text-xs font-bold text-white/70">meals this week</span>
            </div>
          </div>
          <p className="hidden lg:block mt-5 text-center text-sm font-bold text-[#0D1B1E]" aria-live="polite">
            <span className="text-[#12865F] tabular-nums">{meals}</span> meals this week
          </p>
          <p className="text-center text-[11px] font-semibold text-slate-400 mt-3">Sample menu. Each kitchen sets its own dishes and plans.</p>
        </div>
      </div>
    </section>
  );
}
