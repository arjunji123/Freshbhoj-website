"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Send, Sparkles, X } from "lucide-react";
import { BHOJU_OPEN_EVENT } from "../../lib/bhoju";
import { BhojuStage } from "./bhoju";
import type { MascotMood } from "./bhoju/three/mascotCreature";

type Message = { role: "user" | "assistant" | "error"; text: string };

const WELCOME: Message = { role: "assistant", text: "Hi, I'm Bhoju, your food buddy. Ask me anything about FreshBhoj!" };

/** Floating launcher with the 3D Bhoju and chat. The chat survives closing; the 3D scene is only mounted while open. */
export default function BhojuWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [mood, setMood] = useState<{ mood: MascotMood; seq: number }>({ mood: "idle", seq: 0 });
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const show = () => setOpen(true);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener(BHOJU_OPEN_EVENT, show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(BHOJU_OPEN_EVENT, show);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages, sending, open]);

  // The partner panel has its own helper (BhojAI), so Bhoju is for the public site only.
  if (pathname.startsWith("/partner")) return null;

  const react = (next: MascotMood) => setMood((prev) => ({ mood: next, seq: prev.seq + 1 }));

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || sending) return;

    const history = messages.filter((m) => m !== WELCOME && m.role !== "error").slice(-6);
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setSending(true);
    react("curious");

    try {
      const res = await fetch("/api/bhoju", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply }]);
      react("happy");
    } catch (err) {
      const reason = err instanceof Error && err.message ? err.message : "Something went wrong. Please try again.";
      setMessages((prev) => [...prev, { role: "error", text: reason }]);
      react("idle");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed bottom-4 right-4 md:bottom-5 md:right-5 z-[110] flex flex-col items-end gap-3 font-sans">
      {open && (
        <div role="dialog" aria-label="Chat with Bhoju" className="flex flex-col w-[min(360px,calc(100vw-2rem))] h-[min(560px,calc(100dvh-7rem))] overflow-hidden rounded-3xl bg-white shadow-2xl">
          <div className="h-[42%] shrink-0">
            <BhojuStage mood={mood} />
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 bg-brand-50" aria-live="polite">
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <p className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words ${m.role === "user" ? "bg-brand-600 text-white" : m.role === "error" ? "bg-amber-100 text-amber-900" : "bg-white text-slate-800 shadow-sm"}`}>
                  {m.text}
                </p>
              </div>
            ))}
            {sending && <p className="text-xs font-bold text-brand-600">Bhoju is thinking…</p>}
            <div ref={endRef} />
          </div>
          <form onSubmit={send} className="flex gap-2 p-3 border-t border-slate-100">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              aria-label="Message Bhoju"
              placeholder="Ask Bhoju…"
              className="flex-1 min-w-0 rounded-xl border border-slate-200 px-3.5 py-2.5 text-base md:text-sm text-slate-900 outline-none focus:border-brand-600"
            />
            <button type="submit" disabled={sending || !input.trim()} aria-label="Send message" className="w-11 shrink-0 rounded-xl bg-brand-600 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer">
              <Send size={18} />
            </button>
          </form>
        </div>
      )}
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 rounded-full bg-brand-600 text-white font-extrabold px-5 py-3.5 shadow-xl hover:-translate-y-0.5 transition-transform cursor-pointer"
      >
        {open ? <X size={20} /> : <Sparkles size={20} className="text-marigold" />}
        {open ? "Close" : "Ask Bhoju"}
      </button>
    </div>
  );
}
