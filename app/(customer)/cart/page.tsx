"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, AlertCircle, BadgeCheck, BadgePercent, ChevronDown, ChevronRight, Clock, Coins, Minus, Plus, ShoppingBag, Tag, Trash2 } from "lucide-react";
import { useCart } from "../../../lib/useCartCount";
import { useCustomerAuth } from "../../../lib/CustomerAuthProvider";
import { couponsApi } from "../../../lib/commerceApi";
import type { Cart, CartLine, Coupon } from "../../../lib/commerceTypes";
import { cartNutrition, cartVerdict, readStoredTargets, type FitTargets } from "../../../lib/fitCart";
import Bill from "../_commerce/Bill";
import { EmptyState, ErrorState, FoodDot, InlineError, Modal, PageTitle, Skeleton, Spinner, Thumb, btnGhost, btnPrimary, card, errMsg, inputCls, inr } from "../_commerce/ui";

const MAX_QTY = 20;

export default function CartPage() {
  const { cart, isLoading, error, refresh, setQuantity, clear } = useCart();
  const guest = useCustomerAuth().status === "anonymous";
  const [busy, setBusy] = useState<string | null>(null);
  const [lineError, setLineError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const changeQty = async (line: CartLine, qty: number) => {
    setBusy(line.id);
    setLineError(null);
    try {
      await setQuantity(line.id, qty);
    } catch (e) {
      setLineError(errMsg(e));
    } finally {
      setBusy(null);
    }
  };

  const doClear = async () => {
    setClearing(true);
    try {
      await clear();
      setConfirmClear(false);
    } catch (e) {
      setLineError(errMsg(e));
      setConfirmClear(false);
    } finally {
      setClearing(false);
    }
  };

  if (isLoading)
    return (
      <div aria-busy="true">
        <PageTitle title="Your cart" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid gap-4">
            <Skeleton className="h-20" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
          <Skeleton className="h-80" />
        </div>
      </div>
    );

  if (error && !cart) return <ErrorState message={error} onRetry={() => void refresh()} />;

  if (!cart || cart.isEmpty)
    return (
      <>
        <PageTitle title="Your cart" />
        <EmptyState
          icon={<ShoppingBag size={44} strokeWidth={1.6} />}
          title="Your cart is empty"
          text="Good food is waiting. Fresh, macro-counted meals from verified kitchens near you are a tap away."
          href="/explore"
          cta="Explore meals"
          secondary={{ href: "/orders", label: "Order again" }}
        />
      </>
    );

  return (
    <div className="pb-40 lg:pb-8">
      <PageTitle
        title="Your cart"
        subtitle={`${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"}${cart.kitchen ? ` from ${cart.kitchen.name}` : ""}`}
        right={
          <button type="button" onClick={() => setConfirmClear(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-bold text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors">
            <Trash2 size={16} /> <span className="max-sm:sr-only">Empty cart</span>
          </button>
        }
      />

      <div className="grid gap-6 lg:gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_400px] items-start">
        <div className="grid gap-4">
          <section className={`${card} overflow-hidden`} aria-label="Items in your cart">
            {cart.kitchen ? (
              <div className="flex items-center gap-3.5 p-4 sm:p-5 bg-gradient-to-r from-[#F2FBF6] to-white">
                <Thumb src={cart.kitchen.logoUrl} size={52} round="rounded-full" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-extrabold text-[17px] leading-tight">
                    <span className="truncate">{cart.kitchen.name}</span>
                    {cart.kitchen.isVerified ? <BadgeCheck size={17} className="text-[#12865F] shrink-0" aria-label="Verified kitchen" /> : null}
                  </p>
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500 font-medium">
                    <Clock size={14} aria-hidden className="shrink-0" /> <span>About {cart.kitchen.prepTimeMins + 15} min</span>
                    {!cart.kitchen.isOpenNow ? <span className="ml-1.5 text-[11px] font-extrabold bg-amber-50 text-amber-700 rounded-full px-2.5 py-0.5 shrink-0">Closed now</span> : null}
                  </p>
                </div>
              </div>
            ) : null}

            <ul className="divide-y divide-slate-100 px-4 sm:px-5">
              {cart.items.map((line) => (
                <CartRow key={line.id} line={line} busy={busy === line.id} onChange={(q) => void changeQty(line, q)} />
              ))}
            </ul>
            <div className="px-4 sm:px-5 py-4 border-t border-slate-100">
              <Link href={cart.kitchen ? `/k/${cart.kitchen.slug}` : "/explore"} className="inline-flex items-center gap-1.5 text-sm font-extrabold text-[#12865F] hover:underline">
                <Plus size={16} /> Add more items
              </Link>
            </div>
          </section>
          <InlineError>{lineError}</InlineError>
          <CartNutritionCard cart={cart} />
          {cart.kitchen && !cart.kitchen.isOpenNow ? (
            <p className="rounded-2xl bg-amber-50 text-amber-800 text-sm font-semibold p-4">
              {cart.kitchen.name} isn&apos;t taking orders right now. You can schedule your order for later at checkout once they open.
            </p>
          ) : null}
        </div>

        <aside className="grid gap-4 lg:sticky lg:top-24" aria-label="Order summary">
          {guest ? <GuestSignInCard /> : <OffersCard cart={cart} />}
          <Bill pricing={cart.pricing} couponCode={cart.coupon.code} coinsApplied={cart.coins.applied} />
          <Blockers cart={cart} />
          <CheckoutButton cart={cart} guest={guest} />
        </aside>
      </div>

      <MobileCheckoutBar cart={cart} guest={guest} />

      <Modal open={confirmClear} onClose={() => setConfirmClear(false)} title="Empty your cart?">
        <p className="text-slate-600">This removes every item from your cart.</p>
        <div className="flex justify-end gap-3 mt-6">
          <button type="button" className={btnGhost} onClick={() => setConfirmClear(false)}>Keep items</button>
          <button type="button" disabled={clearing} onClick={() => void doClear()} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-60">
            {clearing ? <Spinner /> : null} Empty cart
          </button>
        </div>
      </Modal>
    </div>
  );
}

function CartRow({ line, busy, onChange }: { line: CartLine; busy: boolean; onChange: (q: number) => void }) {
  const unavailable = !line.meal.isAvailable;
  return (
    <li className={`flex gap-3.5 sm:gap-4 py-4 sm:py-5 ${unavailable ? "opacity-70" : ""}`}>
      <div className="w-[84px] h-[84px] sm:w-[104px] sm:h-[104px] shrink-0 [&>*]:!w-full [&>*]:!h-full">
        <Thumb src={line.meal.image} alt={line.meal.name} size={104} round="rounded-2xl" />
      </div>
      <div className="min-w-0 flex-1 flex flex-col">
        <div className="flex items-start gap-2">
          <span className="mt-0.5"><FoodDot type={line.meal.foodType} /></span>
          <p className="font-extrabold leading-snug text-[15px] sm:text-base">{line.meal.name}</p>
        </div>
        {line.customizations.length ? (
          <p className="text-[13px] text-slate-500 font-medium mt-1">
            {line.customizations.map((c) => (c.priceDelta ? `${c.name} (+${inr(c.priceDelta)})` : c.name)).join(", ")}
          </p>
        ) : null}
        {line.specialInstructions ? <p className="text-xs text-slate-400 italic mt-1">&ldquo;{line.specialInstructions}&rdquo;</p> : null}
        {unavailable ? <p className="text-sm font-bold text-red-600 mt-1">No longer available. Remove it to continue.</p> : null}
        <div className="flex items-center justify-between gap-3 mt-auto pt-3">
          <div className="inline-flex items-center h-9 sm:h-10 rounded-full bg-[#EEFBF4] ring-1 ring-[#12865F]/25" role="group" aria-label={`Quantity of ${line.meal.name}`}>
            <button type="button" disabled={busy} onClick={() => onChange(line.quantity - 1)} aria-label={line.quantity <= 1 ? `Remove ${line.meal.name}` : "Decrease quantity"} className="w-9 sm:w-10 h-full rounded-full flex items-center justify-center text-[#12865F] hover:bg-[#12865F]/10 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-[#12865F]">
              {line.quantity <= 1 ? <Trash2 size={15} /> : <Minus size={16} />}
            </button>
            <span className="min-w-6 text-center font-extrabold text-[#0C4A38] tabular-nums" aria-live="polite">{busy ? "…" : line.quantity}</span>
            <button type="button" disabled={busy || line.quantity >= MAX_QTY || unavailable} onClick={() => onChange(line.quantity + 1)} aria-label="Increase quantity" className="w-9 sm:w-10 h-full rounded-full flex items-center justify-center text-[#12865F] hover:bg-[#12865F]/10 disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-[#12865F]">
              <Plus size={16} />
            </button>
          </div>
          <p className="font-extrabold text-base sm:text-lg tabular-nums">{inr(line.lineTotal)}</p>
        </div>
      </div>
    </li>
  );
}

function OffersCard({ cart }: { cart: Cart }) {
  const { applyCoupon, removeCoupon, applyCoins, removeCoins } = useCart();
  const [code, setCode] = useState("");
  const [coupons, setCoupons] = useState<Coupon[] | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState<null | "coupon" | "coins">(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [coinsError, setCoinsError] = useState<string | null>(null);

  const itemsTotal = cart.pricing.itemsTotal;
  useEffect(() => {
    let alive = true;
    couponsApi
      .list(itemsTotal)
      .then((c) => alive && setCoupons(c))
      .catch(() => alive && setCoupons([]));
    return () => {
      alive = false;
    };
  }, [itemsTotal]);

  const apply = async (c: string) => {
    const trimmed = c.trim().toUpperCase();
    if (!trimmed) return setCouponError("Enter a coupon code");
    setWorking("coupon");
    setCouponError(null);
    try {
      await applyCoupon(trimmed);
      setCode("");
    } catch (e) {
      setCouponError(errMsg(e, "That coupon could not be applied"));
    } finally {
      setWorking(null);
    }
  };

  const toggleCoins = async (on: boolean) => {
    setWorking("coins");
    setCoinsError(null);
    try {
      await (on ? applyCoins() : removeCoins());
    } catch (e) {
      setCoinsError(errMsg(e));
    } finally {
      setWorking(null);
    }
  };

  const { coins } = cart;
  const coinsApplied = coins.applied > 0;
  const coinsEligible = itemsTotal >= coins.minOrderValue;
  const available = (coupons ?? []).filter((c) => c.isApplicable);
  const listed = showAll ? coupons ?? [] : available.slice(0, 3);

  return (
    <section className={`${card} overflow-hidden`} aria-label="Offers and coins">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="cart-offers-panel"
        className="w-full flex items-center gap-3 p-4 sm:p-5 text-left hover:bg-slate-50/70 transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#12865F]"
      >
        <span className="w-10 h-10 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center shrink-0"><Tag size={18} /></span>
        <span className="min-w-0 flex-1">
          <span className="block font-extrabold">{cart.coupon.code ? `${cart.coupon.code} applied` : "Offers and coins"}</span>
          <span className="block text-xs font-medium text-slate-500 truncate">
            {cart.coupon.code
              ? `You saved ${inr(cart.coupon.discount)}`
              : available.length
                ? `${available.length} ${available.length === 1 ? "offer" : "offers"} available for you`
                : "Have a coupon code? Apply it here"}
          </span>
        </span>
        <ChevronDown size={20} className={`text-slate-400 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <div id="cart-offers-panel" hidden={!open} className="px-4 sm:px-5 pb-5 border-t border-slate-100 pt-4">
      {cart.coupon.code ? (
        <div className="flex items-center gap-3 rounded-2xl bg-[#EEFBF4] p-3">
          <span className="w-10 h-10 rounded-full bg-[#12865F] text-white flex items-center justify-center"><BadgePercent size={18} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold truncate">{cart.coupon.code} applied</p>
            <p className="text-xs font-bold text-[#12865F]">You saved {inr(cart.coupon.discount)}</p>
          </div>
          <button type="button" disabled={working === "coupon"} onClick={async () => { setWorking("coupon"); try { await removeCoupon(); } catch (e) { setCouponError(errMsg(e)); } finally { setWorking(null); } }} className="text-sm font-extrabold text-red-600 hover:underline">
            Remove
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); void apply(code); }}>
          <div className="flex gap-2">
            <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Enter coupon code" aria-label="Coupon code" maxLength={30} className={`${inputCls} !py-2.5 uppercase`} />
            <button type="submit" disabled={working === "coupon"} className={`${btnPrimary} !h-[46px] !px-5`}>
              {working === "coupon" ? <Spinner className="w-4 h-4" /> : "Apply"}
            </button>
          </div>
          {cart.coupon.invalidReason ? <InlineError>{cart.coupon.invalidReason}</InlineError> : null}
        </form>
      )}
      <InlineError>{couponError}</InlineError>

      {!cart.coupon.code && coupons === null ? <Skeleton className="h-14 mt-3" /> : null}
      {!cart.coupon.code && listed.length ? (
        <ul className="mt-3 grid gap-2">
          {listed.map((c) => (
            <li key={c.code} className="flex items-center gap-3 rounded-xl border border-dashed border-[#12865F]/40 bg-[#F7FDF9] p-3">
              <div className="min-w-0 flex-1">
                <p className="font-extrabold text-sm">{c.code}</p>
                <p className="text-xs text-slate-500 font-medium truncate">{c.title}</p>
                {!c.isApplicable ? <p className="text-xs font-bold text-amber-700 mt-0.5">Add {inr(c.amountNeeded)} more to use this</p> : null}
              </div>
              <button type="button" disabled={!c.isApplicable || working === "coupon"} onClick={() => void apply(c.code)} className="text-sm font-extrabold text-[#12865F] disabled:text-slate-300">
                Apply
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!cart.coupon.code && (coupons?.length ?? 0) > listed.length ? (
        <button type="button" onClick={() => setShowAll(true)} className="mt-2 text-sm font-bold text-slate-500 hover:text-[#12865F] inline-flex items-center gap-1">
          See all offers <ChevronRight size={14} />
        </button>
      ) : null}

      <div className="border-t border-slate-100 my-4" />
      <div className="flex items-center gap-3">
        <span className="w-10 h-10 rounded-full bg-[#FFF6D6] text-[#B7791F] flex items-center justify-center shrink-0"><Coins size={18} /></span>
        <div className="min-w-0 flex-1">
          <p className="font-extrabold text-sm">{coinsApplied ? `${coins.applied} FreshBhoj Coins applied` : `FreshBhoj Coins (${coins.balance})`}</p>
          <p className="text-xs text-slate-500 font-medium">
            {coinsApplied
              ? `You saved ${inr(coins.discount)}`
              : !coinsEligible
                ? `Add ${inr(coins.minOrderValue - itemsTotal)} more to use your coins`
                : coins.maxRedeemable <= 0
                  ? "Refer a friend to earn coins"
                  : `Use up to ${coins.maxRedeemable} coins on this order`}
          </p>
        </div>
        {coinsApplied ? (
          <button type="button" disabled={working === "coins"} onClick={() => void toggleCoins(false)} className="text-sm font-extrabold text-red-600 hover:underline">Remove</button>
        ) : coinsEligible && coins.maxRedeemable > 0 ? (
          <button type="button" disabled={working === "coins"} onClick={() => void toggleCoins(true)} className="h-9 px-4 rounded-full bg-[#EEFBF4] text-[#0C4A38] text-sm font-extrabold hover:bg-[#dff6ea] disabled:opacity-60">
            {working === "coins" ? <Spinner className="w-4 h-4" /> : `Apply ${coins.maxRedeemable}`}
          </button>
        ) : null}
      </div>
      {coins.invalidReason ? <InlineError>{coins.invalidReason}</InlineError> : null}
      <InlineError>{coinsError}</InlineError>
      </div>
    </section>
  );
}

/** Signed-out visitors keep their cart; coupons, coins and checkout need an account. */
function GuestSignInCard() {
  return (
    <section className={`${card} p-4 sm:p-5`} aria-label="Sign in to continue">
      <p className="font-extrabold">Sign in to place your order</p>
      <p className="text-sm text-slate-500 font-medium mt-1">Your cart is saved on this device and moves to your account when you sign in. Coupons and FreshBhoj Coins unlock after sign-in.</p>
      <Link href="/signin?next=/cart" className={`${btnPrimary} mt-3 w-full`}>Sign in or sign up</Link>
    </section>
  );
}

/** Server-provided blockers plus our own min-order hint. */
function Blockers({ cart }: { cart: Cart }) {
  const messages = [...cart.checkout.blockers];
  const short = cart.pricing.minOrderValue - cart.pricing.itemsTotal;
  if (short > 0 && !messages.some((m) => /minimum/i.test(m))) messages.unshift(`Minimum order is ${inr(cart.pricing.minOrderValue)}. Add ${inr(short)} more.`);
  if (!messages.length) return null;
  return (
    <ul className="grid gap-2" aria-label="Before you can check out">
      {messages.map((m) => (
        <li key={m} className="flex items-start gap-2 text-sm font-semibold text-red-600 bg-red-50 rounded-2xl px-4 py-3">
          <AlertCircle size={16} className="mt-0.5 shrink-0" /> {m}
        </li>
      ))}
    </ul>
  );
}

function useCanCheckout(cart: Cart) {
  return cart.checkout.canCheckout && cart.pricing.itemsTotal >= cart.pricing.minOrderValue;
}

/** Desktop: inside the sticky summary column. */
function CheckoutButton({ cart, guest }: { cart: Cart; guest: boolean }) {
  const router = useRouter();
  const ok = useCanCheckout(cart);
  if (guest)
    return (
      <div className="hidden lg:block">
        <button type="button" onClick={() => router.push("/signin?next=/cart")} className={`${btnPrimary} w-full !h-14 text-base`}>
          Sign in to checkout · {inr(cart.pricing.totalAmount)} <ChevronRight size={18} />
        </button>
      </div>
    );
  return (
    <div className="hidden lg:block">
      <button type="button" disabled={!ok} onClick={() => router.push("/checkout")} className={`${btnPrimary} w-full !h-14 text-base`}>
        Checkout · {inr(cart.pricing.totalAmount)} <ChevronRight size={18} />
      </button>
    </div>
  );
}

/** Mobile / tablet: sticky bar that floats above the bottom tab bar. */
function MobileCheckoutBar({ cart, guest }: { cart: Cart; guest: boolean }) {
  const router = useRouter();
  const ok = useCanCheckout(cart);
  const go = () => router.push(guest ? "/signin?next=/cart" : "/checkout");
  return (
    <div data-sticky-cta className="lg:hidden fixed inset-x-3 sm:inset-x-6 bottom-[calc(88px+env(safe-area-inset-bottom))] z-30">
      <div className="mx-auto max-w-2xl flex items-center gap-3 rounded-2xl bg-white/95 backdrop-blur p-2.5 pl-3.5 shadow-[0_10px_30px_-8px_rgba(15,23,42,0.35)] ring-1 ring-slate-900/[0.06]">
        <div className="min-w-0 pl-1">
          <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wide">{cart.pricing.isQuoted === false ? "Subtotal" : "Total"}</p>
          <p className="text-lg font-extrabold tabular-nums leading-tight">{inr(cart.pricing.totalAmount)}</p>
        </div>
        <button type="button" disabled={!guest && !ok} onClick={go} className={`${btnPrimary} flex-1 !h-12`}>
          {guest ? "Sign in to checkout" : "Checkout"} <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}

/** "What am I actually eating?" Mirrors the app's CartNutritionCard. Hidden when no item has nutrition data. */
function CartNutritionCard({ cart }: { cart: Cart }) {
  const [targets, setTargets] = useState<FitTargets | null>(null);
  useEffect(() => {
    void Promise.resolve().then(() => setTargets(readStoredTargets()));
  }, []);
  const n = cartNutrition(cart);
  if (n.kcal === 0 && n.proteinG === 0) return null;
  return (
    <section className={`${card} p-4 flex items-center gap-3`} aria-label="Nutrition in your cart">
      <span className="w-9 h-9 rounded-xl bg-[#0F5A42] flex items-center justify-center shrink-0"><Activity size={17} className="text-[#C6F432]" /></span>
      <div className="min-w-0">
        <p className="font-extrabold text-sm">{n.kcal} kcal · {n.proteinG}g protein{n.unknownItems > 0 ? "+" : ""}</p>
        <p className="text-xs text-slate-500 font-medium">{cartVerdict(n, targets)}</p>
      </div>
    </section>
  );
}
