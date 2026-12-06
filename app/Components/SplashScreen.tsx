"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import BrandLogo from "./BrandLogo";

const SEEN_KEY = "fb_splash_seen";

/**
 * Brand splash. It is a marketing moment, not a loading screen, so it must never delay content:
 *  - only on the home page (deep links to /explore, /meal, /k, /feed ... go straight to the content)
 *  - only for first-time visitors: after the first run `localStorage` remembers it, and a tiny inline script in <head>
 *    hides it before first paint for returning visitors (no flash)
 *  - short (1.1s) and `pointer-events: none` from the start, so it can never block a tap (INP)
 */
const SplashScreen = () => {
  const pathname = usePathname();
  const eligible = pathname === "/";
  const [isVisible, setIsVisible] = useState(true);
  const [shouldRender, setShouldRender] = useState(eligible);

  useEffect(() => {
    if (!eligible) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setShouldRender(false);
      return;
    }
    let seen = false;
    try {
      seen = !!localStorage.getItem(SEEN_KEY);
      localStorage.setItem(SEEN_KEY, "1");
    } catch {
      /* private mode: show once per page load */
    }
    if (seen) {
      setIsVisible(false);
      setShouldRender(false);
      return;
    }
    const fadeTimer = setTimeout(() => setIsVisible(false), 1100);
    const removeTimer = setTimeout(() => setShouldRender(false), 1600);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, [eligible]);

  if (!shouldRender) return null;

  return (
    <div
      data-fb-splash
      aria-hidden
      className={`pointer-events-none fixed inset-0 z-[9999] flex items-center justify-center bg-white transition-opacity duration-500 ease-in-out ${
        isVisible ? "opacity-100" : "opacity-0"
      }`}
    >
      <div className="relative flex flex-col items-center justify-center">
        
        {/* Elegant Backdrop Glow */}
        <div className="absolute w-[300px] h-[300px] bg-gradient-to-r from-[#34C98A]/10 via-[#12865F]/5 to-transparent rounded-full blur-[60px] animate-pulse-slow" />

        {/* Logo Container */}
        <div className="relative mb-12 drop-shadow-[0_10px_30px_rgba(18,134,95,0.15)]">
          <div className="relative z-10 animate-logo-reveal">
            <BrandLogo variant="color" intro className="w-[250px] md:w-[320px]" />
            {/* Shimmer Effect Beam */}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full animate-shimmer" />
          </div>
        </div>

        {/* Minimal Progress Loader */}
        <div className="w-40 h-[1.5px] bg-gray-100/80 overflow-hidden rounded-full">
          <div className="h-full bg-gradient-to-r from-[#34C98A] to-[#12865F] animate-progress-load" />
        </div>
      </div>

      <style jsx global>{`
        @keyframes pulse-slow {
          0%, 100% { transform: scale(1); opacity: 0.4; }
          50% { transform: scale(1.2); opacity: 0.7; }
        }
        @keyframes logo-reveal {
          0% { transform: translateY(20px); opacity: 0; filter: blur(8px); }
          100% { transform: translateY(0); opacity: 1; filter: blur(0); }
        }
        @keyframes shimmer {
          0% { transform: translateX(-150%) skewX(-20deg); }
          50%, 100% { transform: translateX(150%) skewX(-20deg); }
        }
        @keyframes progress-load {
          0% { transform: translateX(-100%); }
          100% { transform: translateX(0); }
        }
        .animate-pulse-slow {
          animation: pulse-slow 5s ease-in-out infinite;
        }
        .animate-logo-reveal {
          animation: logo-reveal 0.7s cubic-bezier(0.19, 1, 0.22, 1) forwards;
        }
        .animate-shimmer {
          animation: shimmer 1.2s 0.5s;
        }
        .animate-progress-load {
          animation: progress-load 1s cubic-bezier(0.65, 0, 0.35, 1) forwards;
        }
      `}</style>
    </div>
  );
};

export default SplashScreen;
