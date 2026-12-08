"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  Send,
  Check,
  Instagram,
  Linkedin,
  Twitter,
  Plus,
  Headphones,
  ChefHat,
  Handshake,
  Sparkles,
  ArrowUpRight,
  type LucideIcon,
} from "lucide-react";
import { Navbar, Footer } from "../Components";
import { getFaqs, type FaqItem } from "../../lib/publicApi";

const SUBJECTS = ["Customer Support", "Kitchen Onboarding", "Partnership Inquiry", "Other"] as const;

const INTENTS: { icon: LucideIcon; subject: (typeof SUBJECTS)[number]; title: string; text: string; tone: string }[] = [
  { icon: Headphones, subject: "Customer Support", title: "I'm a customer", text: "Questions about orders, your account or the app.", tone: "from-[#34C98A] to-[#12865F]" },
  { icon: ChefHat, subject: "Kitchen Onboarding", title: "I run a kitchen", text: "Register, get verified and start selling.", tone: "from-[#FFD65A] to-[#FFC21A]" },
  { icon: Handshake, subject: "Partnership Inquiry", title: "Partner / Invest", text: "Collaboration, press and investors.", tone: "from-[#5EA8FF] to-[#1E7BD8]" },
  { icon: Sparkles, subject: "Other", title: "Something else", text: "Feedback, ideas, or just a hello.", tone: "from-[#0C4A38] to-[#12865F]" },
];


const SUBJECT_LABEL: Record<(typeof SUBJECTS)[number], string> = {
  "Customer Support": "Customer Support",
  "Kitchen Onboarding": "Kitchen Onboarding",
  "Partnership Inquiry": "Partnership",
  Other: "Other",
};

const gradientText = {
  background: "linear-gradient(169.21deg, #34C98A 9%, #12865F 77%, #0C4A38 100%)",
  WebkitBackgroundClip: "text" as const,
  WebkitTextFillColor: "transparent" as const,
  backgroundClip: "text" as const,
};

const gradientBg = {
  background: "linear-gradient(169.21deg, #34C98A 9%, #12865F 77%, #0C4A38 100%)",
};

export default function ContactUs() {
  const [faqs, setFaqs] = useState<FaqItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    getFaqs().then((f) => !cancelled && setFaqs(f));
    return () => {
      cancelled = true;
    };
  }, []);

  const [msgSubmitted, setMsgSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msgData, setMsgData] = useState({
    name: "",
    email: "",
    subject: "",
    message: "",
    agreed: false
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgData.subject) {
      setError("Please choose what this is about");
      return;
    }
    if (!msgData.agreed) {
      setError("Please agree to the Privacy Policy first");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const resp = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: msgData.name,
          email: msgData.email,
          subject: msgData.subject,
          message: msgData.message
        }),
      });

      if (!resp.ok) {
        throw new Error("Failed to send message. Please try again later.");
      }

      setMsgSubmitted(true);
    } catch (err: unknown) {
      setError(err instanceof Error && err.message ? err.message : "An error occurred. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formRef = useRef<HTMLDivElement>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const pickSubject = (subject: string) => {
    setMsgData((d) => ({ ...d, subject }));
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const inputCls =
    "w-full px-5 py-4 rounded-2xl bg-[#F3F8F8] border border-transparent hover:border-slate-200 focus:bg-white focus:border-[#12865F]/40 focus:ring-4 focus:ring-[#12865F]/10 outline-none transition-all placeholder:text-slate-400 text-[#0D1B1E]";

  return (
    <div className="min-h-screen bg-white flex flex-col font-sans overflow-x-hidden">
      <Navbar />

      {/* ── Hero ── */}
      <header className="relative overflow-hidden bg-gradient-to-b from-[#EEFBF4] via-white to-white pt-28 md:pt-32 pb-12 md:pb-16">
        <div className="pointer-events-none absolute inset-0 jaali-light [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
        <div className="pointer-events-none absolute inset-0 opacity-50 [background-image:radial-gradient(#12865F_1px,transparent_1px)] [background-size:28px_28px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="pointer-events-none absolute -top-24 -left-24 w-[420px] h-[420px] rounded-full bg-[#34C98A]/25 blur-[110px] animate-[drift_14s_ease-in-out_infinite]" />

        <div className="relative max-w-5xl mx-auto px-6 text-center">
          <h1 className="text-5xl md:text-7xl lg:text-8xl font-extrabold text-[#0D1B1E] leading-[1.02] mb-6">
            Let&apos;s{" "}
            <span className="inline-block pr-[0.14em] -mr-[0.14em]" style={gradientText}><span className="italic" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>talk.</span></span>
          </h1>
          <p className="text-slate-500 text-lg md:text-2xl font-medium max-w-2xl mx-auto leading-relaxed">
            Customer, kitchen owner, partner, or just curious? Pick what fits and we&apos;ll connect you with the right person.
          </p>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-6 pb-20 md:pb-28 -mt-4">
        {/* ── Intent cards ── */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6 mb-20 md:mb-28">
          {INTENTS.map(({ icon: Icon, subject, title, text, tone }) => {
            const on = msgData.subject === subject;
            return (
              <button
                key={subject}
                type="button"
                onClick={() => pickSubject(subject)}
                className={`group relative text-left rounded-[2rem] p-6 lg:p-7 border transition-all duration-300 hover:-translate-y-1.5 overflow-hidden ${
                  on ? "bg-white border-[#12865F]/40 shadow-[0_24px_50px_-20px_rgba(18,134,95,0.55)]" : "bg-white border-slate-100 shadow-sm hover:shadow-xl"
                }`}
              >
                <div className={`pointer-events-none absolute -top-10 -right-10 w-32 h-32 rounded-full bg-gradient-to-br ${tone} opacity-10 group-hover:opacity-25 transition-opacity`} />
                <div className={`relative w-14 h-14 rounded-2xl bg-gradient-to-br ${tone} ${tone.includes("FFC21A") ? "text-[#0D1B1E]" : "text-white"} flex items-center justify-center mb-6 shadow-lg group-hover:scale-105 group-hover:-rotate-3 transition-transform`}>
                  <Icon size={26} strokeWidth={2.1} />
                </div>
                <h3 className="relative text-xl font-extrabold text-[#0D1B1E] mb-1.5">{title}</h3>
                <p className="relative text-slate-500 text-sm leading-relaxed mb-5">{text}</p>
                <span className="relative inline-flex items-center gap-1 text-sm font-bold text-[#12865F]">
                  {on ? "Selected" : "Write to us"} <ArrowUpRight size={16} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </span>
              </button>
            );
          })}
        </section>

        {/* ── Form + channels ── */}
        <section className="grid grid-cols-1 lg:grid-cols-[1.15fr_0.85fr] gap-10 lg:gap-14 items-start mb-20 md:mb-28">
          {/* Form */}
          <div ref={formRef} className="relative rounded-[2.5rem] p-px bg-[linear-gradient(135deg,#34C98A,rgba(18,134,95,0.1)_40%,#FFC21A)] shadow-[0_40px_80px_-40px_rgba(18,134,95,0.45)]">
            <div className="relative rounded-[calc(2.5rem-1px)] bg-white p-6 md:p-12 overflow-hidden">
              {msgSubmitted ? (
                <div className="text-center py-16 flex flex-col items-center animate-in zoom-in duration-500">
                  <div className="relative w-24 h-24 mb-8">
                    <span className="absolute inset-0 rounded-full bg-[#34C98A]/20 animate-ping" />
                    <span className="relative w-24 h-24 rounded-full flex items-center justify-center text-white" style={gradientBg}>
                      <Check size={44} strokeWidth={3} />
                    </span>
                  </div>
                  <h3 className="text-3xl md:text-4xl font-extrabold text-[#0D1B1E] mb-3">Message sent!</h3>
                  <p className="text-slate-500 mb-8 max-w-sm">Thanks for reaching out. We&apos;ve received your message and will reply to your email shortly.</p>
                  <button onClick={() => setMsgSubmitted(false)} className="px-8 py-4 rounded-full font-bold text-white hover:scale-105 transition-transform" style={gradientBg}>
                    Send another message
                  </button>
                </div>
              ) : (
                <>
                  <h2 className="text-3xl md:text-4xl font-extrabold text-[#0D1B1E] mb-2">Send us a <span className="italic text-[#12865F]" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>message</span></h2>
                  <p className="text-slate-500 mb-8">Tell us a little, and we&apos;ll take care of the rest.</p>

                  <form className="space-y-5" onSubmit={handleSubmit}>
                    <div>
                      <label className="block text-xs font-bold text-[#0D1B1E] uppercase tracking-widest mb-3 ml-1">What is this about?</label>
                      <div className="flex flex-wrap gap-2">
                        {SUBJECTS.map((sub) => (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => setMsgData({ ...msgData, subject: sub })}
                            className={`px-4 py-2.5 rounded-full text-sm font-bold border transition-all ${
                              msgData.subject === sub ? "text-white border-transparent shadow-lg shadow-[#12865F]/25" : "bg-white text-slate-600 border-slate-200 hover:border-[#12865F]/40"
                            }`}
                            style={msgData.subject === sub ? gradientBg : undefined}
                          >
                            {SUBJECT_LABEL[sub]}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div>
                        <label className="block text-xs font-bold text-[#0D1B1E] uppercase tracking-widest mb-3 ml-1">Your name</label>
                        <input type="text" aria-label="Your name" autoComplete="name" placeholder="Full name" required className={inputCls} value={msgData.name} onChange={(e) => setMsgData({ ...msgData, name: e.target.value })} disabled={isSubmitting} />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-[#0D1B1E] uppercase tracking-widest mb-3 ml-1">Email</label>
                        <input type="email" aria-label="Email" autoComplete="email" placeholder="you@example.com" required className={inputCls} value={msgData.email} onChange={(e) => setMsgData({ ...msgData, email: e.target.value })} disabled={isSubmitting} />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold text-[#0D1B1E] uppercase tracking-widest mb-3 ml-1">Message</label>
                      <textarea aria-label="Message" placeholder="How can we help?" required rows={5} className={`${inputCls} resize-none`} value={msgData.message} onChange={(e) => setMsgData({ ...msgData, message: e.target.value })} disabled={isSubmitting} />
                    </div>

                    {error && (
                      <div role="alert" className="p-4 bg-red-50 border border-red-100 rounded-xl text-red-600 text-sm font-bold flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-red-500" /> {error}
                      </div>
                    )}

                    <button type="button" className="flex items-start gap-3 text-left w-full group/check" onClick={() => setMsgData({ ...msgData, agreed: !msgData.agreed })}>
                      <span className={`mt-0.5 w-6 h-6 rounded-full border-2 shrink-0 flex items-center justify-center transition-all relative overflow-hidden ${msgData.agreed ? "border-transparent" : "border-slate-300 group-hover/check:border-[#12865F]/60"}`}>
                        <span className={`absolute inset-0 transition-opacity ${msgData.agreed ? "opacity-100" : "opacity-0"}`} style={gradientBg} />
                        <Check className={`relative w-3.5 h-3.5 text-white transition-transform ${msgData.agreed ? "scale-100" : "scale-0"}`} strokeWidth={4} />
                      </span>
                      <span className="text-[13px] text-slate-500 leading-relaxed select-none">
                        I agree to the{" "}
                        <Link href="/privacy-policy" className="text-[#12865F] font-bold hover:underline" onClick={(e) => e.stopPropagation()}>Privacy Policy</Link>{" "}
                        and allow FreshBhoj to contact me about this enquiry.
                      </span>
                    </button>

                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className={`group/send w-full py-5 rounded-2xl text-white font-bold text-lg shadow-[0_20px_40px_-12px_rgba(18,134,95,0.5)] hover:scale-[1.01] active:scale-[0.99] transition-all flex items-center justify-center gap-3 ${isSubmitting ? "opacity-70 cursor-not-allowed" : ""}`}
                      style={gradientBg}
                    >
                      {isSubmitting ? "Sending..." : "Send message"}
                      <Send className={`w-5 h-5 transition-transform group-hover/send:translate-x-1 group-hover/send:-translate-y-0.5 ${isSubmitting ? "animate-pulse" : ""}`} />
                    </button>
                  </form>
                </>
              )}
            </div>
          </div>

          {/* What happens next */}
          <div className="flex flex-col gap-4">
            <div className="rounded-3xl bg-white border border-slate-100 p-6 md:p-8 shadow-sm">
              <h2 className="text-2xl font-extrabold text-[#0D1B1E] mb-6">What happens next</h2>
              <ol className="flex flex-col gap-5">
                {[
                  ["Send the form", "Pick a topic and tell us what you need."],
                  ["It reaches the right person", "Support, kitchen onboarding or partnerships."],
                  ["We reply by email", "To the address you typed in the form."],
                ].map(([title, text], i) => (
                  <li key={title} className="flex items-start gap-4">
                    <span className="w-10 h-10 shrink-0 rounded-2xl bg-[#EEFBF4] text-[#12865F] font-extrabold flex items-center justify-center">{i + 1}</span>
                    <span>
                      <span className="block font-bold text-[#0D1B1E]">{title}</span>
                      <span className="block text-sm text-slate-500">{text}</span>
                    </span>
                  </li>
                ))}
              </ol>
            </div>

            <div className="mt-4">
              <p className="text-sm font-semibold text-slate-500 mb-4">Follow our journey</p>
              <div className="flex gap-3">
                {[
                  { icon: <Instagram className="w-5 h-5" />, href: "https://www.instagram.com/freshbhoj", label: "Instagram" },
                  { icon: <Twitter className="w-5 h-5" />, href: "https://x.com/freshbhoj", label: "X" },
                  { icon: <Linkedin className="w-5 h-5" />, href: "https://www.linkedin.com/company/freshbhoj/", label: "LinkedIn" },
                ].map((social) => (
                  <a
                    key={social.label}
                    href={social.href}
                    aria-label={social.label}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="relative w-12 h-12 rounded-full flex items-center justify-center bg-white border border-slate-200 text-[#12865F] transition-all overflow-hidden group/social hover:-translate-y-1 hover:shadow-[0_10px_24px_-6px_rgba(18,134,95,0.6)]"
                  >
                    <span className="absolute inset-0 opacity-0 group-hover/social:opacity-100 transition-opacity" style={gradientBg} />
                    <span className="relative z-10 group-hover/social:text-white transition-colors">{social.icon}</span>
                  </a>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        {faqs.length > 0 ? (
        <section className="max-w-3xl mx-auto">
          <div className="text-center mb-10">
            <h2 className="text-4xl md:text-5xl font-extrabold text-[#0D1B1E]">
              We may have{" "}
              <span className="inline-block pr-[0.14em] -mr-[0.14em]" style={gradientText}><span className="italic" style={{ fontFamily: "var(--font-instrument), Georgia, serif" }}>already answered it</span></span>
            </h2>
          </div>
          <div className="flex flex-col gap-3">
            {faqs.map((f, i) => {
              const open = openFaq === i;
              return (
                <div key={f.id} className={`rounded-3xl border transition-all ${open ? "bg-[#EEFBF4] border-[#12865F]/20" : "bg-white border-slate-100"}`}>
                  <button className="w-full flex items-center justify-between gap-4 text-left p-5 md:p-6" aria-expanded={open} onClick={() => setOpenFaq(open ? null : i)}>
                    <span className="font-bold text-[#0D1B1E] md:text-lg">{f.question}</span>
                    <span className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center transition-all ${open ? "rotate-45 text-white" : "bg-[#EEFBF4] text-[#12865F]"}`} style={open ? gradientBg : undefined}>
                      <Plus size={18} />
                    </span>
                  </button>
                  <div className={`grid transition-all duration-300 ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                    <div className="overflow-hidden">
                      <p className="px-5 md:px-6 pb-6 text-slate-500 leading-relaxed">{f.answer}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        ) : null}

      </main>

      <Footer />
    </div>
  );
}
