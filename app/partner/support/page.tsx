"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MessageCircle, Plus } from "lucide-react";
import { kitchenSupportApi } from "../../../lib/kitchenApi";
import { Card, PageHeader, Spinner } from "../components/ui";

type Faq = Awaited<ReturnType<typeof kitchenSupportApi.faqs>>[number];

export default function SupportPage() {
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // FAQs are a nice-to-have: a failure there must not hide the contact link.
    kitchenSupportApi
      .faqs()
      .then((f) => Array.isArray(f) && setFaqs(f))
      .catch(() => {})
      .finally(() => setIsLoading(false));
  }, []);

  return (
    <div>
      <PageHeader title="Help & support" subtitle="Questions about orders, payouts or your kitchen? We are here." />

      <Link href="/contact-us" className="block max-w-3xl mb-8">
        <Card className="!p-5 flex items-center gap-4 hover:border-[#12865F]/30 transition-colors">
          <span className="w-11 h-11 shrink-0 rounded-xl bg-[#12865F]/10 text-[#12865F] flex items-center justify-center">
            <MessageCircle size={20} />
          </span>
          <span>
            <span className="block text-sm font-extrabold text-slate-800">Contact us</span>
            <span className="block text-sm text-slate-500">Send us a message and we will reply by email.</span>
          </span>
        </Card>
      </Link>

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Spinner className="w-8 h-8 text-[#12865F]" />
        </div>
      ) : faqs.length > 0 ? (
        <div className="max-w-3xl">
          <h2 className="text-lg font-extrabold text-slate-900 mb-3">Common questions</h2>
          <div className="flex flex-col gap-2">
            {faqs.map((f) => {
              const open = openFaq === f.id;
              return (
                <Card key={f.id} className="!p-0 overflow-hidden">
                  <button
                    className="w-full flex items-center justify-between gap-4 text-left p-4"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? null : f.id)}
                  >
                    <span className="text-sm font-bold text-slate-800">{f.question}</span>
                    <Plus size={16} className={`shrink-0 text-[#12865F] transition-transform ${open ? "rotate-45" : ""}`} />
                  </button>
                  {open ? <p className="px-4 pb-4 text-sm text-slate-600 leading-relaxed whitespace-pre-wrap">{f.answer}</p> : null}
                </Card>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}
