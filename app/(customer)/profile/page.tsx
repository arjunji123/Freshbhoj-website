"use client";

import Link from "next/link";
import { useState } from "react";
import type { ComponentType, ReactNode } from "react";
import { Bell, ChevronRight, CreditCard, Gift, Heart, HeartHandshake, LifeBuoy, LogOut, MapPin, Pencil, Receipt, Repeat, Settings, ShieldCheck, Sparkles, UserCheck, Wallet, Coins, RotateCcw, Trash2, ScrollText } from "lucide-react";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";
import { profileApi, referralApi, walletApi } from "../../../lib/accountApi";
import { WHATS_NEW } from "../../../lib/whatsNew";
import { Avatar, Card, RowLink, Skeleton, formatINR, useLoad } from "../_account/ui";

type Row = { href: string; icon: ComponentType<{ size?: number; className?: string }>; title: string; subtitle?: string };

function Group({ title, rows }: { title: string; rows: Row[] }) {
  return (
    <section aria-label={title}>
      <h2 className="px-1 mb-2 text-sm font-bold text-slate-500">{title}</h2>
      <Card className="divide-y divide-slate-100/80 overflow-hidden">
        {rows.map((r) => <RowLink key={r.href + r.title} {...r} />)}
      </Card>
    </section>
  );
}

export default function ProfilePage() {
  const { user, logout } = useCustomerAuth();
  const stats = useLoad(() => profileApi.stats(), []);
  const wallet = useLoad(() => walletApi.summary(), []);
  const referral = useLoad(() => referralApi.me(), []);
  const [out, setOut] = useState(false);

  const quick = [
    { label: "Orders", value: stats.data?.orderCount, href: "/orders", icon: Receipt },
    { label: "Favourites", value: stats.data?.favoriteCount, href: "/favourites", icon: Heart },
    { label: "Addresses", value: stats.data?.addressCount, href: "/profile/addresses", icon: MapPin },
    { label: "Following", value: stats.data?.followingCount, href: "/following", icon: UserCheck },
  ];

  const account: Row[] = [
    { href: "/profile/edit", icon: Pencil, title: "Edit profile", subtitle: "Name, email and photo" },
    { href: "/profile/addresses", icon: MapPin, title: "Saved addresses", subtitle: "Where we deliver" },
    { href: "/profile/payment-methods", icon: CreditCard, title: "Payment methods", subtitle: "Cards, UPI IDs and wallet" },
    { href: "/profile/settings", icon: Settings, title: "Settings", subtitle: "Notifications, privacy and account" },
  ];
  const activity: Row[] = [
    { href: "/orders", icon: Receipt, title: "Orders", subtitle: "Track and reorder" },
    { href: "/subscriptions", icon: Repeat, title: "Meal plans", subtitle: "Your subscriptions" },
    { href: "/my-fit", icon: HeartHandshake, title: "Bhoj Fit", subtitle: "Your daily targets and fit meals" },
    { href: "/notifications", icon: Bell, title: "Notifications", subtitle: "Orders, meal plans and wallet" },
    { href: "/referral", icon: Gift, title: "Refer & Earn", subtitle: referral.data ? `${referral.data.coinsBalance} FreshBhoj Coins` : "Invite friends, earn coins" },
  ];
  const help: Row[] = [
    { href: "/profile/help", icon: LifeBuoy, title: "Help & Support", subtitle: "Contact us, read the FAQs" },
    { href: "/profile/whats-new", icon: Sparkles, title: "What’s New", subtitle: WHATS_NEW[0]?.headline },
  ];
  const legal: Row[] = [
    { href: "/terms-of-service", icon: ScrollText, title: "Terms of Service" },
    { href: "/privacy-policy", icon: ShieldCheck, title: "Privacy Policy" },
    { href: "/refund-policy", icon: RotateCcw, title: "Refund Policy" },
    { href: "/delete-account", icon: Trash2, title: "Delete account" },
  ];

  return (
    <div className="fb-rise max-w-5xl mx-auto">
      {/* Header */}
      <section aria-label="Your profile" className="relative overflow-hidden rounded-3xl text-white px-5 py-6 sm:px-8 sm:py-8" style={{ background: "linear-gradient(135deg,#2BBE82 0%,#12865F 55%,#0C5A42 100%)" }}>
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 w-64 h-64 rounded-full bg-white/10" />
        <span aria-hidden className="pointer-events-none absolute right-24 -bottom-24 w-56 h-56 rounded-full bg-white/[0.07]" />
        <div className="relative flex items-center gap-4 sm:gap-6">
          <span className="shrink-0 rounded-full ring-4 ring-white/30 overflow-hidden"><Avatar name={user?.fullName ?? null} image={user?.profileImage ?? null} size={80} /></span>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-3xl font-extrabold tracking-tight truncate">{user?.fullName || "Welcome"}</h1>
            <p className="text-white/85 font-medium text-sm sm:text-base truncate">{user?.phone}{user?.email ? ` · ${user.email}` : ""}</p>
            <Link href="/profile/edit" className="mt-3 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-white text-[#0C4A38] text-sm font-bold hover:bg-[#EEFBF4] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
              <Pencil size={14} /> Edit profile
            </Link>
          </div>
        </div>
        <ul className="relative mt-6 grid grid-cols-4 rounded-2xl bg-white/12 backdrop-blur-sm divide-x divide-white/15">
          {quick.map((c) => (
            <li key={c.label}>
              <Link href={c.href} className="flex flex-col items-center py-3 hover:bg-white/10 transition-colors first:rounded-l-2xl last:rounded-r-2xl focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-white">
                {stats.loading ? <Skeleton className="w-6 h-5 !bg-white/25 !rounded-md" /> : <span className="text-lg sm:text-xl font-extrabold leading-tight">{c.value ?? "-"}</span>}
                <span className="text-[11px] sm:text-xs font-semibold text-white/85 mt-0.5">{c.label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Wallet + coins */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 mt-4 sm:mt-5">
        <Balance href="/wallet" icon={Wallet} label="Wallet balance" loading={wallet.loading} value={wallet.data ? formatINR(wallet.data.balanceRs) : "-"} />
        <Balance href="/referral" icon={Coins} label="FreshBhoj Coins" tone="gold" loading={referral.loading} value={referral.data ? String(referral.data.coinsBalance) : "-"} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6 mt-7 items-start">
        <div className="flex flex-col gap-6">
          <Group title="Account" rows={account} />
          <Group title="Help" rows={help} />
        </div>
        <div className="flex flex-col gap-6">
          <Group title="Activity" rows={activity} />
          <Group title="Legal" rows={legal} />
        </div>
      </div>

      <div className="mt-6 flex justify-center">
        <button
          type="button"
          disabled={out}
          onClick={async () => { setOut(true); await logout(); }}
          className="inline-flex items-center justify-center gap-2 h-12 w-full sm:w-auto sm:px-10 rounded-full bg-white text-red-600 font-bold shadow-[0_1px_2px_rgba(16,42,32,0.05)] ring-1 ring-red-100 hover:bg-red-50 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-500"
        >
          <LogOut size={18} /> {out ? "Signing out…" : "Log out"}
        </button>
      </div>
    </div>
  );
}

function Balance({ href, icon: Icon, label, value, loading, tone }: { href: string; icon: typeof Wallet; label: string; value: string; loading: boolean; tone?: "gold" }): ReactNode {
  return (
    <Link href={href} className="group flex items-center gap-3 sm:gap-4 rounded-2xl bg-white p-4 sm:p-5 shadow-[0_1px_2px_rgba(16,42,32,0.05),0_10px_30px_-14px_rgba(16,42,32,0.14)] ring-1 ring-slate-900/[0.04] hover:ring-[#12865F]/40 transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
      <span className={`hidden min-[400px]:flex w-11 h-11 rounded-xl items-center justify-center shrink-0 ${tone === "gold" ? "bg-[#FFF6D6] text-[#B88400]" : "bg-[#EEFBF4] text-[#12865F]"}`}><Icon size={20} /></span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs sm:text-sm font-semibold text-slate-500 truncate">{label}</span>
        {loading ? <Skeleton className="h-7 w-20 mt-1" /> : <span className="block text-xl sm:text-2xl font-extrabold text-[#0C4A38] leading-tight">{value}</span>}
      </span>
      <ChevronRight size={18} className="text-slate-300 group-hover:text-[#12865F] transition-colors shrink-0" />
    </Link>
  );
}
