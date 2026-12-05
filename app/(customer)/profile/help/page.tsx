"use client";

import Link from "next/link";
import { useState } from "react";
import { ChevronDown, Mail, Sparkles, MessageCircle, Phone, Store } from "lucide-react";
import { supportApi } from "../../../../lib/accountApi";
import type { FaqItem } from "../../../../lib/accountTypes";
import { openBhoju } from "../../../../lib/bhoju";
import { Card, ErrorState, PageHeader, Skeleton, useLoad } from "../../_account/ui";

const titleCase = (s: string) => s.toLowerCase().replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

export default function HelpPage() {
  const contact = useLoad(() => supportApi.contact(), []);
  const faqs = useLoad(() => supportApi.faqs(), []);
  const [open, setOpen] = useState<string | null>(null);

  const grouped = (faqs.data ?? []).reduce<Record<string, FaqItem[]>>((acc, f) => {
    (acc[f.category] ??= []).push(f);
    return acc;
  }, {});
  const c = contact.data;
  const channels = [
    c?.whatsapp?.url ? { label: "WhatsApp", sub: "Fastest way to reach us", href: c.whatsapp.url, icon: MessageCircle } : null,
    c?.phone ? { label: "Call us", sub: c.phone, href: `tel:${c.phone}`, icon: Phone } : null,
    c?.email ? { label: "Email", sub: c.email, href: `mailto:${c.email}`, icon: Mail } : null,
  ].filter((x): x is NonNullable<typeof x> => x !== null);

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

      <section aria-label="Contact us" className="grid sm:grid-cols-3 gap-4 mb-8">
        {contact.loading ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-28" />) : channels.length ? channels.map((ch) => (
          <a key={ch.label} href={ch.href} target={ch.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="rounded-3xl bg-white border border-slate-200/70 p-5 hover:border-[#12865F]/50 hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.4)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            <span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center mb-3"><ch.icon size={20} /></span>
            <span className="block font-extrabold text-[#0D1B1E]">{ch.label}</span>
            <span className="block text-sm text-slate-500 truncate">{ch.sub}</span>
          </a>
        )) : <p className="sm:col-span-3 text-slate-500">Support contact details aren&apos;t available right now. Browse the FAQs below.</p>}
        {c?.hours ? <p className="sm:col-span-3 text-sm text-slate-500 -mt-1">Support hours: {c.hours}</p> : null}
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
