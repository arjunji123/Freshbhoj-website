import Link from "next/link";

/** Orders / Subscriptions switch, like the app's Orders tab toggle. */
export default function OrdersTabs({ active }: { active: "orders" | "subscriptions" }) {
  const tab = (key: "orders" | "subscriptions", href: string, label: string) => (
    <Link
      href={href}
      aria-current={active === key ? "page" : undefined}
      className={`h-10 px-5 rounded-full text-sm font-extrabold inline-flex items-center transition-colors ${active === key ? "bg-[#12865F] text-white" : "text-slate-600 hover:bg-white"}`}
    >
      {label}
    </Link>
  );
  return (
    <nav className="inline-flex gap-1 p-1 rounded-full bg-slate-200/60 mb-6" aria-label="Orders and subscriptions">
      {tab("orders", "/orders", "Orders")}
      {tab("subscriptions", "/subscriptions", "Subscriptions")}
    </nav>
  );
}
