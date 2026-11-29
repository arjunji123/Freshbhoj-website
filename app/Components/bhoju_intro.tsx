"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Sparkles } from "lucide-react";
import { BHOJU_OPEN_EVENT } from "../../lib/bhoju";
import { BhojuStage } from "./bhoju";

/** Home-page introduction for Bhoju. The 3D scene runs only while this section is near the screen. */
export default function BhojuIntro() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "200px" });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="w-full font-sans py-16 lg:py-24 bg-brand-50">
      <div className="max-w-7xl mx-auto px-6 grid lg:grid-cols-2 gap-10 items-center">
        <div className="text-center lg:text-left">
          <p className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-widest text-brand-600 mb-4">
            <Sparkles size={16} /> Your 3D food buddy
          </p>
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.05] text-brand-900 mb-4">
            Meet <span className="text-brand-600">Bhoju.</span>
          </h2>
          <p className="text-slate-600 text-base lg:text-lg leading-relaxed mb-8">
            Not sure where to start? Bhoju guides you around FreshBhoj. Tap Bhoju to see a bounce.
          </p>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(BHOJU_OPEN_EVENT))}
            className="inline-flex items-center gap-2 rounded-full bg-brand-600 text-white font-extrabold px-7 py-4 shadow-lg hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            Say hi to Bhoju <ArrowUpRight size={18} />
          </button>
        </div>
        <div ref={stageRef} className="h-[340px] lg:h-[460px] overflow-hidden rounded-[2.5rem] bg-[#07261B] shadow-[0_30px_70px_-30px_rgba(12,74,56,0.8)]">
          {visible && <BhojuStage />}
        </div>
      </div>
    </section>
  );
}
