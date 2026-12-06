"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, CalendarClock, Check, CheckCircle2, CreditCard, Smartphone, Wallet, Zap, Lock, NotebookPen } from "lucide-react";
import { useCart, refreshCart } from "../../../lib/useCartCount";
import { configApi, ordersApi, walletApi } from "../../../lib/commerceApi";
import type { Address, Cart, ConfigPaymentMethod, OrderDetail, PaymentMethod, WalletSummary } from "../../../lib/commerceTypes";
import AddressPicker, { addressLine, addressTitle } from "../_commerce/AddressPicker";
import Bill from "../_commerce/Bill";
import { EmptyState, ErrorState, FoodDot, InlineError, PageTitle, Skeleton, Spinner, Thumb, btnGhost, btnPrimary, card, errMsg, formatDateTime, inr } from "../_commerce/ui";
import { ShoppingBag } from "lucide-react";

type Slot = { type: "NOW" } | { type: "SCHEDULED"; iso: string };

interface Method {
  key: PaymentMethod;
  label: string;
  hint: string;
  Icon: typeof Wallet;
  /** Online methods need a payment gateway SDK, which the website does not have yet. */
  appOnly?: boolean;
}

const METHODS: Method[] = [
  { key: "COD", label: "Cash on Delivery", hint: "Pay when it arrives", Icon: Banknote },
  { key: "WALLET", label: "FreshBhoj Wallet", hint: "Pay from your balance", Icon: Wallet },
  { key: "UPI", label: "UPI", hint: "GPay / PhonePe / Paytm", Icon: Smartphone, appOnly: true },
  { key: "CARD", label: "Cards", hint: "Credit or debit card", Icon: CreditCard, appOnly: true },
];

function buildSlots(prepTimeMins: number) {
  const earliest = new Date(Date.now() + (prepTimeMins + 15) * 60_000);
  earliest.setMinutes(earliest.getMinutes() > 30 ? 60 : 30, 0, 0);
  return Array.from({ length: 8 }).map((_, i) => {
    const d = new Date(earliest.getTime() + i * 30 * 60_000);
    return { iso: d.toISOString(), label: d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }), day: d.toDateString() === new Date().toDateString() ? "Today" : "Tomorrow" };
  });
}

export default function CheckoutPage() {
  const { cart, isLoading, error, refresh } = useCart();
  const [placed, setPlaced] = useState<OrderDetail | null>(null);

  if (placed) return <Success order={placed} />;

  if (isLoading)
    return (
      <div aria-busy="true">
        <PageTitle title="Checkout" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid gap-4"><Skeleton className="h-40" /><Skeleton className="h-32" /><Skeleton className="h-56" /></div>
          <Skeleton className="h-96" />
        </div>
      </div>
    );
  if (error && !cart) return <ErrorState message={error} onRetry={() => void refresh()} />;
  if (!cart || cart.isEmpty)
    return (
      <>
        <PageTitle title="Checkout" />
        <EmptyState icon={<ShoppingBag size={44} strokeWidth={1.6} />} title="Your cart is empty" text="Add a few meals before checking out." href="/explore" cta="Explore meals" />
      </>
    );
  return <Form cart={cart} onPlaced={setPlaced} />;
}

function Form({ cart, onPlaced }: { cart: Cart; onPlaced: (o: OrderDetail) => void }) {
  const [addressId, setAddressId] = useState<string | null>(null);
  const [slot, setSlot] = useState<Slot>({ type: "NOW" });
  const [notes, setNotes] = useState("");
  const [payment, setPayment] = useState<PaymentMethod>("COD");
  const [serverMethods, setServerMethods] = useState<ConfigPaymentMethod[] | null>(null);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    let alive = true;
    configApi.pricing().then((c) => alive && setServerMethods(c.paymentMethods ?? [])).catch(() => alive && setServerMethods([]));
    walletApi.summary().then((w) => alive && setWallet(w)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const prep = cart.kitchen?.prepTimeMins ?? 25;
  const slots = useMemo(() => buildSlots(prep), [prep]);
  const kitchenClosed = cart.kitchen ? !cart.kitchen.isOpenNow : false;

  // Which methods to show: COD always; the rest only when the server lists them as available (same rule as the app).
  const methods = useMemo(() => {
    const avail = new Set((serverMethods ?? []).filter((m) => m.available).map((m) => m.value));
    avail.add("COD");
    return METHODS.filter((m) => avail.has(m.key));
  }, [serverMethods]);

  const total = cart.pricing.totalAmount;
  const walletShort = payment === "WALLET" && wallet !== null && wallet.balanceRs < total;
  const blockers = cart.checkout.blockers;
  const belowMin = cart.pricing.itemsTotal < cart.pricing.minOrderValue;
  const canPlace = cart.checkout.canCheckout && !belowMin && !walletShort && !placing;

  const place = async () => {
    setTouched(true);
    setPlaceError(null);
    if (!addressId) return setPlaceError("Choose a delivery address first.");
    if (kitchenClosed && slot.type === "NOW") return setPlaceError("This kitchen is closed right now. Pick a delivery time instead.");
    setPlacing(true);
    try {
      const order = await ordersApi.place({
        addressId,
        paymentMethod: payment,
        slotType: slot.type,
        scheduledFor: slot.type === "SCHEDULED" ? slot.iso : undefined,
        orderNotes: notes.trim() || undefined,
      });
      void refreshCart();
      onPlaced(order);
    } catch (e) {
      setPlaceError(errMsg(e, "Could not place your order. Please try again."));
      setPlacing(false);
    }
  };

  const [addresses, setAddresses] = useState<Address[]>([]);
  const selectedAddress = addresses.find((a) => a.id === addressId) ?? null;
  const slotDone = slot.type === "NOW" ? !kitchenClosed : true;
  const payDone = !walletShort && (!serverMethods || methods.some((m) => m.key === payment && !m.appOnly));
  const payLabel = METHODS.find((m) => m.key === payment)?.label;

  return (
    <div className="pb-44 lg:pb-8">
      <Link href="/cart" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mt-1">
        <ArrowLeft size={16} /> Back to cart
      </Link>
      <PageTitle title="Checkout" subtitle={cart.kitchen ? `Ordering from ${cart.kitchen.name}` : undefined} />

      <div className="grid gap-6 lg:gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_400px] items-start">
        <div className="grid gap-4 grid-cols-[minmax(0,1fr)]">
          <Step n={1} title="Delivery address" done={Boolean(selectedAddress)} summary={selectedAddress ? `${addressTitle(selectedAddress)} · ${addressLine(selectedAddress)}` : undefined}>
            <AddressPicker value={addressId} onChange={setAddressId} onLoaded={setAddresses} />
            {touched && !addressId ? <InlineError>Choose a delivery address to continue.</InlineError> : null}
          </Step>

          <Step n={2} title="Delivery time" done={slotDone} summary={slot.type === "NOW" ? (kitchenClosed ? undefined : `Deliver now · about ${prep + 15} min`) : `Scheduled · ${formatDateTime(slot.iso)}`}>
            <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Delivery time">
              <Choice selected={slot.type === "NOW"} disabled={kitchenClosed} onClick={() => setSlot({ type: "NOW" })} icon={<Zap size={18} />} title="Deliver now" hint={kitchenClosed ? "Kitchen is closed right now" : `About ${prep + 15} min`} />
              <Choice selected={slot.type === "SCHEDULED"} onClick={() => slot.type === "NOW" && setSlot({ type: "SCHEDULED", iso: slots[0].iso })} icon={<CalendarClock size={18} />} title="Schedule" hint={slot.type === "SCHEDULED" ? `At ${formatDateTime(slot.iso)}` : "Pick a time"} />
            </div>
            {slot.type === "SCHEDULED" ? (
              <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Scheduled time">
                {slots.map((s) => (
                  <button key={s.iso} type="button" role="radio" aria-checked={slot.iso === s.iso} onClick={() => setSlot({ type: "SCHEDULED", iso: s.iso })} className={`h-10 px-4 rounded-full text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${slot.iso === s.iso ? "bg-[#12865F] text-white shadow-[0_8px_16px_-10px_rgba(18,134,95,0.9)]" : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"}`}>
                    {s.day}, {s.label}
                  </button>
                ))}
              </div>
            ) : null}
          </Step>

          <Step n={3} title="Payment" done={payDone && serverMethods !== null} summary={payDone && serverMethods !== null ? payLabel : undefined}>
            {serverMethods === null ? (
              <Skeleton className="h-24" />
            ) : (
              <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Payment method">
                {methods.map((m) => {
                  const hint = m.key === "WALLET" && wallet ? `${inr(wallet.balanceRs)} available` : m.appOnly ? "Available in the FreshBhoj app" : m.hint;
                  return <Choice key={m.key} selected={payment === m.key} disabled={m.appOnly} onClick={() => setPayment(m.key)} icon={<m.Icon size={18} />} title={m.label} hint={hint} />;
                })}
              </div>
            )}
            {methods.some((m) => m.appOnly) ? (
              <p className="mt-3 text-xs text-slate-500 font-medium">UPI and card payments need our payment SDK, which is not on the website yet. Use the FreshBhoj app for those, or pay with your wallet or cash on delivery here.</p>
            ) : null}
            {walletShort ? (
              <p role="alert" className="mt-3 text-sm font-semibold text-red-600">
                Your wallet balance ({inr(wallet?.balanceRs)}) is short of {inr(total)}. <Link href="/wallet" className="underline">Add money</Link> or choose another method.
              </p>
            ) : null}
          </Step>

          <Step n={4} title="Cooking instructions" optional done={notes.trim().length > 0} summary={notes.trim() ? "Note added for the kitchen" : undefined}>
            <div className="flex items-start gap-3">
              <NotebookPen size={18} className="text-slate-400 mt-3 shrink-0" aria-hidden />
              <div className="flex-1">
                <label htmlFor="notes" className="sr-only">Instructions for the kitchen</label>
                <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} rows={2} placeholder="e.g. less spicy, no onion" className="w-full rounded-xl bg-slate-50/70 border border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none focus:bg-white focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 resize-none placeholder:text-slate-300 placeholder:font-medium" />
                <p className="text-xs text-slate-400 text-right mt-1">{notes.length}/300</p>
              </div>
            </div>
          </Step>
        </div>

        <aside className="grid gap-4 grid-cols-[minmax(0,1fr)] lg:sticky lg:top-24" aria-label="Order summary">
          <section className={`${card} p-5 sm:p-6`}>
            <h2 className="font-extrabold text-lg mb-4">Your order</h2>
            <ul className="grid gap-3">
              {cart.items.map((l) => (
                <li key={l.id} className="flex items-center gap-3 text-sm">
                  <Thumb src={l.meal.image} alt="" size={44} />
                  <span className="flex-1 min-w-0">
                    <span className="flex items-center gap-1.5"><FoodDot type={l.meal.foodType} /><span className="truncate font-bold">{l.meal.name}</span></span>
                    <span className="block text-xs font-semibold text-slate-400 mt-0.5">Qty {l.quantity}</span>
                  </span>
                  <span className="font-extrabold tabular-nums">{inr(l.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <Link href="/cart" className="inline-block mt-4 text-sm font-extrabold text-[#12865F] hover:underline">Edit cart, coupon or coins</Link>
          </section>
          <Bill pricing={cart.pricing} couponCode={cart.coupon.code} coinsApplied={cart.coins.applied} />
          {blockers.map((b) => (
            <p key={b} role="alert" className="text-sm font-semibold text-red-600 bg-red-50 rounded-2xl px-4 py-3">{b}</p>
          ))}
          {belowMin ? <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 rounded-2xl px-4 py-3">Minimum order is {inr(cart.pricing.minOrderValue)}. Add {inr(cart.pricing.minOrderValue - cart.pricing.itemsTotal)} more.</p> : null}
          <InlineError>{placeError}</InlineError>
          <div className="hidden lg:block">
            <button type="button" onClick={() => void place()} disabled={!canPlace} className={`${btnPrimary} w-full !h-14 text-base`}>
              {placing ? <Spinner /> : <Lock size={17} />} {placing ? "Placing order…" : `Place order · ${inr(total)}`}
            </button>
          </div>
          <p className="text-xs text-center text-slate-400 font-medium">By placing this order you agree to our <Link href="/terms-of-service" className="underline">terms</Link> and <Link href="/refund-policy" className="underline">refund policy</Link>.</p>
        </aside>
      </div>

      <div data-sticky-cta className="lg:hidden fixed inset-x-3 sm:inset-x-6 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30">
        <div className="mx-auto max-w-2xl flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur p-2.5 pl-3.5 shadow-[0_10px_30px_-8px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.06]">
          <div className="min-w-0 pl-1">
            <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">To pay</p>
            <p className="text-lg font-extrabold tabular-nums leading-tight">{inr(total)}</p>
          </div>
          <button type="button" onClick={() => void place()} disabled={!canPlace} className={`${btnPrimary} flex-1 !h-12`}>
            {placing ? <Spinner /> : <Lock size={16} />} {placing ? "Placing…" : "Place order"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Step({ n, title, optional, done, summary, children }: { n: number; title: string; optional?: boolean; done?: boolean; summary?: string; children: React.ReactNode }) {
  return (
    <section className={`${card} p-4 sm:p-6`} aria-label={title}>
      <div className="flex items-center gap-3 mb-4">
        <span className={`w-8 h-8 rounded-full text-sm font-extrabold flex items-center justify-center shrink-0 transition-colors ${done ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}>
          {done ? <Check size={16} strokeWidth={3} aria-label="Completed" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-baseline gap-2 font-extrabold text-lg leading-tight">
            {title}
            {optional ? <span className="text-xs font-bold text-slate-400">Optional</span> : null}
          </h2>
          {done && summary ? <p className="text-[13px] text-[#12865F] font-semibold truncate mt-0.5">{summary}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

function Choice({ selected, disabled, onClick, icon, title, hint }: { selected: boolean; disabled?: boolean; onClick: () => void; icon: React.ReactNode; title: string; hint: string }) {
  return (
    <button type="button" role="radio" aria-checked={selected} disabled={disabled} onClick={onClick} className={`flex items-center gap-3 text-left rounded-xl p-3.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${selected && !disabled ? "bg-[#EEFBF4] ring-2 ring-[#12865F]" : "bg-white ring-1 ring-slate-200 hover:ring-slate-300"}`}>
      <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${selected && !disabled ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{title}</span>
        <span className="block text-xs font-medium text-slate-500">{hint}</span>
      </span>
      {selected && !disabled ? <Check size={18} className="text-[#12865F] shrink-0" aria-hidden /> : null}
    </button>
  );
}

const CONFETTI = ["#12865F", "#C6F432", "#F5A524", "#7FD8A8", "#0F5A42", "#FFD166"];

function Success({ order }: { order: OrderDetail }) {
  const pending = order.status === "PENDING_PAYMENT";
  const pieces = Array.from({ length: 28 }).map((_, i) => ({
    left: (i * 37) % 100,
    delay: (i % 7) * 0.12,
    dur: 2.4 + (i % 5) * 0.35,
    color: CONFETTI[i % CONFETTI.length],
    rot: (i * 53) % 360,
    w: 6 + (i % 3) * 3,
  }));
  return (
    <div className="relative max-w-xl mx-auto text-center fb-rise pt-4 sm:pt-10 pb-40 lg:pb-12">
      <style>{`
        @keyframes fb-confetti { 0% { transform: translateY(-20px) rotate(0deg); opacity: 0 } 10% { opacity: 1 } 100% { transform: translateY(420px) rotate(var(--r)); opacity: 0 } }
        @keyframes fb-pop { 0% { transform: scale(0.4); opacity: 0 } 60% { transform: scale(1.12); opacity: 1 } 100% { transform: scale(1) } }
        @keyframes fb-ring { 0% { transform: scale(0.8); opacity: 0.6 } 100% { transform: scale(1.7); opacity: 0 } }
        .fb-confetti { animation: fb-confetti var(--d) ease-out var(--dl) both }
        .fb-pop { animation: fb-pop 0.6s cubic-bezier(0.22, 1, 0.36, 1) both }
        .fb-ring { animation: fb-ring 1.8s ease-out 0.4s 2 both }
        @media (prefers-reduced-motion: reduce) { .fb-confetti, .fb-ring { display: none } .fb-pop { animation: none } }
      `}</style>
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[420px] overflow-hidden">
        {pieces.map((p, i) => (
          <span key={i} className="fb-confetti absolute top-0 rounded-[2px]" style={{ left: `${p.left}%`, width: p.w, height: p.w * 1.6, background: p.color, ["--d" as string]: `${p.dur}s`, ["--dl" as string]: `${p.delay}s`, ["--r" as string]: `${p.rot + 540}deg` }} />
        ))}
      </div>
      <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
        <span aria-hidden className="fb-ring absolute inset-0 rounded-full bg-[#12865F]/25" />
        <span className="fb-pop relative w-24 h-24 rounded-full bg-[#12865F] text-white flex items-center justify-center shadow-[0_18px_36px_-12px_rgba(18,134,95,0.7)]">
          <CheckCircle2 size={52} strokeWidth={1.8} />
        </span>
      </div>
      <h1 className="relative mt-6 text-3xl font-extrabold tracking-tight">{pending ? "Order received" : "Order placed!"}</h1>
      <p className="relative mt-2 text-slate-500 font-medium px-4">
        {pending ? "We are waiting for your payment to confirm this order." : `${order.kitchen.name} will confirm your order shortly.`}
      </p>
      <div className={`${card} relative mt-8 p-5 sm:p-6 text-left grid gap-3 text-sm`}>
        <div className="flex justify-between gap-4"><span className="text-slate-500 font-semibold">Order number</span><span className="font-extrabold">{order.orderNumber}</span></div>
        <div className="flex justify-between gap-4"><span className="text-slate-500 font-semibold">Total</span><span className="font-extrabold">{inr(order.totalAmount)}</span></div>
        <div className="flex justify-between gap-4"><span className="text-slate-500 font-semibold">Payment</span><span className="font-extrabold">{order.paymentMethod === "COD" ? "Cash on delivery" : order.paymentMethod === "WALLET" ? "Wallet" : order.paymentMethod}</span></div>
        {order.eta?.rangeLabel ? <div className="flex justify-between gap-4 pt-3 border-t border-dashed border-slate-200"><span className="text-slate-500 font-semibold">Estimated delivery</span><span className="font-extrabold text-[#12865F]">{order.eta.rangeLabel}</span></div> : null}
      </div>
      <div className="relative mt-7 flex flex-col sm:flex-row gap-3 justify-center">
        <Link href={`/orders/${order.id}`} className={btnPrimary}>Track your order</Link>
        <Link href="/explore" className={btnGhost}>Keep browsing</Link>
      </div>
    </div>
  );
}
