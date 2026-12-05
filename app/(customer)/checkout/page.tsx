"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, CalendarClock, CheckCircle2, CreditCard, Smartphone, Wallet, Zap, Lock, NotebookPen } from "lucide-react";
import { useCart, refreshCart } from "../../../lib/useCartCount";
import { configApi, ordersApi, walletApi } from "../../../lib/commerceApi";
import type { Cart, ConfigPaymentMethod, OrderDetail, PaymentMethod, WalletSummary } from "../../../lib/commerceTypes";
import AddressPicker from "../_commerce/AddressPicker";
import Bill from "../_commerce/Bill";
import { EmptyState, ErrorState, FoodDot, InlineError, PageTitle, Skeleton, Spinner, btnPrimary, card, errMsg, formatDateTime, inr } from "../_commerce/ui";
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
        <div className="grid gap-6 lg:grid-cols-[1fr_420px]">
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
        <EmptyState icon={<ShoppingBag size={36} />} title="Your cart is empty" text="Add a few meals before checking out." href="/explore" cta="Browse meals" />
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

  return (
    <div>
      <Link href="/cart" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mb-2">
        <ArrowLeft size={16} /> Back to cart
      </Link>
      <PageTitle title="Checkout" subtitle={cart.kitchen ? `Ordering from ${cart.kitchen.name}` : undefined} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px] items-start">
        <div className="grid gap-5">
          <Step n={1} title="Delivery address">
            <AddressPicker value={addressId} onChange={setAddressId} />
            {touched && !addressId ? <InlineError>Choose a delivery address to continue.</InlineError> : null}
          </Step>

          <Step n={2} title="Delivery time">
            <div className="grid sm:grid-cols-2 gap-3" role="radiogroup" aria-label="Delivery time">
              <Choice selected={slot.type === "NOW"} disabled={kitchenClosed} onClick={() => setSlot({ type: "NOW" })} icon={<Zap size={18} />} title="Deliver now" hint={kitchenClosed ? "Kitchen is closed right now" : `About ${prep + 15} min`} />
              <Choice selected={slot.type === "SCHEDULED"} onClick={() => slot.type === "NOW" && setSlot({ type: "SCHEDULED", iso: slots[0].iso })} icon={<CalendarClock size={18} />} title="Schedule" hint={slot.type === "SCHEDULED" ? `At ${formatDateTime(slot.iso)}` : "Pick a time"} />
            </div>
            {slot.type === "SCHEDULED" ? (
              <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Scheduled time">
                {slots.map((s) => (
                  <button key={s.iso} type="button" role="radio" aria-checked={slot.iso === s.iso} onClick={() => setSlot({ type: "SCHEDULED", iso: s.iso })} className={`h-10 px-4 rounded-full border-2 text-sm font-bold ${slot.iso === s.iso ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                    {s.day}, {s.label}
                  </button>
                ))}
              </div>
            ) : null}
          </Step>

          <Step n={3} title="Payment">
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

          <Step n={4} title="Cooking instructions" optional>
            <div className="flex items-start gap-3">
              <NotebookPen size={18} className="text-slate-400 mt-3 shrink-0" />
              <div className="flex-1">
                <label htmlFor="notes" className="sr-only">Instructions for the kitchen</label>
                <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={300} rows={2} placeholder="e.g. less spicy, no onion" className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 resize-none placeholder:text-slate-300 placeholder:font-medium" />
                <p className="text-xs text-slate-400 text-right mt-1">{notes.length}/300</p>
              </div>
            </div>
          </Step>
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-[92px]" aria-label="Order summary">
          <section className={`${card} p-5`}>
            <h2 className="font-extrabold text-lg mb-3">Your order</h2>
            <ul className="grid gap-2.5">
              {cart.items.map((l) => (
                <li key={l.id} className="flex items-center gap-2 text-sm">
                  <FoodDot type={l.meal.foodType} />
                  <span className="font-bold text-[#0C4A38] bg-[#EEFBF4] rounded-lg px-2 py-0.5 text-xs">{l.quantity}×</span>
                  <span className="flex-1 min-w-0 truncate font-semibold">{l.meal.name}</span>
                  <span className="font-extrabold tabular-nums">{inr(l.lineTotal)}</span>
                </li>
              ))}
            </ul>
            <Link href="/cart" className="inline-block mt-3 text-sm font-extrabold text-[#12865F] hover:underline">Edit cart, coupon or coins</Link>
          </section>
          <Bill pricing={cart.pricing} couponCode={cart.coupon.code} coinsApplied={cart.coins.applied} />
          {blockers.map((b) => (
            <p key={b} role="alert" className="text-sm font-semibold text-red-600 bg-red-50 rounded-2xl px-4 py-3">{b}</p>
          ))}
          {belowMin ? <p role="alert" className="text-sm font-semibold text-red-600 bg-red-50 rounded-2xl px-4 py-3">Minimum order is {inr(cart.pricing.minOrderValue)}. Add {inr(cart.pricing.minOrderValue - cart.pricing.itemsTotal)} more.</p> : null}
          <InlineError>{placeError}</InlineError>
          <button type="button" onClick={() => void place()} disabled={!canPlace} className={`${btnPrimary} w-full !h-14 text-base`}>
            {placing ? <Spinner /> : <Lock size={17} />} {placing ? "Placing order…" : `Place order · ${inr(total)}`}
          </button>
          <p className="text-xs text-center text-slate-400 font-medium">By placing this order you agree to our <Link href="/terms-of-service" className="underline">terms</Link> and <Link href="/refund-policy" className="underline">refund policy</Link>.</p>
        </aside>
      </div>
    </div>
  );
}

function Step({ n, title, optional, children }: { n: number; title: string; optional?: boolean; children: React.ReactNode }) {
  return (
    <section className={`${card} p-5 lg:p-6`} aria-label={title}>
      <h2 className="flex items-center gap-3 font-extrabold text-lg mb-4">
        <span className="w-8 h-8 rounded-full bg-[#12865F] text-white text-sm flex items-center justify-center">{n}</span>
        {title}
        {optional ? <span className="text-xs font-bold text-slate-400">Optional</span> : null}
      </h2>
      {children}
    </section>
  );
}

function Choice({ selected, disabled, onClick, icon, title, hint }: { selected: boolean; disabled?: boolean; onClick: () => void; icon: React.ReactNode; title: string; hint: string }) {
  return (
    <button type="button" role="radio" aria-checked={selected} disabled={disabled} onClick={onClick} className={`flex items-center gap-3 text-left rounded-2xl border-2 p-4 transition-all disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${selected ? "border-[#12865F] bg-[#EEFBF4]" : "border-slate-200 bg-white hover:border-slate-300"}`}>
      <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${selected ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-500"}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block font-extrabold">{title}</span>
        <span className="block text-xs font-medium text-slate-500">{hint}</span>
      </span>
    </button>
  );
}

function Success({ order }: { order: OrderDetail }) {
  const pending = order.status === "PENDING_PAYMENT";
  return (
    <div className="max-w-xl mx-auto text-center fb-rise">
      <div className={`${card} p-8 lg:p-12`}>
        <div className="mx-auto w-20 h-20 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center">
          <CheckCircle2 size={44} />
        </div>
        <h1 className="mt-5 text-2xl lg:text-3xl font-extrabold">{pending ? "Order received" : "Order placed!"}</h1>
        <p className="mt-2 text-slate-500 font-medium">
          {pending ? "We are waiting for your payment to confirm this order." : `${order.kitchen.name} will confirm your order shortly.`}
        </p>
        <div className="mt-6 rounded-2xl bg-slate-50 p-4 text-left grid gap-1.5 text-sm">
          <div className="flex justify-between"><span className="text-slate-500 font-semibold">Order number</span><span className="font-extrabold">{order.orderNumber}</span></div>
          <div className="flex justify-between"><span className="text-slate-500 font-semibold">Total</span><span className="font-extrabold">{inr(order.totalAmount)}</span></div>
          <div className="flex justify-between"><span className="text-slate-500 font-semibold">Payment</span><span className="font-extrabold">{order.paymentMethod === "COD" ? "Cash on delivery" : order.paymentMethod === "WALLET" ? "Wallet" : order.paymentMethod}</span></div>
          {order.eta?.rangeLabel ? <div className="flex justify-between"><span className="text-slate-500 font-semibold">Estimated delivery</span><span className="font-extrabold">{order.eta.rangeLabel}</span></div> : null}
        </div>
        <div className="mt-7 flex flex-col sm:flex-row gap-3 justify-center">
          <Link href={`/orders/${order.id}`} className={btnPrimary}>Track your order</Link>
          <Link href="/explore" className="inline-flex items-center justify-center h-12 px-6 rounded-full border-2 border-slate-200 font-bold text-slate-700 hover:border-[#12865F] hover:text-[#12865F]">Keep browsing</Link>
        </div>
      </div>
    </div>
  );
}
