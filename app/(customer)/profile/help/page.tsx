"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Sparkles, MessageCircle, Store } from "lucide-react";
import { supportApi } from "../../../../lib/accountApi";
import type { FaqItem } from "../../../../lib/accountTypes";
import { openBhoju } from "../../../../lib/bhoju";
import { Card, ErrorState, PageHeader, Skeleton, useLoad } from "../../_account/ui";

const titleCase = (s: string) => s.toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function HelpPage() {
  const faqs = useLoad(() => supportApi.faqs(), []);
  const [open, setOpen] = useState<string | null>(null);

  const grouped = (faqs.data ?? []).reduce<Record<string, FaqItem[]>>((acc, f) => {
    (acc[f.category] ??= []).push(f);
    return acc;
  }, {});
  return (
    <div className="fb-rise max-w-4xl mx-auto">
      <PageHeader title="Help & Support" subtitle="Talk to a real person, or find a quick answer below." back="/profile" />

      <section aria-label="Ask Bhoju" className="mb-6">
        <button type="button" onClick={() => openBhoju()} className="w-full flex items-center gap-4 rounded-3xl bg-[linear-gradient(150deg,#2BBE82_0%,#12865F_45%,#0C4A38_100%)] text-white p-5 text-left hover:brightness-105 transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
          <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center"><Sparkles size={22} /></span>
          <span className="flex-1"><span className="block text-xs font-extrabold uppercase tracking-widest text-white/70">Instant</span><span className="block font-extrabold text-lg">Need help fast? Ask Bhoju</span><span className="block text-sm text-white/80">Our assistant answers most questions in seconds.</span></span>
          <span className="font-extrabold">Start chat</span>
        </button>
      </section>

      <section aria-label="Contact us" className="mb-8">
        <Link href="/contact-us" className="flex items-center gap-4 rounded-3xl bg-white border border-slate-200/70 p-5 hover:border-[#12865F]/50 hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.4)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
          <span className="w-11 h-11 shrink-0 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><MessageCircle size={20} /></span>
          <span><span className="block font-extrabold text-[#0D1B1E]">Contact us</span><span className="block text-sm text-slate-500">Send us a message and we will reply by email.</span></span>
        </Link>
      </section>

      <section aria-label="Frequently asked questions" className="mb-8">
        <h2 className="text-xl font-extrabold text-[#0D1B1E] mb-4">Frequently asked questions</h2>
        {faqs.loading ? <div className="flex flex-col gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}</div>
          : faqs.error ? <ErrorState message={faqs.error} onRetry={faqs.reload} />
          : Object.keys(grouped).length === 0 ? <p className="text-slate-500">No FAQs yet. Reach out to us above and we&apos;ll help.</p>
          : Object.entries(grouped).map(([cat, items]) => (
            <div key={cat} className="mb-6">
              <h3 className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-2 ml-1">{titleCase(cat)}</h3>
              <Card className="divide-y divide-slate-100 overflow-hidden">
                {items.map((f) => {
                  const isOpen = open === f.id;
                  return (
                    <div key={f.id}>
                      <button type="button" aria-expanded={isOpen} aria-controls={`faq-${f.id}`} onClick={() => setOpen(isOpen ? null : f.id)} className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left font-bold text-[#0D1B1E] hover:bg-[#EEFBF4]/50 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]">
                        {f.question}
                        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      </button>
                      {isOpen ? <p id={`faq-${f.id}`} className="px-5 pb-5 text-slate-600 leading-relaxed whitespace-pre-line">{f.answer}</p> : null}
                    </div>
                  );
                })}
              </Card>
            </div>
          ))}
      </section>

      <Link href="/signup?as=kitchen" className="flex items-center gap-4 rounded-3xl bg-[#EEFBF4] p-5 hover:bg-[#dff6ea] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
        <span className="w-12 h-12 rounded-2xl bg-white text-[#12865F] flex items-center justify-center"><Store size={22} /></span>
        <span><span className="block font-extrabold text-[#0C4A38]">Register your kitchen</span><span className="block text-sm text-[#0C4A38]/70">Cook at home? Start selling on FreshBhoj.</span></span>
      </Link>
    </div>
  );
}
