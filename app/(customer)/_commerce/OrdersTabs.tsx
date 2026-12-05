import Link from "next/link";

/** Orders / Subscriptions switch, like the app's Orders tab toggle. */
export default function OrdersTabs({ active }: { active: "orders" | "subscriptions" }) {
  const tab = (key: "orders" | "subscriptions", href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`h-10 px-5 sm:px-6 rounded-full text-sm font-extrabold inline-flex items-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${
        active === key ? "bg-[#12865F] text-white shadow-[0_8px_18px_-10px_rgba(18,134,95,0.8)]" : "text-slate-600 hover:bg-white/70"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav className="inline-flex gap-1 p-1 rounded-full bg-slate-900/[0.05] mb-6" aria-label="Orders and subscriptions">
      {tab("orders", "/orders", "My Orders")}
      {tab("subscriptions", "/subscriptions", "Meal Plans")}
    </nav>
  );
}
