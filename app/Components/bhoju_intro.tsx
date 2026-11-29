"use client";

import { ArrowUpRight, Sparkles } from "lucide-react";
import { BHOJU_OPEN_EVENT, BHOJU_SRC } from "../../lib/bhoju";

/** Home-page introduction for Bhoju. Hidden until the widget has a URL, so we never promote something that can't open. */
export default function BhojuIntro() {
  if (!BHOJU_SRC) return null;

  return (
    <section className="w-full font-sans py-16 lg:py-24 bg-brand-50">
      <div className="max-w-3xl mx-auto px-6 text-center">
        <p className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-widest text-brand-600 mb-4">
          <Sparkles size={16} /> Your 3D food buddy
        </p>
        <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.05] text-brand-900 mb-4">
          Meet <span className="text-brand-600">Bhoju.</span>
        </h2>
        <p className="text-slate-600 text-base lg:text-lg leading-relaxed mb-8">
          Not sure where to start? Bhoju guides you around FreshBhoj.
        </p>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(BHOJU_OPEN_EVENT))}
          className="inline-flex items-center gap-2 rounded-full bg-brand-600 text-white font-extrabold px-7 py-4 shadow-lg hover:-translate-y-0.5 transition-transform cursor-pointer"
        >
          Say hi to Bhoju <ArrowUpRight size={18} />
        </button>
      </div>
    </section>
  );
}
