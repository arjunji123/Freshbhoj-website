"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChefHat, ChevronRight, ClipboardList, LogOut, Menu, UserRound, PanelLeftClose, PanelLeftOpen, Search, ShieldCheck, Users, X, type LucideIcon } from "lucide-react";
import BrandLogo from "../../Components/BrandLogo";
import { useAdminAuth } from "../../../lib/admin/AdminAuthProvider";
import { adminGet, type Paged } from "../../../lib/admin/adminApi";
import { ADMIN_NAV, ADMIN_NAV_ITEMS, findNav, isNavActive } from "./adminNav";
import { Popover } from "./Menu";
import { cn } from "./cn";
import { IconButton } from "./Button";

const COLLAPSE_KEY = "fb_admin_sidebar_collapsed";
const collapseListeners = new Set<() => void>();
const subCollapsed = (cb: () => void) => {
  collapseListeners.add(cb);
  return () => collapseListeners.delete(cb);
};
const getCollapsed = () => window.localStorage.getItem(COLLAPSE_KEY) === "1";
function setCollapsed(v: boolean) {
  window.localStorage.setItem(COLLAPSE_KEY, v ? "1" : "0");
  collapseListeners.forEach((l) => l());
}

function envPill(): { label: string; tone: string } {
  const base = process.env.NEXT_PUBLIC_BASE_URL ?? "";
  if (/localhost|127\.0\.0\.1|192\.168\./.test(base)) return { label: "Local", tone: "bg-[#EEF2F0] text-[#4A5A54]" };
  if (/stag|dev|test|preview/i.test(base)) return { label: "Staging", tone: "bg-[#FFF4D9] text-[#8A5A00]" };
  return { label: "Production", tone: "bg-[#E6F6EF] text-[#0C6446]" };
}

function NavList({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can, me } = useAdminAuth();
  // Hide what this role cannot open; sections left empty disappear too. (The API still enforces every permission.)
  const sections = useMemo(() => ADMIN_NAV.map((s) => ({ ...s, items: s.items.filter((i) => can(i.perm)) })).filter((s) => s.items.length > 0), [can]);
  return (
    <nav aria-label="Admin sections" className="adm-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
      {sections.map((section, si) => (
        <div key={si} className={cn(si > 0 && "mt-5")}>
          {section.title &&
            (collapsed ? <div className="mx-2 mb-2 h-px bg-[#E6ECE9]" /> : <div className="mb-1.5 px-2.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#8A9791]">{section.title}</div>)}
          <ul className="space-y-0.5">
            {section.items.map((it) => {
              const active = isNavActive(it.href, pathname);
              const Icon = it.icon;
              return (
                <li key={it.href}>
                  <Link
                    href={it.href}
                    onClick={onNavigate}
                    title={collapsed ? it.label : undefined}
                    aria-current={active ? "page" : undefined}
                    className={cn("group relative flex h-9 items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-semibold transition-colors duration-150", collapsed && "justify-center px-0", active ? "bg-[#E6F6EF] text-[#0C6446]" : "text-[#4A5A54] hover:bg-[#EEF3F1] hover:text-[#0F1F1A]")}
                  >
                    {active && <span className="absolute -left-3 top-2 h-5 w-[3px] rounded-r-full bg-[#12865F]" aria-hidden />}
                    <Icon className={cn("h-[18px] w-[18px] shrink-0", active ? "text-[#12865F]" : "text-[#7B8A84] group-hover:text-[#3D4D47]")} />
                    {!collapsed && <span className="truncate">{it.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  return (
    <Link href="/admin" className={cn("flex h-14 shrink-0 items-center gap-2 px-5", collapsed && "justify-center px-0")} aria-label="FreshBhoj admin home">
      {collapsed ? (
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#12865F] text-[15px] font-extrabold text-white">F</span>
      ) : (
        <>
          <BrandLogo variant="color" className="w-[116px]" />
          <span className="rounded-md bg-[#0C4A38] px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Admin</span>
        </>
      )}
    </Link>
  );
}

interface QuickResult {
  key: string;
  href: string;
  icon: LucideIcon;
  label: string;
  desc: string;
}

function QuickSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [idx, setIdx] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const [entities, setEntities] = useState<QuickResult[]>([]);
  const pages = useMemo<QuickResult[]>(() => {
    const t = q.trim().toLowerCase();
    return t ? ADMIN_NAV_ITEMS.filter((i) => i.label.toLowerCase().includes(t) || i.description.toLowerCase().includes(t)).slice(0, 4).map((i) => ({ key: i.href, href: i.href, icon: i.icon, label: i.label, desc: i.description })) : [];
  }, [q]);
  // Records (kitchens, customers, orders) matching the text, fetched after a short pause. Opens the record's drawer on its list page.
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) return;
    const ctl = new AbortController();
    const timer = setTimeout(async () => {
      const find = <T,>(path: string) => adminGet<Paged<T>>(path, { q: t, limit: 3 }, { signal: ctl.signal }).then((r) => r.items, () => [] as T[]);
      const [k, u, o] = await Promise.all([
        find<{ id: string; name: string; city: string | null; ownerName: string | null }>("/admin/kitchens"),
        find<{ id: string; fullName: string | null; phone: string }>("/admin/users"),
        find<{ id: string; orderNumber: string; status: string }>("/admin/orders"),
      ]);
      if (ctl.signal.aborted) return;
      setEntities([
        ...k.map((x) => ({ key: `k${x.id}`, href: `/admin/kitchens?open=${x.id}`, icon: ChefHat, label: x.name, desc: ["Kitchen", x.city, x.ownerName].filter(Boolean).join(" · ") })),
        ...u.map((x) => ({ key: `u${x.id}`, href: `/admin/users?open=${x.id}`, icon: Users, label: x.fullName || "Unnamed customer", desc: `Customer · ${x.phone}` })),
        ...o.map((x) => ({ key: `o${x.id}`, href: `/admin/orders?open=${x.id}`, icon: ClipboardList, label: x.orderNumber, desc: `Order · ${x.status.replace(/_/g, " ").toLowerCase()}` })),
      ]);
    }, 300);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [q]);
  const results = useMemo(() => [...pages, ...(q.trim().length >= 2 ? entities : [])], [pages, entities, q]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setQ("");
    setEntities([]);
    setOpen(false);
    input.current?.blur();
    router.push(href);
  };

  return (
    <div className="relative hidden w-full max-w-[420px] flex-1 md:block">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8A9791]" />
      <input
        ref={input}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setIdx(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 120)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setIdx((i) => Math.min(results.length - 1, i + 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setIdx((i) => Math.max(0, i - 1));
          }
          else if (e.key === "Enter" && results[idx]) go(results[idx].href);
          else if (e.key === "Escape") {
            setQ("");
            input.current?.blur();
          }
        }}
        role="combobox"
        aria-expanded={open && results.length > 0}
        aria-controls="adm-quick-results"
        aria-label="Search the admin panel"
        placeholder="Search kitchens, customers, orders…"
        className="h-9 w-full rounded-lg border border-[#E6ECE9] bg-[#F6F8F7] pl-9 pr-14 text-[13.5px] placeholder:text-[#9AA7A1] transition focus:border-[#12865F] focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-[#12865F]/15"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#DDE5E1] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#8A9791] lg:block">⌘K</kbd>
      {open && results.length > 0 && (
        <ul id="adm-quick-results" role="listbox" className="adm-pop absolute left-0 right-0 top-11 z-50 overflow-hidden rounded-xl border border-[#E6ECE9] bg-white p-1.5 shadow-[0_12px_40px_rgba(15,31,26,.16)]">
          {results.map((r, i) => (
            <li key={r.key} role="option" aria-selected={i === idx}>
              <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => go(r.href)} onMouseEnter={() => setIdx(i)} className={cn("flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-left", i === idx && "bg-[#F1F5F3]")}>
                <r.icon className="h-4 w-4 text-[#12865F]" />
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-semibold text-[#0F1F1A]">{r.label}</span>
                  <span className="block truncate text-[12px] text-[#6B7A74]">{r.desc}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const ROLE_LABEL: Record<string, string> = { OWNER: "Owner", ADMIN: "Admin", SUPPORT: "Support", FINANCE: "Finance", VIEWER: "Viewer" };

function AccountMenu() {
  const { logout, expiresAt, me } = useAdminAuth();
  const [busy, setBusy] = useState(false);
  const [now] = useState(() => Date.now());
  const left = expiresAt ? Math.max(0, Math.round((expiresAt - now) / 3600000)) : null;
  const name = me?.name ?? "Admin";
  const role = ROLE_LABEL[me?.role ?? ""] ?? "Admin";
  return (
    <Popover
      width={248}
      label="Account menu"
      trigger={({ toggle, ref, props }) => (
        <button ref={ref} type="button" onClick={toggle} {...props} className="flex h-9 items-center gap-2 rounded-lg pl-1 pr-2 transition hover:bg-[#EEF3F1]" aria-label="Account menu">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-[#0C4A38] text-white">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <span className="hidden max-w-[120px] truncate text-[13.5px] font-semibold text-[#0F1F1A] sm:block" data-testid="adm-account-name">{name}</span>
        </button>
      )}
    >
      {(close) => (
        <div>
          <div className="px-2.5 pb-2 pt-1.5">
            <div className="truncate text-[13.5px] font-bold text-[#0F1F1A]">{name}</div>
            <div className="mt-0.5 inline-flex rounded-full bg-[#E6F6EF] px-2 py-0.5 text-[11.5px] font-bold text-[#0C6446]" data-testid="adm-account-role">{role}</div>
            <div className="mt-1 text-[12px] text-[#6B7A74]">{left !== null ? `Session ends in about ${left}h` : "Signed in with access code"}</div>
          </div>
          <div className="my-1 h-px bg-[#EEF2F0]" />
          <Link role="menuitem" href="/admin/account" onClick={close} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium text-[#0F1F1A] hover:bg-[#EEF3F1]">
            <UserRound className="h-4 w-4 text-[#6B7A74]" />
            My account
          </Link>
          <button
            role="menuitem"
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              close();
              await logout();
            }}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13.5px] font-medium text-[#B42323] hover:bg-[#FDECEC]"
          >
            <LogOut className="h-4 w-4" />
            Log out
          </button>
        </div>
      )}
    </Popover>
  );
}

export function NoAccess({ what, role }: { what?: string; role?: string }) {
  return (
    <div className="mx-auto mt-16 max-w-[460px] rounded-2xl border border-[#E6ECE9] bg-white p-8 text-center shadow-[0_1px_2px_rgba(15,31,26,.04)]" role="alert" data-testid="adm-no-access">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#FFF4D9] text-[#8A5A00]"><ShieldCheck className="h-6 w-6" /></span>
      <h1 className="mt-4 text-[18px] font-bold text-[#0F1F1A]">You do not have access to {what ?? "this page"}</h1>
      <p className="mt-1.5 text-[13.5px] text-[#5B6B65]">Your role ({ROLE_LABEL[role ?? ""] ?? "Admin"}) cannot open this section. Ask the owner if you need it.</p>
      <Link href="/admin" className="mt-5 inline-flex h-9 items-center rounded-lg bg-[#12865F] px-4 text-[13.5px] font-semibold text-white hover:bg-[#0F7352]">Back to overview</Link>
    </div>
  );
}

export default function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const collapsed = useSyncExternalStore(subCollapsed, getCollapsed, () => false);
  // Drawer is "open for" the path it was opened on, so navigating closes it without an effect.
  const [drawerFor, setDrawerFor] = useState<string | null>(null);
  const drawerOpen = drawerFor === pathname;
  const { section, item } = findNav(pathname);
  const env = useMemo(() => envPill(), []);
  const { can, me } = useAdminAuth();
  // Direct URL to a page this role cannot open: say so instead of showing a wall of 403 toasts.
  const blocked = !!me && !!item?.perm && !can(item.perm);
  // Until /me answers we do not know the role: hold the page back (no 403 flash for restricted roles). Fail open after 4s.
  const [meWaited, setMeWaited] = useState(false);
  useEffect(() => {
    if (me) return;
    const t = setTimeout(() => setMeWaited(true), 4000);
    return () => clearTimeout(t);
  }, [me]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerFor(null);
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  return (
    <div className="min-h-dvh">
      <a href="#adm-main" className="sr-only z-[300] rounded-lg bg-white px-3 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className={cn("fixed inset-y-0 left-0 z-40 hidden flex-col border-r border-[#E6ECE9] bg-white transition-[width] duration-200 ease-out lg:flex", collapsed ? "w-[68px]" : "w-[248px]")}>
        <SidebarBrand collapsed={collapsed} />
        <NavList collapsed={collapsed} />
        <div className="shrink-0 border-t border-[#EEF2F0] p-3">
          <button type="button" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} className={cn("flex h-9 w-full items-center gap-3 rounded-lg px-2.5 text-[13.5px] font-semibold text-[#6B7A74] transition hover:bg-[#EEF3F1] hover:text-[#0F1F1A]", collapsed && "justify-center px-0")}>
            {collapsed ? <PanelLeftOpen className="h-[18px] w-[18px]" /> : <PanelLeftClose className="h-[18px] w-[18px]" />}
            {!collapsed && "Collapse"}
          </button>
        </div>
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[110] lg:hidden">
          <div className="adm-fade absolute inset-0 bg-[#0B1A15]/45 backdrop-blur-[2px]" onClick={() => setDrawerFor(null)} aria-hidden />
          <aside role="dialog" aria-modal="true" aria-label="Navigation" className="adm-in-left absolute inset-y-0 left-0 flex w-[284px] max-w-[86vw] flex-col bg-white shadow-[12px_0_50px_rgba(15,31,26,.2)]">
            <div className="flex items-center justify-between pr-2">
              <SidebarBrand collapsed={false} />
              <IconButton label="Close menu" onClick={() => setDrawerFor(null)}>
                <X className="h-5 w-5" />
              </IconButton>
            </div>
            <NavList collapsed={false} onNavigate={() => setDrawerFor(null)} />
          </aside>
        </div>
      )}

      <div className={cn("transition-[padding] duration-200 ease-out", collapsed ? "lg:pl-[68px]" : "lg:pl-[248px]")}>
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-[#E6ECE9] bg-white/85 px-3 backdrop-blur-md sm:gap-3 sm:px-5 lg:px-8">
          <IconButton label="Open menu" className="lg:hidden" onClick={() => setDrawerFor(pathname)}>
            <Menu className="h-5 w-5" />
          </IconButton>
          <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13.5px]">
            <Link href="/admin" className="hidden font-semibold text-[#8A9791] transition hover:text-[#0F1F1A] sm:block">
              Admin
            </Link>
            {section?.title && (
              <>
                <ChevronRight className="hidden h-3.5 w-3.5 text-[#B6C2BD] sm:block" />
                <span className="hidden font-semibold text-[#8A9791] md:block">{section.title}</span>
              </>
            )}
            {item && item.href !== "/admin" && (
              <>
                <ChevronRight className="hidden h-3.5 w-3.5 text-[#B6C2BD] md:block" />
                <span className="truncate font-bold text-[#0F1F1A]">{item.label}</span>
              </>
            )}
            {(!item || item.href === "/admin") && <span className="truncate font-bold text-[#0F1F1A] sm:hidden">Overview</span>}
          </nav>
          <div className="flex flex-1 justify-center">
            <QuickSearch />
          </div>
          <span className={cn("hidden shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11.5px] font-bold sm:inline-flex", env.tone)}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {env.label}
          </span>
          <AccountMenu />
        </header>
        <main id="adm-main" className="mx-auto w-full max-w-[1480px] px-3 py-5 sm:px-5 sm:py-6 lg:px-8">
          <div key={pathname} className="adm-rise">
            {!me && !meWaited ? <div className="grid min-h-[40dvh] place-items-center" role="status" aria-label="Loading"><span className="adm-spin h-6 w-6 rounded-full border-2 border-[#12865F]/20 border-t-[#12865F]" /></div> : blocked ? <NoAccess what={item?.label} role={me?.role} /> : children}
          </div>
        </main>
      </div>
    </div>
  );
}
