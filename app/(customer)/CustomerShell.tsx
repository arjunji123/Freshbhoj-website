"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronDown, LogOut, MapPin, Search, ShoppingBag, X, HelpCircle, Gift } from "lucide-react";
import BrandLogo from "../Components/BrandLogo";
import RequireCustomer from "../../lib/RequireCustomer";
import { useCustomerAuth } from "../../lib/CustomerAuthProvider";
import { useCartCount } from "../../lib/useCartCount";
import { useNotificationUnread } from "../../lib/useNotificationUnread";
import { useAuthHint } from "../../lib/useAuthHint";
import { CUSTOMER_NAV, CUSTOMER_ROUTES, isGuestBrowsable, isNavActive } from "../../lib/customerNav";
import { ResumeGate, SignInPrompt } from "./GuestPrompt";
import OptimizedImage from "../Components/OptimizedImage";

/** Nav entries a signed-out visitor sees (the rest need an account). */
const GUEST_NAV_KEYS = ["explore", "feed", "bhoj-fit"];

/** Signed out: no stored session (and none being restored). Hint-based while loading so there is no avatar/buttons flicker. */
function useIsGuest(): boolean {
  const { status } = useCustomerAuth();
  const hint = useAuthHint();
  return status === "anonymous" || (status === "loading" && hint.kind !== "customer");
}

function GuestAuthButtons() {
  const pathname = usePathname();
  const q = pathname && pathname !== "/" ? `?next=${encodeURIComponent(pathname)}` : "";
  return (
    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
      <Link href={`/signin${q}`} className="h-10 px-3.5 sm:px-5 inline-flex items-center rounded-full text-sm font-extrabold text-[#12865F] hover:bg-[#12865F]/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">Sign in</Link>
      <Link href={`/signup${q}`} className="hidden sm:inline-flex h-10 px-5 items-center rounded-full bg-[#12865F] text-white text-sm font-extrabold hover:bg-[#0C6B4A] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">Sign up</Link>
    </div>
  );
}

function initialOf(name: string | null | undefined): string {
  return (name?.trim()[0] ?? "F").toUpperCase();
}

function Avatar({ name, image, size = 36 }: { name: string | null; image: string | null; size?: number }) {
  return image ? (
    <OptimizedImage src={image} alt="" width={size} height={size} className="rounded-full object-cover" style={{ width: size, height: size }} />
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
  // Raw "lat, lng" strings are not a place name: prefer city then.
  const addr = user?.address && !/^\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*$/.test(user.address) ? user.address : null;
  const label = addr || user?.city || null;
  return (
    <Link
      href={CUSTOMER_ROUTES.profile}
      className="group inline-flex items-center gap-2 h-10 min-w-[84px] shrink max-w-[104px] min-[400px]:max-w-[150px] sm:max-w-[220px] xl:max-w-[260px] pl-2.5 pr-3.5 rounded-full bg-[#EEFBF4] text-[#0C4A38] hover:bg-[#dff6ea] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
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
      className="relative w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-slate-600 hover:bg-[#12865F]/10 hover:text-[#12865F] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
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

const MENU_EXTRA = [
  { key: "referral", label: "Referral", href: "/referral", icon: Gift },
  { key: "help", label: "Help", href: "/contact-us", icon: HelpCircle },
];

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

  const items = [
    ...CUSTOMER_NAV.filter((n) => n.key === "profile" || n.key === "favourites" || n.key === "following" || n.key === "wallet"),
    MENU_EXTRA[0],
    CUSTOMER_NAV.find((n) => n.key === "subscriptions")!,
    MENU_EXTRA[1],
  ];

  return (
    <div ref={ref} className="relative hidden lg:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-1.5 h-11 pl-1 pr-2 rounded-full hover:bg-[#12865F]/10 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]"
      >
        <Avatar name={user?.fullName ?? null} image={user?.profileImage ?? null} size={34} />
        <ChevronDown size={15} className={`text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open ? (
        <div role="menu" className="fb-pop absolute right-0 top-[calc(100%+10px)] w-64 rounded-2xl bg-white border border-slate-100 shadow-[0_24px_60px_-20px_rgba(12,74,56,0.35)] p-2 z-50">
          <div className="px-3 py-2.5 border-b border-slate-100 mb-1">
            <p className="font-extrabold text-[#0D1B1E] truncate">{user?.fullName || "Welcome"}</p>
            <p className="text-xs text-slate-500 truncate">{user?.phone}</p>
          </div>
          {items.map((n) => (
            <Link key={n.key} href={n.href} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-700 hover:bg-[#EEFBF4] hover:text-[#12865F] focus-visible:outline-2 focus-visible:outline-[#12865F]">
              <n.icon size={17} /> {n.label}
            </Link>
          ))}
          <div className="border-t border-slate-100 mt-1 pt-1">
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
        </div>
      ) : null}
    </div>
  );
}

function SearchBox({ className = "", autoFocus = false, onDone }: { className?: string; autoFocus?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const id = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    router.push(text ? `${CUSTOMER_ROUTES.search}?q=${encodeURIComponent(text)}` : CUSTOMER_ROUTES.search);
    onDone?.();
  };
  return (
    <form onSubmit={submit} role="search" className={className}>
      <label htmlFor={id} className="sr-only">Search dishes and kitchens</label>
      <div className="flex items-center h-11 rounded-full bg-slate-100/90 border-2 border-transparent focus-within:bg-white focus-within:border-[#12865F] focus-within:ring-4 focus-within:ring-[#12865F]/10 transition-all">
        <Search size={18} className="ml-4 text-slate-400 shrink-0" />
        <input
          id={id}
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search dishes, kitchens, cuisines"
          className="flex-1 min-w-0 bg-transparent px-3 text-sm font-semibold outline-none placeholder:text-slate-400 placeholder:font-medium"
        />
      </div>
    </form>
  );
}

const FOOTER_LINKS = [
  { label: "About", href: "/info" },
  { label: "Contact", href: "/contact-us" },
  { label: "Privacy", href: "/privacy-policy" },
  { label: "Terms", href: "/terms-of-service" },
  { label: "Refund policy", href: "/refund-policy" },
];

function Footer() {
  return (
    <footer className="mt-12 bg-[#0C2E24] text-white/80 pb-32 lg:pb-0">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 grid gap-8 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <BrandLogo variant="white" className="w-[130px]" />
          <p className="mt-3 text-sm text-white/65 max-w-xs leading-relaxed">Fresh home-style food from inspected kitchens, delivered to your door.</p>
        </div>
        <nav aria-label="Company" className="flex flex-wrap md:flex-col gap-x-5 gap-y-2 text-sm font-semibold">
          {FOOTER_LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="hover:text-white transition-colors">{l.label}</Link>
          ))}
        </nav>
        <div>
          <p className="text-sm font-extrabold text-white">Run a kitchen?</p>
          <p className="text-sm text-white/65 mt-1">Reach hungry customers near you.</p>
          <Link href="/signup?as=kitchen" className="inline-flex mt-3 h-10 items-center px-5 rounded-full bg-[#2BBE82] text-[#062A1E] text-sm font-extrabold hover:bg-[#4ad39a] transition-colors">
            Register your kitchen
          </Link>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-4 text-xs text-white/50">&copy; {new Date().getFullYear()} FreshBhoj. All rights reserved.</p>
      </div>
    </footer>
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isGuest = useIsGuest();
  const cartCount = useCartCount();
  const unreadCount = useNotificationUnread();
  const [scrolled, setScrolled] = useState(false);
  const [searchPath, setSearchPath] = useState<string | null>(null);
  const searchOpen = searchPath !== null && searchPath === pathname;
  const setSearchOpen = (v: boolean | ((o: boolean) => boolean)) => setSearchPath((cur) => ((typeof v === "function" ? v(cur !== null && cur === pathname) : v) ? pathname : null));

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 4);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  // Tells floating widgets (the Bhoju chat bubble) to sit above the mobile bottom tab bar.
  useEffect(() => {
    document.body.classList.add("fb-has-tabbar");
    return () => document.body.classList.remove("fb-has-tabbar");
  }, []);

  const showFooter = !(pathname?.startsWith("/feed") || pathname?.startsWith("/checkout"));
  const primary = CUSTOMER_NAV.filter((n) => n.placement === "primary" && (!isGuest || GUEST_NAV_KEYS.includes(n.key)));

  return (
    <div className="min-h-screen bg-[#FAFCFB] text-[#0D1B1E] flex flex-col">
      <a href="#customer-main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:bg-white focus:px-4 focus:py-2 focus:rounded-lg">Skip to content</a>
      <header className={`sticky top-0 z-40 bg-white transition-shadow duration-300 ${scrolled ? "shadow-[0_8px_24px_-12px_rgba(12,74,56,0.22)]" : "border-b border-slate-100"}`}>
        <div className="flex items-center gap-2 sm:gap-3 h-16 lg:h-[72px] px-3 sm:px-6 lg:px-8 max-w-[1536px] mx-auto">
          <Link href={CUSTOMER_ROUTES.home} aria-label="FreshBhoj home" className="shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            <BrandLogo variant="color" className="w-[100px] sm:w-[118px] lg:w-[132px]" />
          </Link>
          {isGuest ? null : <LocationChip />}

          <nav aria-label="Main" className="hidden lg:flex items-center gap-1 ml-2 xl:ml-4">
            {primary.map((item) => {
              const active = isNavActive(pathname, item.href);
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`relative h-10 px-3 xl:px-4 whitespace-nowrap inline-flex items-center rounded-full text-[15px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${
                    active ? "text-[#0C6B4A] bg-[#12865F]/10" : "text-slate-600 hover:text-[#12865F] hover:bg-slate-50"
                  }`}
                >
                  {item.label}
                  <span className={`absolute left-4 right-4 -bottom-[1px] h-[3px] rounded-full bg-[#12865F] origin-center transition-transform duration-300 ${active ? "scale-x-100" : "scale-x-0"}`} />
                </Link>
              );
            })}
          </nav>

          <div className="flex-1" />
          <SearchBox className="hidden md:block lg:hidden xl:block w-full max-w-[220px] 2xl:max-w-[380px]" />
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={searchOpen ? "Close search" : "Search"}
            aria-expanded={searchOpen}
            className="md:hidden lg:inline-flex xl:hidden w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center text-slate-600 hover:bg-[#12865F]/10 hover:text-[#12865F] transition-colors"
          >
            {searchOpen ? <X size={21} /> : <Search size={21} />}
          </button>
          {isGuest ? null : (
            <IconLink href={CUSTOMER_ROUTES.notifications} label="Notifications" count={unreadCount} unit="unread">
              <Bell size={21} />
            </IconLink>
          )}
          <IconLink href={CUSTOMER_ROUTES.cart} label="Cart" count={cartCount}>
            <ShoppingBag size={21} />
          </IconLink>
          {isGuest ? <GuestAuthButtons /> : <ProfileMenu />}
        </div>
        {searchOpen ? (
          <div className="fb-pop md:hidden lg:block xl:hidden border-t border-slate-100 px-3 sm:px-6 lg:px-8 py-2.5 max-w-[1536px] mx-auto">
            <SearchBox autoFocus onDone={() => setSearchOpen(false)} />
          </div>
        ) : null}
      </header>

      <main id="customer-main" className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 lg:pt-8 pb-28 lg:pb-14"><ResumeGate>{children}</ResumeGate></main>
      <SignInPrompt />
      {showFooter ? <Footer /> : null}

      {/* Floating pill tab bar (mobile / tablet) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pointer-events-none" aria-label="Main">
        <ul className={`pointer-events-auto grid ${isGuest ? "grid-cols-4" : "grid-cols-5"} max-w-md mx-auto rounded-full bg-white/95 backdrop-blur-xl border border-slate-200/70 shadow-[0_14px_40px_-12px_rgba(12,74,56,0.4)] p-1.5`}>
          {CUSTOMER_NAV.filter((n) => (isGuest ? ["explore", "feed", "bhoj-fit", "profile"] : ["explore", "feed", "orders", "subscriptions", "profile"]).includes(n.key)).map((item) => {
            const active = isNavActive(pathname, item.href);
            return (
              <li key={item.key}>
                <Link
                  href={isGuest && item.key === "profile" ? "/signin" : item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex flex-col items-center justify-center gap-0.5 h-[52px] rounded-full text-[10.5px] font-bold transition-all duration-300 active:scale-95 focus-visible:outline-2 focus-visible:outline-[#12865F] ${active ? "bg-[#12865F] text-white" : "text-slate-500"}`}
                >
                  <item.icon size={19} strokeWidth={active ? 2.4 : 2} />
                  {isGuest && item.key === "profile" ? "Sign in" : (item.shortLabel ?? item.label)}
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
  const pathname = usePathname();
  return (
    <RequireCustomer allowGuest={isGuestBrowsable(pathname)}>
      <ShellFrame>{children}</ShellFrame>
    </RequireCustomer>
  );
}
