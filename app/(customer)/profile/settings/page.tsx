"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, Gift, ShieldCheck, Sparkles, Store, Tag, Trash2, Truck, MessageCircle, ChefHat, Film, Info } from "lucide-react";
import type { ComponentType } from "react";
import { supportApi } from "../../../../lib/accountApi";
import type { NotificationPreferences } from "../../../../lib/accountTypes";
import { Card, ErrorState, PageHeader, Skeleton, errMsg, useLoad, useToast } from "../../_account/ui";

interface Toggle { key: keyof NotificationPreferences; title: string; subtitle: string; icon: ComponentType<{ size?: number }> }

const SECTIONS: Array<{ title: string; toggles: Toggle[] }> = [
  {
    title: "Delivery & activity",
    toggles: [
      { key: "orderUpdates", title: "Order status", subtitle: "Accepted, preparing, out for delivery", icon: Truck },
      { key: "subscriptionReminders", title: "Meal plan reminders", subtitle: "Renewals, pauses and upcoming deliveries", icon: Bell },
      { key: "reelActivity", title: "Kitchen activity", subtitle: "When a kitchen you follow starts cooking", icon: Film },
      { key: "newKitchens", title: "New kitchens nearby", subtitle: "When we verify a kitchen in your area", icon: ChefHat },
      { key: "whatsappUpdates", title: "WhatsApp updates", subtitle: "Order status on WhatsApp", icon: MessageCircle },
    ],
  },
  {
    title: "Personalization",
    toggles: [
      { key: "dailyAiRecommendations", title: "Daily AI picks", subtitle: "Meals matched to your goals", icon: Sparkles },
      { key: "promotions", title: "Offers and coupons", subtitle: "Deals from FreshBhoj", icon: Tag },
    ],
  },
];

export default function SettingsPage() {
  const prefs = useLoad(() => supportApi.preferences(), []);
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();

  const flip = async (key: keyof NotificationPreferences) => {
    const current = prefs.data;
    if (!current || busy) return;
    const next = !current[key];
    prefs.setData({ ...current, [key]: next });
    setBusy(key);
    try {
      const saved = await supportApi.updatePreferences({ [key]: next });
      prefs.setData(saved);
    } catch (err) {
      prefs.setData(current);
      toast.show(errMsg(err, "Could not save that. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="fb-rise max-w-3xl mx-auto">
      <PageHeader title="Settings" subtitle="Choose what we notify you about, and manage your account." back="/profile" />

      {prefs.error ? <ErrorState message={prefs.error} onRetry={prefs.reload} /> : (
        <div className="flex flex-col gap-6">
          {SECTIONS.map((section) => (
            <section key={section.title} aria-label={section.title}>
              <h2 className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-3 ml-1">{section.title}</h2>
              <Card className="divide-y divide-slate-100 overflow-hidden">
                {section.toggles.map((t) => {
                  const on = prefs.data ? prefs.data[t.key] : false;
                  return (
                    <div key={t.key} className="flex items-center gap-4 px-5 py-4">
                      <span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center shrink-0"><t.icon size={20} /></span>
                      <div className="min-w-0 flex-1">
                        <p id={`pref-${t.key}`} className="font-bold text-[#0D1B1E]">{t.title}</p>
                        <p className="text-sm text-slate-500">{t.subtitle}</p>
                      </div>
                      {prefs.loading ? <Skeleton className="w-12 h-7 !rounded-full" /> : (
                        <button
                          type="button"
                          role="switch"
                          aria-checked={on}
                          aria-labelledby={`pref-${t.key}`}
                          disabled={busy === t.key}
                          onClick={() => void flip(t.key)}
                          className={`relative w-12 h-7 rounded-full transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${on ? "bg-[#12865F]" : "bg-slate-300"}`}
                        >
                          <span className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-5" : ""}`} />
                        </button>
                      )}
                    </div>
                  );
                })}
              </Card>
            </section>
          ))}

          <section aria-label="Privacy and account">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-slate-400 mb-3 ml-1">Privacy & account</h2>
            <Card className="divide-y divide-slate-100 overflow-hidden">
              <Link href="/privacy-policy" className="flex items-center gap-4 px-5 py-4 hover:bg-[#EEFBF4]/60 transition-colors">
                <span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><ShieldCheck size={20} /></span>
                <span className="font-bold text-[#0D1B1E]">Privacy Policy</span>
              </Link>
              <Link href="/terms-of-service" className="flex items-center gap-4 px-5 py-4 hover:bg-[#EEFBF4]/60 transition-colors">
                <span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Info size={20} /></span>
                <span className="font-bold text-[#0D1B1E]">Terms of Service</span>
              </Link>
              <Link href="/signup?as=kitchen" className="flex items-center gap-4 px-5 py-4 hover:bg-[#EEFBF4]/60 transition-colors">
                <span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Store size={20} /></span>
                <span><span className="block font-bold text-[#0D1B1E]">Register your kitchen</span><span className="block text-sm text-slate-500">Cook at home? Sell on FreshBhoj</span></span>
              </Link>
              <Link href="/delete-account" className="flex items-center gap-4 px-5 py-4 hover:bg-red-50 transition-colors">
                <span className="w-11 h-11 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center"><Trash2 size={20} /></span>
                <span><span className="block font-bold text-red-600">Delete account</span><span className="block text-sm text-slate-500">Permanently delete your account and data</span></span>
              </Link>
            </Card>
          </section>
          <p className="text-xs text-slate-400 flex items-center gap-1.5"><Gift size={13} /> Refer a friend from your profile to earn FreshBhoj Coins.</p>
        </div>
      )}
      {toast.node}
    </div>
  );
}
