"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Mic, Send, Square, X } from "lucide-react";
import { BHOJU_OPEN_EVENT, BHOJU_QUESTIONS } from "../../lib/bhoju";
import { BhojuStage } from "./bhoju";
import BhojuAvatar from "./bhoju/bhoju_avatar";
import type { MascotMood } from "./bhoju/three/mascotCreature";
import { BhojuText } from "./bhoju_brand";

type Message = { role: "user" | "assistant" | "error"; text: string; suggestions?: string[] };

const WELCOME: Message = { role: "assistant", text: "Hi, I'm Bhoju, your food buddy. Ask me anything about FreshBhoj!" };

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function getSpeechCtor(): (new () => SpeechRec) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** Renders Bhoju's reply: a lead line, "- " bullets (text before ":" bold), and an optional closing line. */
function ReplyText({ text }: { text: string }) {
  const lines = text.split("\n").filter((l) => l.trim());
  const blocks: ({ type: "p"; text: string } | { type: "ul"; items: string[] })[] = [];
  for (const line of lines) {
    if (line.startsWith("- ")) {
      const item = line.slice(2).trim();
      const last = blocks[blocks.length - 1];
      if (last?.type === "ul") last.items.push(item);
      else blocks.push({ type: "ul", items: [item] });
    } else blocks.push({ type: "p", text: line });
  }
  return (
    <div className="space-y-1.5">
      {blocks.map((b, i) =>
        b.type === "p" ? (
          <p key={i} className={i === 0 ? "font-semibold text-slate-900" : ""}><BhojuText>{b.text}</BhojuText></p>
        ) : (
          <ul key={i} className="space-y-1">
            {b.items.map((item, j) => {
              const idx = item.indexOf(":");
              return (
                <li key={j} className="flex gap-2">
                  <span aria-hidden className="mt-[7px] w-1.5 h-1.5 shrink-0 rounded-full bg-brand-600" />
                  <span className="min-w-0">
                    {idx > 0 ? (
                      <>
                        <strong className="font-bold text-slate-900">{item.slice(0, idx + 1)}</strong>
                        {item.slice(idx + 1)}
                      </>
                    ) : (
                      item
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        ),
      )}
    </div>
  );
}

/** Pill with a subtle green gradient border: gradient wrapper plus an inner white pill. */
function Chip({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="group rounded-full bg-gradient-to-br from-[#34C98A] via-[#12865F] to-[#C6F432] p-[1.5px] shadow-sm transition-transform hover:-translate-y-0.5 cursor-pointer">
      <span className="block rounded-full bg-white px-3 py-1.5 text-xs font-bold text-brand-900 transition-colors group-hover:bg-brand-50">{label}</span>
    </button>
  );
}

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
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [voiceSupported, setVoiceSupported] = useState(false);
  const recRef = useRef<SpeechRec | null>(null);
  const baseRef = useRef("");
  const listRef = useRef<HTMLDivElement | null>(null);
  const busyRef = useRef(false);
  const messagesRef = useRef(messages);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    setVoiceSupported(!!getSpeechCtor());
    return () => recRef.current?.abort();
  }, []);

  useEffect(() => {
    if (!voiceNote) return;
    const t = setTimeout(() => setVoiceNote(""), 3500);
    return () => clearTimeout(t);
  }, [voiceNote]);

  const stopListening = useCallback(() => recRef.current?.stop(), []);

  const startListening = useCallback(() => {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setVoiceNote("Voice isn't supported in this browser");
      return;
    }
    const rec = new Ctor();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;
    baseRef.current = input.trim();
    rec.onresult = (e) => {
      let t = "";
      for (let i = 0; i < e.results.length; i++) t += e.results[i][0].transcript;
      const joined = [baseRef.current, t.trim()].filter(Boolean).join(" ");
      setInput(joined.slice(0, 500));
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") setVoiceNote("Microphone permission is blocked");
      else if (e.error === "no-speech") setVoiceNote("Didn't catch that. Try again");
      else if (e.error !== "aborted") setVoiceNote("Voice isn't available right now");
    };
    rec.onend = () => {
      setListening(false);
      recRef.current = null;
    };
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
      setVoiceNote("");
    } catch {
      setListening(false);
      setVoiceNote("Voice isn't available right now");
    }
  }, [input]);

  const send = useCallback(async (raw: string) => {
    const text = raw.trim();
    if (!text || busyRef.current) return;
    busyRef.current = true;

    const react = (next: MascotMood) => setMood((prev) => ({ mood: next, seq: prev.seq + 1 }));
    const history = messagesRef.current.filter((m) => m !== WELCOME && m.role !== "error").slice(-6).map(({ role, text }) => ({ role, text }));
    setMessages((prev) => [...prev, { role: "user", text }]);
    recRef.current?.abort();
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
      setMessages((prev) => [...prev, { role: "assistant", text: data.reply, suggestions: Array.isArray(data.suggestions) ? data.suggestions.slice(0, 3) : [] }]);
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
  if (pathname.startsWith("/partner") || pathname.startsWith("/admin")) return null;

  return (
    <div className="fb-bhoju-fab fixed bottom-4 right-4 md:bottom-5 md:right-5 z-[110] flex flex-col items-end gap-3 font-sans">
      {open && (
        <div role="dialog" aria-label="Chat with Bhoju" className="flex flex-col w-[min(370px,calc(100vw-2rem))] h-[min(580px,calc(100dvh-2rem))] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_-20px_rgba(7,38,27,0.55)] ring-1 ring-brand-900/10">
          <div className="relative h-[36%] shrink-0 bg-[radial-gradient(circle_at_50%_55%,#12865F_0%,#0C4A38_45%,#07261B_100%)]">
            <BhojuStage mood={mood} background="transparent" />
            <div className="pointer-events-none absolute top-3 left-4">
              <p className="text-white font-extrabold text-lg leading-tight"><BhojuText>Bhoju</BhojuText></p>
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
                  <div className="min-w-0 max-w-[82%]">
                    <div className={`rounded-2xl rounded-bl-md px-3.5 py-2 text-sm break-words shadow-sm ${m.role === "error" ? "bg-amber-100 text-amber-900" : "bg-white text-slate-800"}`}>
                      {m.role === "error" ? m.text : <ReplyText text={m.text} />}
                    </div>
                    {i === messages.length - 1 && !sending && m.suggestions && m.suggestions.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2">
                        {m.suggestions.slice(0, 3).map((q) => (
                          <Chip key={q} label={q} onClick={() => send(q)} />
                        ))}
                      </div>
                    )}
                  </div>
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
                  <Chip key={q} label={q} onClick={() => send(q)} />
                ))}
              </div>
            )}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (listening) stopListening();
              send(input);
            }}
            className="relative flex items-center gap-2 p-3 border-t border-slate-100"
          >
            {voiceNote && (
              <p role="status" className="absolute -top-9 left-3 right-3 rounded-xl bg-brand-900 px-3 py-1.5 text-center text-xs font-bold text-white shadow-lg">{voiceNote}</p>
            )}
            <div className={`flex flex-1 min-w-0 items-center gap-1 rounded-full border bg-white pl-4 pr-1 transition-colors ${listening ? "border-brand-600 ring-2 ring-brand-600/20" : "border-slate-200 focus-within:border-brand-600"}`}>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={500}
                aria-label="Message Bhoju"
                placeholder={listening ? "Listening..." : "Ask Bhoju…"}
                className="flex-1 min-w-0 bg-transparent py-2.5 text-base md:text-sm text-slate-900 outline-none placeholder:text-slate-400"
              />
              {listening && (
                <span aria-hidden className="flex h-5 items-center gap-[3px] pr-1">
                  {[0, 1, 2, 3, 4].map((n) => (
                    <span key={n} className="bhoju-wave-bar w-[3px] h-full origin-center rounded-full bg-brand-600" style={{ animation: `bhoju-wave ${0.7 + (n % 3) * 0.15}s ease-in-out ${n * 0.1}s infinite` }} />
                  ))}
                </span>
              )}
              {voiceSupported && (
                <button
                  type="button"
                  onClick={listening ? stopListening : startListening}
                  aria-label={listening ? "Stop voice input" : "Start voice input"}
                  aria-pressed={listening}
                  className={`relative my-1 w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-colors cursor-pointer ${listening ? "bg-rose-500 text-white" : "bg-brand-50 text-brand-600 hover:bg-brand-600/15"}`}
                >
                  {listening && <span aria-hidden className="bhoju-ring absolute inset-0 rounded-full bg-rose-500/50" style={{ animation: "bhoju-ring 1.3s ease-out infinite" }} />}
                  <span className="relative">{listening ? <Square size={13} fill="currentColor" /> : <Mic size={17} />}</span>
                </button>
              )}
            </div>
            <button type="submit" disabled={sending || !input.trim()} aria-label="Send message" className="w-11 h-11 shrink-0 rounded-full bg-brand-600 text-white flex items-center justify-center shadow-md shadow-brand-600/30 disabled:opacity-40 disabled:shadow-none cursor-pointer transition-transform active:scale-95">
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
            <BhojuText>Ask Bhoju</BhojuText> 👋
          </span>
        </button>
      )}
    </div>
  );
}
