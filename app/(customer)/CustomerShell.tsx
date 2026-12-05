"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, LogOut, MapPin, Search, ShoppingBag } from "lucide-react";
import BrandLogo from "../Components/BrandLogo";
import RequireCustomer from "../../lib/RequireCustomer";
import { useCustomerAuth } from "../../lib/CustomerAuthProvider";
import { useCartCount } from "../../lib/useCartCount";
import { useNotificationUnread } from "../../lib/useNotificationUnread";
import { CUSTOMER_NAV, CUSTOMER_ROUTES, isNavActive } from "../../lib/customerNav";

function initialOf(name: string | null | undefined): string {
  return (name?.trim()[0] ?? "F").toUpperCase();
}

function Avatar({ name, image, size = 36 }: { name: string | null; image: string | null; size?: number }) {
  return image ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      className="rounded-full flex items-center justify-center text-white font-extrabold"
      style={{ width: size, height: size, fontSize: size * 0.42, background: "linear-gradient(135deg,#2BBE82,#0C4A38)" }}
      aria-hidden
    >
      {initialOf(name)}
    </span>
  );
}

function LocationChip() {
  const { user } = useCustomerAuth();
  const label = user?.address || user?.city || null;
  return (
    <Link
      href={CUSTOMER_ROUTES.profile}
      className="group inline-flex items-center gap-2 h-11 max-w-[220px] sm:max-w-[300px] pl-3 pr-4 rounded-full bg-[#EEFBF4] text-[#0C4A38] hover:bg-[#dff6ea] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
      aria-label={label ? `Delivery location: ${label}. Change` : "Set your delivery location"}
    >
      <MapPin size={17} className="shrink-0 text-[#12865F]" />
      <span className="truncate text-sm font-bold">{label ?? "Set delivery location"}</span>
    </Link>
  );
}

function IconLink({ href, label, count, unit = "items", children }: { href: string; label: string; count?: number; unit?: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-label={count ? `${label}, ${count} ${unit}` : label}
      className="relative w-11 h-11 rounded-full flex items-center justify-center text-slate-600 hover:bg-[#12865F]/10 hover:text-[#12865F] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
    >
      {children}
      {count ? (
        <span className="absolute -top-0.5 -right-0.5 min-w-[20px] h-5 px-1 rounded-full bg-[#FFC21A] text-[#0D1B1E] text-[11px] font-extrabold flex items-center justify-center">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}

function ProfileMenu() {
  const { user, logout } = useCustomerAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="flex items-center gap-1.5 h-11 pl-1 pr-2 rounded-full hover:bg-[#12865F]/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
      >
        <Avatar name={user?.fullName ?? null} image={user?.profileImage ?? null} />
        <ChevronDown size={15} className={`hidden sm:block text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div role="menu" className="fb-rise absolute right-0 top-[calc(100%+8px)] w-64 rounded-2xl bg-white border border-slate-200 shadow-[0_24px_60px_-20px_rgba(12,74,56,0.35)] p-2 z-50">
          <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
            <p className="font-extrabold text-[#0D1B1E] truncate">{user?.fullName || "Welcome"}</p>
            <p className="text-xs text-slate-500 truncate">{user?.phone}</p>
          </div>
          {CUSTOMER_NAV.filter((n) => ["profile", "orders", "subscriptions", "wallet", "favourites"].includes(n.key)).map((n) => (
            <Link key={n.key} href={n.href} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-[#EEFBF4] hover:text-[#12865F]">
              <n.icon size={17} /> {n.label}
            </Link>
          ))}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              void logout();
            }}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50"
          >
            <LogOut size={17} /> Sign out
          </button>
        </div>
      ) : null}
    </div>
  );
}

function SearchBox({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    router.push(text ? `${CUSTOMER_ROUTES.search}?q=${encodeURIComponent(text)}` : CUSTOMER_ROUTES.search);
  };
  return (
    <form onSubmit={submit} role="search" className={className}>
      <label htmlFor="customer-search" className="sr-only">Search dishes and kitchens</label>
      <div className="flex items-center h-11 rounded-full bg-slate-100 border-2 border-transparent focus-within:bg-white focus-within:border-[#12865F] focus-within:ring-4 focus-within:ring-[#12865F]/10 transition-all">
        <Search size={18} className="ml-4 text-slate-400 shrink-0" />
        <input
          id="customer-search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search dishes, kitchens, cuisines"
          className="flex-1 min-w-0 bg-transparent px-3 text-sm font-semibold outline-none placeholder:text-slate-400 placeholder:font-medium"
        />
      </div>
    </form>
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const cartCount = useCartCount();
  const unreadCount = useNotificationUnread();

  return (
    <div className="min-h-screen bg-[#F3F8F8] text-[#0D1B1E]">
      {/* Sidebar (desktop) */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-[264px] flex-col bg-white border-r border-slate-200/80 px-4 py-6 z-30" aria-label="Sidebar">
        <Link href={CUSTOMER_ROUTES.home} aria-label="FreshBhoj home" className="px-3 mb-8">
          <BrandLogo variant="color" className="w-[150px]" />
        </Link>
        <nav className="flex flex-col gap-1" aria-label="Main">
          {CUSTOMER_NAV.map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 h-12 px-3.5 rounded-2xl text-[15px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${
                  active ? "bg-[#12865F] text-white shadow-[0_12px_24px_-12px_rgba(18,134,95,0.7)]" : "text-slate-600 hover:bg-[#EEFBF4] hover:text-[#12865F]"
                }`}
              >
                <item.icon size={item.key === "bhoj-fit" ? 22 : 20} className="shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto rounded-2xl bg-[linear-gradient(160deg,#2BBE82,#12865F_55%,#0C4A38)] text-white p-4">
          <p className="font-extrabold leading-snug">Eat fresh, eat verified.</p>
          <p className="text-xs text-white/80 mt-1">Every kitchen on FreshBhoj is inspected in person.</p>
        </div>
      </aside>

      <div className="lg:pl-[264px] flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-20 bg-white/85 backdrop-blur-xl border-b border-slate-200/70">
          <div className="flex items-center gap-2 sm:gap-3 h-[68px] px-3 sm:px-5 lg:px-8 max-w-[1700px] mx-auto">
            <Link href={CUSTOMER_ROUTES.home} aria-label="FreshBhoj home" className="lg:hidden shrink-0">
              <BrandLogo variant="color" className="w-[104px] sm:w-[124px]" />
            </Link>
            <LocationChip />
            <SearchBox className="hidden md:block flex-1 max-w-2xl mx-auto" />
            <div className="flex-1 md:hidden" />
            <IconLink href={CUSTOMER_ROUTES.notifications} label="Notifications" count={unreadCount} unit="unread">
              <Bell size={21} />
            </IconLink>
            <IconLink href={CUSTOMER_ROUTES.cart} label="Cart" count={cartCount}>
              <ShoppingBag size={21} />
            </IconLink>
            <ProfileMenu />
          </div>
          <div className="md:hidden px-3 sm:px-5 pb-3">
            <SearchBox />
          </div>
        </header>

        <main id="customer-main" className="flex-1 w-full max-w-[1700px] mx-auto px-3 sm:px-5 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-10">{children}</main>
      </div>

      {/* Bottom tab bar (mobile / tablet) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-xl border-t border-slate-200 pb-[env(safe-area-inset-bottom)]" aria-label="Main">
        <ul className="grid grid-flow-col auto-cols-fr max-w-xl mx-auto">
          {CUSTOMER_NAV.filter((n) => n.mobileTab).map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center justify-center gap-1 h-16 text-[11px] font-bold transition-colors ${active ? "text-[#12865F]" : "text-slate-400"}`}
                >
                  <span className={`w-12 h-7 rounded-full flex items-center justify-center transition-colors ${active ? "bg-[#12865F]/12" : ""}`}>
                    <item.icon size={20} strokeWidth={active ? 2.5 : 2} />
                  </span>
                  {item.shortLabel ?? item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

export default function CustomerShell({ children }: { children: React.ReactNode }) {
  return (
    <RequireCustomer>
      <ShellFrame>{children}</ShellFrame>
    </RequireCustomer>
  );
}
