"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Sparkles, X } from "lucide-react";
import { BHOJU_OPEN_EVENT, BHOJU_SRC } from "../../lib/bhoju";

/** Floating launcher. The 3D app loads only after the first open, and stays mounted so the chat survives closing. */
export default function BhojuWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const show = () => {
      setLoaded(true);
      setOpen(true);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener(BHOJU_OPEN_EVENT, show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(BHOJU_OPEN_EVENT, show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // The partner panel has its own helper (BhojAI), so Bhoju is for the public site only.
  if (!BHOJU_SRC || pathname.startsWith("/partner")) return null;

  return (
    <div className="fixed bottom-4 right-4 md:bottom-5 md:right-5 z-[110] flex flex-col items-end gap-3 font-sans">
      {loaded && (
        <div
          className={`w-[min(360px,calc(100vw-2rem))] h-[min(480px,calc(100dvh-7rem))] overflow-hidden rounded-3xl bg-white shadow-2xl ${open ? "" : "hidden"}`}
        >
          <iframe
            src={BHOJU_SRC}
            title="Bhoju, your FreshBhoj food buddy"
            allow="microphone"
            className="w-full h-full border-0"
          />
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close Bhoju" : "Chat with Bhoju"}
        onClick={() => {
          setLoaded(true);
          setOpen((v) => !v);
        }}
        className="flex items-center gap-2 rounded-full bg-brand-600 text-white font-extrabold px-5 py-3.5 shadow-xl hover:-translate-y-0.5 transition-transform cursor-pointer"
      >
        {open ? <X size={20} /> : <Sparkles size={20} className="text-marigold" />}
        {open ? "Close" : "Ask Bhoju"}
      </button>
    </div>
  );
}
