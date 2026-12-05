"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell, ChevronRight, Coins, CreditCard, HeartHandshake, Heart, LifeBuoy, LogOut, MapPin, Pencil, Receipt, Settings, Sparkles, UserCheck, Wallet, Gift } from "lucide-react";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";
import { profileApi, referralApi, walletApi } from "../../../lib/accountApi";
import { WHATS_NEW } from "../../../lib/whatsNew";
import { Avatar, Card, GRADIENT, RowLink, Skeleton, formatINR, useLoad } from "../_account/ui";

export default function ProfilePage() {
  const { user, logout } = useCustomerAuth();
  const stats = useLoad(() => profileApi.stats(), []);
  const wallet = useLoad(() => walletApi.summary(), []);
  const referral = useLoad(() => referralApi.me(), []);
  const [out, setOut] = useState(false);

  const circles = [
    { label: "Orders", value: stats.data?.orderCount, href: "/orders", icon: Receipt },
    { label: "Favourites", value: stats.data?.favoriteCount, href: "/favourites", icon: Heart },
    { label: "Addresses", value: stats.data?.addressCount, href: "/profile/addresses", icon: MapPin },
    { label: "Following", value: stats.data?.followingCount, href: "/following", icon: UserCheck },
  ];

  return (
    <div className="fb-rise grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-6 items-start">
      <section aria-label="Your profile" className="rounded-[2rem] text-white p-7 lg:p-9 lg:sticky lg:top-24" style={{ background: GRADIENT }}>
        <div className="flex items-center gap-5">
          <Avatar name={user?.fullName ?? null} image={user?.profileImage ?? null} size={88} />
          <div className="min-w-0">
            <h1 className="text-2xl lg:text-3xl font-extrabold truncate">{user?.fullName || "Welcome"}</h1>
            <p className="text-white/80 font-semibold">{user?.phone}</p>
            {user?.email ? <p className="text-white/70 text-sm truncate">{user.email}</p> : null}
          </div>
        </div>
        <Link href="/profile/edit" className="mt-5 inline-flex items-center gap-2 h-11 px-5 rounded-full bg-white/15 hover:bg-white/25 font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          <Pencil size={16} /> Edit profile
        </Link>
        <div className="grid grid-cols-4 gap-3 mt-8">
          {circles.map((c) => (
            <Link key={c.label} href={c.href} className="group flex flex-col items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rounded-2xl">
              <span className="w-16 h-16 lg:w-[72px] lg:h-[72px] rounded-full bg-white/15 group-hover:bg-white/25 border border-white/25 flex flex-col items-center justify-center transition-colors">
                {stats.loading ? <Skeleton className="w-7 h-5 !bg-white/25 !rounded-md" /> : <span className="text-xl font-extrabold leading-none">{c.value ?? "-"}</span>}
              </span>
              <span className="text-xs font-bold text-white/85 inline-flex items-center gap-1"><c.icon size={12} />{c.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <div className="flex flex-col gap-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <BalanceTile href="/wallet" icon={Wallet} label="Wallet" loading={wallet.loading} value={wallet.data ? formatINR(wallet.data.balanceRs) : "-"} />
          <BalanceTile href="/referral" icon={Coins} label="FreshBhoj Coins" loading={referral.loading} value={referral.data ? String(referral.data.coinsBalance) : "-"} />
        </div>

        <Card className="divide-y divide-slate-100 overflow-hidden">
          <RowLink href="/profile/addresses" icon={MapPin} title="Saved addresses" subtitle="Where we deliver" />
          <RowLink href="/profile/payment-methods" icon={CreditCard} title="Payment methods" subtitle="Cards, UPI IDs and wallet" />
          <RowLink href="/referral" icon={Gift} title="Refer & Earn" subtitle={referral.data ? `${referral.data.coinsBalance} FreshBhoj Coins` : "Invite friends, earn coins"} />
          <RowLink href="/notifications" icon={Bell} title="Notifications" subtitle="Orders, meal plans and wallet" />
          <RowLink href="/my-fit" icon={HeartHandshake} title="Bhoj Fit" subtitle="Your daily targets and fit meals" />
        </Card>

        <Card className="divide-y divide-slate-100 overflow-hidden">
          <RowLink href="/profile/settings" icon={Settings} title="Settings" subtitle="Notifications, privacy and account" />
          <RowLink href="/profile/whats-new" icon={Sparkles} title="What’s New" subtitle={WHATS_NEW[0]?.headline} />
          <RowLink href="/profile/help" icon={LifeBuoy} title="Help & Support" subtitle="Contact us, read the FAQs" />
        </Card>

        <Card className="overflow-hidden">
          <button
            type="button"
            disabled={out}
            onClick={async () => { setOut(true); await logout(); }}
            className="w-full flex items-center gap-4 px-5 py-4 text-left hover:bg-red-50 transition-colors disabled:opacity-60 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-red-500"
          >
            <span className="w-11 h-11 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center"><LogOut size={20} /></span>
            <span className="font-bold text-red-600">{out ? "Signing out…" : "Log out"}</span>
          </button>
        </Card>
      </div>
    </div>
  );
}

function BalanceTile({ href, icon: Icon, label, value, loading }: { href: string; icon: typeof Wallet; label: string; value: string; loading: boolean }) {
  return (
    <Link href={href} className="group rounded-3xl bg-white border border-slate-200/70 p-5 hover:border-[#12865F]/40 hover:shadow-[0_24px_50px_-28px_rgba(12,74,56,0.4)] transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
      <span className="flex items-center justify-between">
        <span className="w-11 h-11 rounded-2xl bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Icon size={20} /></span>
        <ChevronRight size={18} className="text-slate-300 group-hover:text-[#12865F] transition-colors" />
      </span>
      <span className="block text-sm font-bold text-slate-500 mt-4">{label}</span>
      {loading ? <Skeleton className="h-8 w-24 mt-1" /> : <span className="block text-3xl font-extrabold text-[#0C4A38]">{value}</span>}
    </Link>
  );
}
