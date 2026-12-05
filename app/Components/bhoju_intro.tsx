"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { BHOJU_QUESTIONS, openBhoju } from "../../lib/bhoju";
import { BhojuStage } from "./bhoju";
import BhojuAvatar from "./bhoju/bhoju_avatar";
import { BhojuText } from "./bhoju_brand";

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
    <section className="w-full font-sans pb-16 lg:pb-24 bg-[#F3F8F8]">
      <div className="max-w-7xl mx-auto px-6">
        <div className="relative grid lg:grid-cols-2 items-center overflow-hidden rounded-[2.5rem] lg:rounded-[3.5rem] bg-[radial-gradient(ellipse_at_75%_50%,#12865F_0%,#0C4A38_38%,#07261B_78%)] text-white shadow-[0_30px_70px_-30px_rgba(12,74,56,0.8)]">
          <div className="pointer-events-none absolute -top-24 -left-20 w-80 h-80 rounded-full bg-[#34C98A]/25 blur-3xl animate-[drift_14s_ease-in-out_infinite]" />

          {/* Stage: first on mobile, right side on desktop */}
          <div ref={stageRef} className="relative h-[290px] sm:h-[340px] lg:h-[430px] lg:order-2">
            {visible && <BhojuStage background="transparent" />}
            <p className="pointer-events-none absolute top-5 right-5 lg:top-8 lg:right-8 rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-sm font-extrabold text-brand-900 shadow-xl animate-float">
              <BhojuText>Hi, I&apos;m Bhoju!</BhojuText> 👋
            </p>
          </div>

          <div className="relative px-6 pb-8 sm:px-10 lg:py-12 lg:pl-14 lg:pr-0 text-center lg:text-left">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 py-1 pl-1 pr-3.5 text-xs font-extrabold uppercase tracking-widest text-[#A7F3D0] mb-4">
              <BhojuAvatar size={28} /> Your 3D food buddy
            </p>
            <h2 className="text-4xl md:text-5xl lg:text-6xl font-extrabold leading-[1.05] mb-3">
              Meet{" "}
              <span className="inline-block pr-[0.14em] -mr-[0.14em] bg-gradient-to-r from-[#5EE6D0] to-[#C6F432] bg-clip-text text-transparent">Bhoju.</span>
            </h2>
            <p className="text-white/75 text-base lg:text-lg leading-relaxed max-w-md mx-auto lg:mx-0 mb-6">
              <BhojuText>Not sure where to start? Ask Bhoju, or give a tap and watch the bounce.</BhojuText>
            </p>
            <div className="flex flex-wrap justify-center lg:justify-start gap-2 mb-6">
              {BHOJU_QUESTIONS.map((q) => (
                <button key={q} type="button" onClick={() => openBhoju(q)} className="rounded-full border border-white/20 bg-white/[0.07] px-3.5 py-2 text-sm font-bold hover:bg-white hover:text-brand-900 transition-colors cursor-pointer">
                  {q}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openBhoju()}
              className="inline-flex items-center gap-2 rounded-full bg-marigold text-brand-900 font-extrabold px-7 py-3.5 shadow-lg hover:-translate-y-0.5 transition-transform cursor-pointer"
            >
              <BhojuText>Chat with Bhoju</BhojuText> <ArrowUpRight size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
