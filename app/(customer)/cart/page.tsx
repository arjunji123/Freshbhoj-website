"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, AlertCircle, BadgeCheck, BadgePercent, ChevronRight, Coins, Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { useCart } from "../../../lib/useCartCount";
import { couponsApi } from "../../../lib/commerceApi";
import type { Cart, CartLine, Coupon } from "../../../lib/commerceTypes";
import { cartNutrition, cartVerdict, readStoredTargets, type FitTargets } from "../../../lib/fitCart";
import Bill from "../_commerce/Bill";
import { EmptyState, ErrorState, FoodDot, InlineError, Modal, PageTitle, Skeleton, Spinner, Thumb, btnGhost, btnPrimary, card, errMsg, inputCls, inr } from "../_commerce/ui";

const MAX_QTY = 20;

export default function CartPage() {
  const { cart, isLoading, error, refresh, setQuantity, clear } = useCart();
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
        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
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
        <EmptyState icon={<ShoppingBag size={36} />} title="Your cart is empty" text="Fresh, macro-counted meals from verified kitchens near you are a tap away." href="/explore" cta="Browse meals" />
      </>
    );

  return (
    <div>
      <PageTitle
        title="Your cart"
        subtitle={`${cart.itemCount} ${cart.itemCount === 1 ? "item" : "items"}${cart.kitchen ? ` from ${cart.kitchen.name}` : ""}`}
        right={
          <button type="button" onClick={() => setConfirmClear(true)} className="inline-flex items-center gap-2 h-10 px-4 rounded-full text-sm font-bold text-red-600 hover:bg-red-50">
            <Trash2 size={16} /> Empty cart
          </button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] items-start">
        <div className="grid gap-4">
          <section className={`${card} overflow-hidden`} aria-label="Items in your cart">
            {cart.kitchen ? (
              <div className="flex items-center gap-3 p-5 border-b border-slate-100">
                <Thumb src={cart.kitchen.logoUrl} size={48} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 font-extrabold truncate">
                    {cart.kitchen.name}
                    {cart.kitchen.isVerified ? <BadgeCheck size={17} className="text-[#12865F] shrink-0" /> : null}
                  </p>
                  <p className="text-sm text-slate-500 font-medium">Delivery in about {cart.kitchen.prepTimeMins + 15} min</p>
                </div>
                {!cart.kitchen.isOpenNow ? <span className="text-xs font-extrabold bg-amber-50 text-amber-700 rounded-full px-3 py-1">Closed now</span> : null}
              </div>
            ) : null}

            <ul className="divide-y divide-slate-100">
              {cart.items.map((line) => (
                <CartRow key={line.id} line={line} busy={busy === line.id} onChange={(q) => void changeQty(line, q)} />
              ))}
            </ul>
            <div className="p-4 border-t border-slate-100">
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

        <aside className="grid gap-4 lg:sticky lg:top-[92px]" aria-label="Order summary">
          <OffersCard cart={cart} />
          <Bill pricing={cart.pricing} couponCode={cart.coupon.code} coinsApplied={cart.coins.applied} />
          <Blockers cart={cart} />
          <CheckoutButton cart={cart} />
        </aside>
      </div>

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
    <li className={`flex gap-4 p-5 ${unavailable ? "opacity-70" : ""}`}>
      <Thumb src={line.meal.image} alt={line.meal.name} size={84} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <FoodDot type={line.meal.foodType} />
          <p className="font-extrabold leading-snug">{line.meal.name}</p>
        </div>
        {line.customizations.length ? (
          <p className="text-sm text-slate-500 font-medium mt-1">
            {line.customizations.map((c) => (c.priceDelta ? `${c.name} (+${inr(c.priceDelta)})` : c.name)).join(", ")}
          </p>
        ) : null}
        {line.specialInstructions ? <p className="text-xs text-slate-400 italic mt-1">&ldquo;{line.specialInstructions}&rdquo;</p> : null}
        {unavailable ? <p className="text-sm font-bold text-red-600 mt-1">No longer available. Remove it to continue.</p> : null}
        <div className="flex items-center justify-between mt-3">
          <div className="inline-flex items-center h-10 rounded-full border-2 border-[#12865F] bg-[#EEFBF4]" role="group" aria-label={`Quantity of ${line.meal.name}`}>
            <button type="button" disabled={busy} onClick={() => onChange(line.quantity - 1)} aria-label={line.quantity <= 1 ? `Remove ${line.meal.name}` : "Decrease quantity"} className="w-10 h-full flex items-center justify-center text-[#12865F] disabled:opacity-50">
              {line.quantity <= 1 ? <Trash2 size={15} /> : <Minus size={16} />}
            </button>
            <span className="w-8 text-center font-extrabold text-[#0C4A38] tabular-nums" aria-live="polite">{busy ? "…" : line.quantity}</span>
            <button type="button" disabled={busy || line.quantity >= MAX_QTY || unavailable} onClick={() => onChange(line.quantity + 1)} aria-label="Increase quantity" className="w-10 h-full flex items-center justify-center text-[#12865F] disabled:opacity-40">
              <Plus size={16} />
            </button>
          </div>
          <p className="font-extrabold text-lg tabular-nums">{inr(line.lineTotal)}</p>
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
    <section className={`${card} p-5`} aria-label="Offers and coins">
      <h2 className="font-extrabold text-lg mb-3">Offers</h2>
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
            <li key={c.code} className="flex items-center gap-3 rounded-2xl border border-dashed border-slate-300 p-3">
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

      <div className="h-px bg-slate-100 my-4" />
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

function CheckoutButton({ cart }: { cart: Cart }) {
  const router = useRouter();
  const ok = cart.checkout.canCheckout && cart.pricing.itemsTotal >= cart.pricing.minOrderValue;
  return (
    <div className={`${card} p-5 flex items-center justify-between gap-4`}>
      <div>
        <p className="text-2xl font-extrabold tabular-nums">{inr(cart.pricing.totalAmount)}</p>
        <p className="text-xs font-bold text-slate-400 uppercase tracking-wide">{cart.pricing.isQuoted === false ? "Subtotal" : "Total to pay"}</p>
      </div>
      <button type="button" disabled={!ok} onClick={() => router.push("/checkout")} className={`${btnPrimary} flex-1 max-w-[220px]`}>
        Checkout <ChevronRight size={18} />
      </button>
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
