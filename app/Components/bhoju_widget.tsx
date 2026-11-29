"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Send, X } from "lucide-react";
import { BHOJU_OPEN_EVENT, BHOJU_QUESTIONS } from "../../lib/bhoju";
import { BhojuStage } from "./bhoju";
import BhojuAvatar from "./bhoju/bhoju_avatar";
import type { MascotMood } from "./bhoju/three/mascotCreature";

type Message = { role: "user" | "assistant" | "error"; text: string };

const WELCOME: Message = { role: "assistant", text: "Hi, I'm Bhoju, your food buddy. Ask me anything about FreshBhoj!" };

/** Bhoju's face in a round badge, used beside every one of Bhoju's chat messages. */
function ChatFace() {
  return (
    <span className="w-8 h-8 shrink-0 rounded-full bg-gradient-to-b from-[#D9FBEA] to-[#A7F3D0] ring-1 ring-brand-600/20 flex items-center justify-center">
      <BhojuAvatar size={28} />
    </span>
  );
}

/** Floating launcher with the 3D Bhoju and chat. The chat survives closing; the 3D scene is only mounted while open. */
export default function BhojuWidget() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([WELCOME]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [mood, setMood] = useState<{ mood: MascotMood; seq: number }>({ mood: "idle", seq: 0 });
  const listRef = useRef<HTMLDivElement | null>(null);
  const busyRef = useRef(false);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;

    const react = (next: MascotMood) => setMood((prev) => ({ mood: next, seq: prev.seq + 1 }));
    const history = messagesRef.current.filter((m) => m !== WELCOME && m.role !== "error").slice(-6);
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
      busyRef.current = false;
      setSending(false);
    }
  }, []);

  useEffect(() => {
    const show = (e: Event) => {
      setOpen(true);
      const question = (e as CustomEvent<string | undefined>).detail;
      if (question) send(question);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener(BHOJU_OPEN_EVENT, show);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener(BHOJU_OPEN_EVENT, show);
      window.removeEventListener("keydown", onKey);
    };
  }, [send]);

  // Scroll only the message list, never the page behind it.
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, sending, open]);

  // The partner panel has its own helper (BhojAI), so Bhoju is for the public site only.
  if (pathname.startsWith("/partner")) return null;

  return (
    <div className="fixed bottom-4 right-4 md:bottom-5 md:right-5 z-[110] flex flex-col items-end gap-3 font-sans">
      {open && (
        <div role="dialog" aria-label="Chat with Bhoju" className="flex flex-col w-[min(370px,calc(100vw-2rem))] h-[min(580px,calc(100dvh-2rem))] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_-20px_rgba(7,38,27,0.55)] ring-1 ring-brand-900/10">
          <div className="relative h-[36%] shrink-0 bg-[radial-gradient(circle_at_50%_55%,#12865F_0%,#0C4A38_45%,#07261B_100%)]">
            <BhojuStage mood={mood} background="transparent" />
            <div className="pointer-events-none absolute top-3 left-4">
              <p className="text-white font-extrabold text-lg leading-tight">Bhoju</p>
              <p className="flex items-center gap-1.5 text-xs font-bold text-[#A7F3D0]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#C6F432]" /> Your food buddy
              </p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Close Bhoju" className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 cursor-pointer">
              <X size={16} />
            </button>
          </div>
          <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto p-3 space-y-3 bg-brand-50" aria-live="polite">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[82%] rounded-2xl rounded-br-md bg-brand-600 text-white px-3.5 py-2 text-sm whitespace-pre-wrap break-words">{m.text}</p>
                </div>
              ) : (
                <div key={i} className="flex items-end gap-2">
                  <ChatFace />
                  <p className={`min-w-0 max-w-[82%] rounded-2xl rounded-bl-md px-3.5 py-2 text-sm whitespace-pre-wrap break-words shadow-sm ${m.role === "error" ? "bg-amber-100 text-amber-900" : "bg-white text-slate-800"}`}>{m.text}</p>
                </div>
              ),
            )}
            {sending && (
              <div className="flex items-end gap-2">
                <ChatFace />
                <p role="status" aria-label="Bhoju is thinking" className="flex gap-1 rounded-2xl rounded-bl-md bg-white shadow-sm px-4 py-3.5">
                  {[0, 150, 300].map((delay) => (
                    <span key={delay} className="w-1.5 h-1.5 rounded-full bg-brand-600 animate-bounce" style={{ animationDelay: `${delay}ms` }} />
                  ))}
                </p>
              </div>
            )}
            {messages.length === 1 && (
              <div className="flex flex-wrap gap-2 pl-10">
                {BHOJU_QUESTIONS.map((q) => (
                  <button key={q} type="button" onClick={() => send(q)} className="rounded-full border border-brand-600/30 bg-white px-3 py-1.5 text-xs font-bold text-brand-900 hover:bg-brand-600 hover:text-white transition-colors cursor-pointer">
                    {q}
                  </button>
                ))}
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
            className="flex gap-2 p-3 border-t border-slate-100"
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              aria-label="Message Bhoju"
              placeholder="Ask Bhoju…"
              className="flex-1 min-w-0 rounded-full border border-slate-200 px-4 py-2.5 text-base md:text-sm text-slate-900 outline-none focus:border-brand-600"
            />
            <button type="submit" disabled={sending || !input.trim()} aria-label="Send message" className="w-11 h-11 shrink-0 self-center rounded-full bg-brand-600 text-white flex items-center justify-center disabled:opacity-40 cursor-pointer">
              <Send size={18} />
            </button>
          </form>
        </div>
      )}
      {/* Just Bhoju's face when closed. While open, the panel's own close button is enough. */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Ask Bhoju"
          className="group relative cursor-pointer rounded-full outline-offset-4"
        >
          <span aria-hidden className="absolute inset-0 rounded-full bg-[#34C98A]/50 animate-ping [animation-duration:1.6s] [animation-iteration-count:3] motion-reduce:hidden" />
          <span className="relative flex w-16 h-16 items-center justify-center rounded-full bg-[radial-gradient(circle_at_50%_35%,#FFFFFF_0%,#BDF5D9_60%,#5EE6D0_100%)] ring-[3px] ring-white shadow-[0_14px_30px_-8px_rgba(12,74,56,0.65)] transition-transform duration-300 group-hover:scale-110">
            <BhojuAvatar size={58} className="transition-transform duration-300 group-hover:-rotate-6" />
          </span>
          <span aria-hidden className="absolute bottom-1 right-0.5 w-3.5 h-3.5 rounded-full bg-[#C6F432] ring-2 ring-white" />
          <span aria-hidden className="pointer-events-none absolute right-full top-1/2 mr-3 -translate-y-1/2 translate-x-2 whitespace-nowrap rounded-2xl rounded-br-sm bg-brand-900 px-3.5 py-2 text-sm font-extrabold text-white opacity-0 shadow-xl transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
            Ask Bhoju 👋
          </span>
        </button>
      )}
    </div>
  );
}
