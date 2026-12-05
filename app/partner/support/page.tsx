"use client";

import { useEffect, useState } from "react";
import { Clock3, Mail, MessageCircle, Phone, Plus } from "lucide-react";
import { ApiError, kitchenSupportApi } from "../../../lib/kitchenApi";
import { Button, Card, EmptyState, PageHeader, Spinner } from "../components/ui";

type Contact = Awaited<ReturnType<typeof kitchenSupportApi.contact>>;
type Faq = Awaited<ReturnType<typeof kitchenSupportApi.faqs>>[number];

export default function SupportPage() {
  const [contact, setContact] = useState<Contact | null>(null);
  const [faqs, setFaqs] = useState<Faq[]>([]);
  const [openFaq, setOpenFaq] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    // FAQs are a nice-to-have: a failure there must not hide the contact details.
    Promise.allSettled([kitchenSupportApi.contact(), kitchenSupportApi.faqs()]).then(([c, f]) => {
      if (c.status === "fulfilled") {
        setContact(c.value);
        setError(null);
      } else {
        setError(c.reason instanceof ApiError ? c.reason.message : "Could not load support details, please try again");
      }
      if (f.status === "fulfilled" && Array.isArray(f.value)) setFaqs(f.value);
      setIsLoading(false);
    });
  };

  const retry = () => {
    setIsLoading(true);
    load();
  };

  useEffect(() => {
    load();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Spinner className="w-8 h-8 text-[#12865F]" />
      </div>
    );
  }

  const channels = [
    contact?.whatsapp?.url ? { icon: MessageCircle, label: "WhatsApp us", value: contact.whatsapp.number || "Chat on WhatsApp", href: contact.whatsapp.url } : null,
    contact?.phone ? { icon: Phone, label: "Call us", value: contact.phone, href: `tel:${contact.phone.replace(/\s/g, "")}` } : null,
    contact?.email ? { icon: Mail, label: "Email us", value: contact.email, href: `mailto:${contact.email}` } : null,
  ].filter((c): c is NonNullable<typeof c> => c !== null);

  return (
    <div>
      <PageHeader title="Help & support" subtitle="Questions about orders, payouts or your kitchen? We are here." />

      {error && channels.length === 0 ? (
        <Card>
          <EmptyState title="Something went wrong" description={error} action={<Button onClick={retry}>Retry</Button>} />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            {channels.map(({ icon: Icon, label, value, href }) => (
              <a key={label} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">
                <Card className="!p-5 h-full hover:border-[#12865F]/30 transition-colors">
                  <span className="w-11 h-11 rounded-xl bg-[#12865F]/10 text-[#12865F] flex items-center justify-center mb-3">
                    <Icon size={20} />
                  </span>
                  <p className="text-sm font-extrabold text-slate-800">{label}</p>
                  <p className="text-sm text-slate-500 mt-0.5 break-all">{value}</p>
                </Card>
              </a>
            ))}
          </div>
          {contact?.hours ? (
            <p className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-8">
              <Clock3 size={14} /> {contact.hours}
            </p>
          ) : null}

          {faqs.length > 0 ? (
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
        </>
      )}
    </div>
  );
}
