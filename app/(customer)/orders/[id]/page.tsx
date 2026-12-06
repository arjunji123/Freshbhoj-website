"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, FileText, LifeBuoy, MapPin, MessageCircle, Phone, RotateCw, Send, Star, X, XCircle } from "lucide-react";
import { openOrderInvoice, ordersApi, orderChatApi, orderSupportApi, reviewsApi } from "../../../../lib/commerceApi";
import { setCart } from "../../../../lib/useCartCount";
import { CustomerApiError } from "../../../../lib/customerApi";
import type { OrderChatMessage, OrderDetail, OrderSupportThread, OrderTracking, SupportIssueType } from "../../../../lib/commerceTypes";
import { ErrorState, InlineError, Modal, Row, Skeleton, Spinner, StatusPill, Thumb, btnGhost, btnPrimary, card, errMsg, formatDateTime, humanize, inr } from "../../_commerce/ui";

/** Tracking poll: starts fast, backs off while nothing changes (x1.5 up to 60 s), doubles on errors, resets on any change / tab focus, stops once the order is final. */
const POLL_MIN_MS = 10_000;
const POLL_MAX_MS = 60_000;
const CHAT_POLL_MS = 8_000;
const TERMINAL = new Set(["DELIVERED", "CANCELLED"]);

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [live, setLive] = useState<OrderTracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      setOrder(await ordersApi.detail(id));
      setError(null);
    } catch (e) {
      if (e instanceof CustomerApiError && e.status === 404) setNotFound(true);
      setError(errMsg(e, "Could not load this order."));
    }
  }, [id]);

  useEffect(() => {
    let alive = true;
    ordersApi
      .detail(id)
      .then((o) => alive && setOrder(o))
      .catch((e) => {
        if (!alive) return;
        if (e instanceof CustomerApiError && e.status === 404) setNotFound(true);
        setError(errMsg(e, "Could not load this order."));
      });
    return () => {
      alive = false;
    };
  }, [id]);

  // Live tracking: poll with backoff while the order is moving and the tab is visible.
  const status = live?.status ?? order?.status;
  const final = Boolean(status && TERMINAL.has(status));
  useEffect(() => {
    if (!order || final) return;
    let alive = true;
    let delay = POLL_MIN_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let lastKey = "";
    const schedule = () => {
      if (!alive) return;
      timer = setTimeout(() => void tick(), delay);
    };
    const tick = async () => {
      if (!alive) return;
      if (document.visibilityState !== "visible") return schedule();
      try {
        const t = await ordersApi.tracking(id);
        if (!alive) return;
        setLive(t);
        const key = `${t.status}|${t.tracking.currentIndex}|${t.hasUnreadKitchenMessages}`;
        delay = key === lastKey ? Math.min(Math.round(delay * 1.5), POLL_MAX_MS) : POLL_MIN_MS;
        lastKey = key;
        if (TERMINAL.has(t.status)) {
          void loadOrder(); // pull final totals / canReorder / isRated
          return; // terminal: stop polling
        }
      } catch {
        delay = Math.min(delay * 2, POLL_MAX_MS);
      }
      schedule();
    };
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      delay = POLL_MIN_MS;
      if (timer) clearTimeout(timer);
      void tick();
    };
    schedule();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      if (timer) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [id, order, final, loadOrder]);

  useEffect(() => {
    if (order && window.location.hash === "#review") document.getElementById("review")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!order) {
    if (error)
      return (
        <div>
          <BackLink />
          <div className="mt-6"><ErrorState message={notFound ? "We couldn't find that order." : error} onRetry={notFound ? undefined : () => void loadOrder()} /></div>
        </div>
      );
    return (
      <div aria-busy="true">
        <BackLink />
        <Skeleton className="h-10 w-72 mb-6" />
        <div className="grid gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_400px]">
          <div className="grid gap-4"><Skeleton className="h-40" /><Skeleton className="h-72" /></div>
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  // Merge the freshest tracking snapshot over the full order.
  const view: OrderDetail = live ? { ...order, status: live.status, statusLabel: live.statusLabel, canCancel: live.canCancel, tracking: live.tracking, eta: live.eta, refund: live.refund, deliveryPartner: live.deliveryPartner, support: live.support } : order;
  const cancelled = view.tracking.isCancelled || view.status === "CANCELLED";
  const addr = view.address as Record<string, unknown>;
  const addrLine = [addr.line1, addr.line2, addr.locality, [addr.city, addr.pincode].filter(Boolean).join(" - ")].filter((x) => typeof x === "string" && x).join(", ");

  const delivered = view.status === "DELIVERED";
  return (
    <div className="pb-8">
      <BackLink />
      <div className="mb-5 sm:mb-7">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <h1 className="text-[26px] sm:text-3xl font-extrabold tracking-tight">Order #{view.orderNumber}</h1>
          <StatusPill status={view.status} label={view.statusLabel} />
        </div>
        <p className="text-sm sm:text-[15px] text-slate-500 font-medium mt-1">Placed {formatDateTime(view.placedAt)} · {view.kitchen.name}</p>
      </div>

      <div className="grid gap-6 lg:gap-8 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_400px] items-start">
        <div className="grid gap-5 grid-cols-[minmax(0,1fr)]">
          <section className={`${card} overflow-hidden`} aria-label="Order tracking" aria-live="polite">
            <div className={`px-5 sm:px-7 py-5 sm:py-6 flex items-center justify-between gap-4 flex-wrap ${cancelled ? "bg-red-50" : "bg-gradient-to-br from-[#0F5A42] to-[#12865F] text-white"}`}>
              <div className="min-w-0">
                <p className={`text-xs font-extrabold uppercase tracking-wider ${cancelled ? "text-red-400" : "text-white/70"}`}>{cancelled ? "Order status" : delivered ? "Delivered" : view.status === "SCHEDULED" ? "Scheduled for" : "Estimated delivery"}</p>
                <p className={`text-2xl sm:text-3xl font-extrabold mt-1 ${cancelled ? "text-red-700" : ""}`}>{cancelled ? "Cancelled" : delivered ? formatDateTime(view.deliveredAt) : view.status === "SCHEDULED" ? view.eta.rangeLabel : view.eta.rangeLabel}</p>
                {!cancelled && view.eta.text ? <p data-testid="eta-text" className="text-sm text-white/85 font-semibold mt-1">{view.eta.text}</p> : null}
                                {cancelled && view.cancelReason ? <p className="text-sm text-red-600/80 font-medium mt-1">{view.cancelReason}</p> : null}
                {cancelled && view.refund ? <p data-testid="refund-note" className="text-sm text-red-700 font-bold mt-2">{view.refund.label}</p> : null}
              </div>
              {!TERMINAL.has(view.status) ? <span className="inline-flex items-center gap-2 h-8 px-3 rounded-full bg-white/15 text-xs font-bold"><span className="w-2 h-2 rounded-full bg-[#C6F432] motion-safe:animate-pulse" /> Updating live</span> : null}
            </div>
            <div className="px-5 sm:px-7 pt-6 sm:pt-7 pb-2">
              {cancelled ? <CancelledTimeline tracking={view.tracking} /> : <Timeline steps={view.tracking.steps} cancelled={cancelled} />}
            </div>
          </section>

          {view.deliveryPartner ? (
            <section className={`${card} p-4 sm:p-5 flex items-center gap-4`} aria-label="Delivery partner">
              <Thumb src={view.deliveryPartner.photoUrl} size={56} round="rounded-full" />
              <div className="flex-1 min-w-0">
                <p className="font-extrabold truncate">{view.deliveryPartner.name}</p>
                <p className="text-sm text-slate-500 font-medium truncate">Your delivery partner{view.deliveryPartner.vehicleNumber ? ` · ${view.deliveryPartner.vehicleNumber}` : ""}</p>
              </div>
              <a href={`tel:${view.deliveryPartner.phone}`} className={btnGhost}><Phone size={16} /> Call</a>
            </section>
          ) : null}

          <section className={`${card} overflow-hidden`} aria-label="Items">
            <div className="p-4 sm:p-5 flex items-center gap-3 bg-gradient-to-r from-[#F2FBF6] to-white">
              <Thumb src={view.kitchen.logoUrl} size={48} round="rounded-full" />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold truncate">{view.kitchen.name}</p>
                <p className="text-xs text-slate-500 font-semibold">{view.kitchen.locality}</p>
              </div>
              <Link href={`/k/${view.kitchen.slug}`} className="text-sm font-extrabold text-[#12865F] hover:underline shrink-0">View kitchen</Link>
            </div>
            <ul className="divide-y divide-slate-100 px-4 sm:px-5">
              {view.items.map((it) => (
                <li key={it.id} className="flex gap-3.5 sm:gap-4 py-4">
                  <Thumb src={it.image} size={68} round="rounded-2xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold leading-snug">{it.name}</p>
                    {it.customizations.length ? <p className="text-[13px] text-slate-500 font-medium">{it.customizations.map((c) => c.name).join(", ")}</p> : null}
                    {it.specialInstructions ? <p className="text-xs italic text-slate-400">&ldquo;{it.specialInstructions}&rdquo;</p> : null}
                    <p className="text-sm text-slate-500 font-semibold mt-1">{inr(it.unitPrice)} × {it.quantity}</p>
                  </div>
                  <p className="font-extrabold tabular-nums">{inr(it.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </section>

          {delivered ? <ReviewCard order={view} onDone={() => void loadOrder()} /> : null}
          <HelpCard orderId={id} status={view.status} />
          {!cancelled ? <ChatCard orderId={id} kitchenName={view.kitchen.name} unread={live?.hasUnreadKitchenMessages ?? false} active={!TERMINAL.has(view.status)} /> : null}
        </div>

        <aside className="grid gap-5 grid-cols-[minmax(0,1fr)] lg:sticky lg:top-24" aria-label="Order summary">
          <section className={`${card} p-5 sm:p-6`} aria-label="Bill">
            <h2 className="font-extrabold text-lg mb-4">Bill details</h2>
            <div className="grid gap-2.5">
              <Row label="Items total" value={inr(view.pricing.itemsTotal)} />
              {view.pricing.couponDiscount > 0 ? <Row tone="green" label={`Coupon${view.pricing.couponCode ? ` (${view.pricing.couponCode})` : ""}`} value={`- ${inr(view.pricing.couponDiscount)}`} /> : null}
              {view.pricing.coinDiscount > 0 ? <Row tone="green" label={`FreshBhoj Coins (${view.pricing.coinsRedeemed})`} value={`- ${inr(view.pricing.coinDiscount)}`} /> : null}
              <Row label="GST and taxes" value={inr(view.pricing.taxes)} />
              <Row label="Delivery fee" value={view.pricing.deliveryFee ? inr(view.pricing.deliveryFee) : <span className="text-[#12865F] font-extrabold">Free</span>} />
              {view.pricing.tipAmount > 0 ? <Row label="Tip for the kitchen" value={inr(view.pricing.tipAmount)} /> : null}
              <div className="border-t border-dashed border-slate-200 my-1.5" />
              <Row strong label="Total" value={inr(view.pricing.totalAmount)} />
            </div>
            <p className="mt-4 text-xs font-bold text-slate-500 bg-slate-50 rounded-xl px-3 py-2">
              {view.paymentMethod === "COD" ? "Cash on delivery" : humanize(view.paymentMethod)} · {humanize(view.paymentStatus)}
            </p>
          </section>

          <section className={`${card} p-5 sm:p-6`} aria-label="Delivery details">
            <h2 className="font-extrabold text-lg mb-3 flex items-center gap-2"><span className="w-8 h-8 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><MapPin size={16} /></span> Delivery address</h2>
            <p className="text-sm text-slate-600 font-medium leading-relaxed">{addrLine || "Saved address"}</p>
            {view.orderNotes ? <p className="mt-3 text-sm text-slate-500"><span className="font-bold">Your note:</span> {view.orderNotes}</p> : null}
          </section>

          <Actions order={view} onChanged={() => { setLive(null); void loadOrder(); }} />
        </aside>
      </div>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/orders" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mt-1">
      <ArrowLeft size={16} /> All orders
    </Link>
  );
}

function Timeline({ steps, cancelled }: { steps: OrderDetail["tracking"]["steps"]; cancelled: boolean }) {
  return (
    <ol className="relative grid gap-0">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        const active = s.isCurrent && !cancelled && !s.isDone;
        return (
          <li key={s.status} className="flex gap-4" aria-current={s.isCurrent ? "step" : undefined}>
            <div className="flex flex-col items-center">
              <span className="relative flex">
                {active ? <span aria-hidden className="absolute inset-0 rounded-full bg-[#12865F]/30 motion-safe:animate-ping" /> : null}
                <span className={`relative w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-colors ${s.isDone ? "bg-[#12865F] text-white shadow-[0_6px_14px_-6px_rgba(18,134,95,0.8)]" : s.isCurrent ? "bg-white text-[#12865F] ring-[3px] ring-[#12865F]" : "bg-slate-100 text-slate-300"}`}>
                  {s.isDone ? <Check size={18} strokeWidth={3} aria-label="Done" /> : <span className="w-2.5 h-2.5 rounded-full bg-current" />}
                </span>
              </span>
              {!last ? <span className={`w-[3px] rounded-full flex-1 min-h-[30px] my-1 ${s.isDone ? "bg-[#12865F]" : "bg-slate-200"}`} /> : null}
            </div>
            <div className="pb-7 pt-1 min-w-0">
              <p className={`font-extrabold leading-tight ${s.isDone || s.isCurrent ? "text-[#0D1B1E]" : "text-slate-400"}`}>{s.label}</p>
              <p className={`text-sm font-medium mt-0.5 ${s.isDone || s.isCurrent ? "text-slate-500" : "text-slate-300"}`}>{s.description}</p>
              {s.at ? <p className="text-xs font-semibold text-slate-400 mt-1">{formatDateTime(s.at)}</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Actions({ order, onChanged }: { order: OrderDetail; onChanged: () => void }) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState<null | "cancel" | "reorder" | "invoice">(null);
  const [error, setError] = useState<string | null>(null);
  const [reordered, setReordered] = useState<string | null>(null);

  const cancel = async () => {
    setBusy("cancel");
    setError(null);
    try {
      await ordersApi.cancel(order.id, reason.trim() || "Cancelled by customer");
      setCancelOpen(false);
      onChanged();
    } catch (e) {
      setError(errMsg(e, "Could not cancel this order."));
    } finally {
      setBusy(null);
    }
  };

  const reorder = async () => {
    setBusy("reorder");
    setError(null);
    try {
      const r = await ordersApi.reorder(order.id);
      setCart(r.cart);
      setReordered(`${r.addedCount} ${r.addedCount === 1 ? "item" : "items"} added to your cart.${r.skippedItems.length ? ` Skipped (unavailable): ${r.skippedItems.join(", ")}.` : ""}`);
    } catch (e) {
      setError(errMsg(e, "Could not reorder."));
    } finally {
      setBusy(null);
    }
  };

  const invoice = async () => {
    setBusy("invoice");
    setError(null);
    try {
      await openOrderInvoice(order.id);
    } catch (e) {
      setError(errMsg(e, "Could not open the invoice."));
    } finally {
      setBusy(null);
    }
  };

  const wa = order.support.whatsapp?.replace(/\D/g, "");
  return (
    <section className={`${card} p-5 sm:p-6 grid gap-3`} aria-label="Actions">
      {order.status === "DELIVERED" ? (
        <button type="button" onClick={() => void invoice()} disabled={busy === "invoice"} className={btnGhost} data-testid="download-invoice">
          {busy === "invoice" ? <Spinner /> : <FileText size={16} />} Download invoice
        </button>
      ) : null}
      {order.canReorder ? (
        <button type="button" onClick={() => void reorder()} disabled={busy === "reorder"} className={btnPrimary}>
          {busy === "reorder" ? <Spinner /> : <RotateCw size={17} />} Order again
        </button>
      ) : null}
      {reordered ? (
        <p role="status" className="text-sm font-semibold text-[#0C4A38] bg-[#EEFBF4] rounded-2xl px-4 py-3">
          {reordered} <Link href="/cart" className="underline font-extrabold">View cart</Link>
        </p>
      ) : null}
      {order.canCancel ? (
        <button type="button" onClick={() => setCancelOpen(true)} className="inline-flex items-center justify-center gap-2 h-11 rounded-full border border-red-200 text-red-600 font-bold text-sm hover:bg-red-50">
          <XCircle size={16} /> Cancel order
        </button>
      ) : null}
      <div className="grid grid-cols-2 gap-3">
        {wa ? (
          <a href={`https://wa.me/${wa}?text=${encodeURIComponent(`Hi FreshBhoj, I need help with order #${order.orderNumber}`)}`} target="_blank" rel="noopener noreferrer" className={btnGhost}>
            <MessageCircle size={16} /> Support
          </a>
        ) : <span />}
        {order.support.kitchenPhone || order.kitchen.contactPhone ? (
          <a href={`tel:${order.support.kitchenPhone ?? order.kitchen.contactPhone}`} className={btnGhost}><Phone size={16} /> Call kitchen</a>
        ) : null}
      </div>
      <InlineError>{error}</InlineError>

      <Modal open={cancelOpen} onClose={() => setCancelOpen(false)} title="Cancel this order?">
        <p className="text-slate-600 text-sm">{order.status === "SCHEDULED" ? "This order has not been sent to the kitchen yet, so it is free to cancel. Any wallet payment, tip or coins used are returned." : "The kitchen has not started cooking yet. Any wallet payment, tip or coins used are returned."}</p>
        <label htmlFor="cancel-reason" className="block text-sm font-bold text-slate-700 mt-4 mb-1.5">Reason (optional)</label>
        <textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} rows={3} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 resize-none" />
        <InlineError>{error}</InlineError>
        <div className="flex justify-end gap-3 mt-5">
          <button type="button" className={btnGhost} onClick={() => setCancelOpen(false)}>Keep order</button>
          <button type="button" disabled={busy === "cancel"} onClick={() => void cancel()} className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-full bg-red-600 text-white font-extrabold hover:bg-red-700 disabled:opacity-60">
            {busy === "cancel" ? <Spinner /> : null} Cancel order
          </button>
        </div>
      </Modal>
    </section>
  );
}

const TAGS = ["Clean", "Well-packed", "Eco-friendly"];
const RATING_COPY: Record<number, string> = { 1: "What went wrong?", 2: "Below expectations", 3: "It was okay", 4: "Pretty good!", 5: "Loved it!" };

function ReviewCard({ order, onDone }: { order: OrderDetail; onDone: () => void }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [tags, setTags] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  if (order.isRated || done)
    return (
      <section id="review" className={`${card} p-5 flex items-center gap-3`}>
        <span className="w-10 h-10 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center"><Check size={20} /></span>
        <p className="font-extrabold">Thanks for your feedback! It helps others order with confidence.</p>
      </section>
    );

  const submit = async () => {
    if (rating === 0) return setError("Tap a star to rate your meal.");
    setBusy(true);
    setError(null);
    try {
      await reviewsApi.create(order.kitchen.id, { rating, orderId: order.id, mealId: order.items[0]?.mealId ?? undefined, comment: comment.trim() || undefined, tags });
      setDone(true);
      onDone();
    } catch (e) {
      setError(errMsg(e, "Could not submit your review."));
    } finally {
      setBusy(false);
    }
  };

  const shown = hover || rating;
  return (
    <section id="review" className={`${card} p-5 sm:p-6 scroll-mt-28`} aria-label="Rate your order">
      <h2 className="font-extrabold text-lg">How was your meal?</h2>
      <div className="flex items-center gap-1 mt-3" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} className="p-1 rounded-lg focus-visible:outline-2 focus-visible:outline-[#12865F]">
            <Star size={34} className={n <= shown ? "fill-[#FFC21A] text-[#FFC21A]" : "text-slate-300"} />
          </button>
        ))}
        {shown ? <span className="ml-3 text-sm font-bold text-slate-500">{RATING_COPY[shown]}</span> : null}
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        {TAGS.map((t) => (
          <button key={t} type="button" aria-pressed={tags.includes(t)} onClick={() => setTags((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))} className={`h-9 px-4 rounded-full text-sm font-bold transition-colors ${tags.includes(t) ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"}`}>
            {t}
          </button>
        ))}
      </div>
      <label htmlFor="review-comment" className="sr-only">Your review</label>
      <textarea id="review-comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3} placeholder="Tell others what you liked (optional)" className="mt-4 w-full rounded-xl border border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 resize-none placeholder:text-slate-300 placeholder:font-medium" />
      <InlineError>{error}</InlineError>
      <button type="button" onClick={() => void submit()} disabled={busy} className={`${btnPrimary} mt-4`}>
        {busy ? <Spinner /> : null} Submit review
      </button>
    </section>
  );
}

function ChatCard({ orderId, kitchenName, unread, active }: { orderId: string; kitchenName: string; unread: boolean; active: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <section className={`${card} p-4 sm:p-5`} aria-label="Chat with the kitchen">
      <div className="flex items-center gap-3">
        <span className="relative w-11 h-11 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center shrink-0">
          <MessageCircle size={20} />
          {unread && !open ? <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-[#FFC21A] ring-2 ring-white" aria-label="New message" /> : null}
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold truncate">Chat with {kitchenName}</p>
          <p className="text-sm text-slate-500 font-medium">Ask about your order, spice level or delivery.</p>
        </div>
        <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} shrink-0`}>{unread ? "New message" : "Open chat"}</button>
      </div>
      <ChatPanel open={open} onClose={() => setOpen(false)} orderId={orderId} kitchenName={kitchenName} active={active} />
    </section>
  );
}

/** Full-screen sheet on phones, right-hand side panel from sm up. */
function ChatPanel({ open, onClose, orderId, kitchenName, active }: { open: boolean; onClose: () => void; orderId: string; kitchenName: string; active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={`Chat with ${kitchenName}`}>
      <button type="button" aria-label="Close chat" onClick={onClose} className="hidden sm:block absolute inset-0 bg-[#0D1B1E]/40 backdrop-blur-[2px] cursor-default" />
      <div ref={ref} tabIndex={-1} className="fb-rise absolute inset-0 sm:inset-y-0 sm:left-auto sm:right-0 sm:w-[440px] bg-white sm:rounded-l-3xl shadow-2xl flex flex-col outline-none">
        <div className="flex items-center gap-3 px-4 sm:px-5 h-16 shrink-0 border-b border-slate-100">
          <span className="w-10 h-10 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center shrink-0"><MessageCircle size={19} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold truncate leading-tight">{kitchenName}</p>
            <p className="text-xs font-semibold text-slate-400">{active ? "Usually replies within minutes" : "Order chat"}</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close chat" className="w-10 h-10 rounded-full hover:bg-slate-100 flex items-center justify-center focus-visible:outline-2 focus-visible:outline-[#12865F]">
            <X size={20} />
          </button>
        </div>
        <ChatThread orderId={orderId} active={active} />
      </div>
    </div>
  );
}

function ChatThread({ orderId, active }: { orderId: string; active: boolean }) {
  const [messages, setMessages] = useState<OrderChatMessage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const m = await orderChatApi.list(orderId);
        if (alive) {
          setMessages(m);
          setError(null);
        }
      } catch (e) {
        if (alive) setError(errMsg(e, "Could not load messages."));
      }
    };
    void load();
    const t = active ? setInterval(() => document.visibilityState === "visible" && void load(), CHAT_POLL_MS) : undefined;
    return () => {
      alive = false;
      if (t) clearInterval(t);
    };
  }, [orderId, active]);

  useEffect(() => {
    const el = listRef.current;
    if (el && nearBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = async () => {
    const body = draft.trim();
    if (!body) return;
    setSending(true);
    setError(null);
    try {
      const m = await orderChatApi.send(orderId, body);
      nearBottom.current = true;
      setMessages((cur) => [...(cur ?? []), m]);
      setDraft("");
    } catch (e) {
      setError(errMsg(e, "Message not sent."));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - (el.scrollTop + el.clientHeight) < 80;
        }}
        className="flex-1 min-h-0 overflow-y-auto bg-slate-50 p-4 grid content-start gap-2"
        role="log"
        aria-live="polite"
      >
        {messages === null ? <Skeleton className="h-10 w-2/3" /> : messages.length === 0 ? <p className="text-sm text-slate-400 text-center mt-10">No messages yet. Say hello!</p> : null}
        {messages?.map((m) => (
          <div key={m.id} className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm font-medium ${m.sender === "CUSTOMER" ? "justify-self-end bg-[#12865F] text-white rounded-br-md" : "justify-self-start bg-white shadow-sm ring-1 ring-slate-900/5 rounded-bl-md"}`}>
            {m.body}
            <span className={`block text-[10px] mt-1 ${m.sender === "CUSTOMER" ? "text-white/70" : "text-slate-400"}`}>{formatDateTime(m.createdAt)}</span>
          </div>
        ))}
      </div>
      <div className="shrink-0 border-t border-slate-100 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <InlineError>{error}</InlineError>
        <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-2">
          <label htmlFor="chat-draft" className="sr-only">Message</label>
          <input id="chat-draft" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder="Type a message" className="flex-1 min-w-0 rounded-full bg-slate-100 border border-transparent px-5 h-12 text-[15px] font-semibold outline-none focus:bg-white focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10" />
          <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message" className="w-12 h-12 rounded-full bg-[#12865F] text-white flex items-center justify-center disabled:opacity-50 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F]">
            {sending ? <Spinner className="w-4 h-4" /> : <Send size={18} />}
          </button>
        </form>
      </div>
    </>
  );
}

/** Cancelled orders keep the steps they reached, then the cancellation (with its time and reason). */
function CancelledTimeline({ tracking }: { tracking: OrderDetail["tracking"] }) {
  const items = tracking.timeline ?? [];
  return (
    <ol className="relative grid gap-0" aria-label="Order history">
      {items.map((e, i) => {
        const last = i === items.length - 1;
        const isCancel = e.status === "CANCELLED";
        return (
          <li key={`${e.status}-${e.at}-${i}`} className="flex gap-4">
            <div className="flex flex-col items-center">
              <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${isCancel ? "bg-red-100 text-red-600" : "bg-[#12865F] text-white"}`}>
                {isCancel ? <XCircle size={18} aria-label="Cancelled" /> : <Check size={18} strokeWidth={3} aria-label="Done" />}
              </span>
              {!last ? <span className="w-[3px] rounded-full flex-1 min-h-[26px] my-1 bg-slate-200" /> : null}
            </div>
            <div className="pb-6 pt-1 min-w-0">
              <p className={`font-extrabold leading-tight ${isCancel ? "text-red-700" : "text-[#0D1B1E]"}`}>{e.label}</p>
              {e.note ? <p className="text-sm font-medium mt-0.5 text-slate-500 break-words">{e.note}</p> : null}
              <p className="text-xs font-semibold text-slate-400 mt-1">{formatDateTime(e.at)}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** "Get help with this order": opens/continues a support thread linked to the order. Replies from FreshBhoj show here. */
function HelpCard({ orderId, status }: { orderId: string; status: string }) {
  const [thread, setThread] = useState<OrderSupportThread | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [issue, setIssue] = useState<SupportIssueType | "">("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setThread(await orderSupportApi.get(orderId));
      setLoadError(null);
    } catch (e) {
      setLoadError(errMsg(e, "Could not load help for this order."));
    }
  }, [orderId]);
  useEffect(() => {
    void load();
  }, [load]);
  // While a request is open, check for replies every 30 s (paused when the tab is hidden).
  const ticketOpen = thread?.ticket?.status === "OPEN";
  useEffect(() => {
    if (!ticketOpen) return;
    const t = setInterval(() => document.visibilityState === "visible" && void load(), 30_000);
    return () => clearInterval(t);
  }, [ticketOpen, load]);

  if (status === "PENDING_PAYMENT") return null;
  if (!thread && !loadError) return <section className={`${card} p-5`} aria-label="Help" aria-busy="true"><Skeleton className="h-12" /></section>;

  const submit = async () => {
    setError(null);
    if (!thread?.ticket && !issue) return setError("Choose what went wrong.");
    if (message.trim().length < 3) return setError("Tell us a little more so we can help.");
    setBusy(true);
    try {
      const next = thread?.ticket ? await orderSupportApi.reply(orderId, message.trim()) : await orderSupportApi.open(orderId, issue as SupportIssueType, message.trim());
      setThread(next);
      setMessage("");
      setOpen(false);
    } catch (e) {
      setError(errMsg(e, "Could not send your message."));
    } finally {
      setBusy(false);
    }
  };

  const t = thread?.ticket ?? null;
  return (
    <section className={`${card} p-4 sm:p-5`} aria-label="Help with this order" data-testid="help-card">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center shrink-0"><LifeBuoy size={20} /></span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold">{t ? (t.status === "OPEN" ? "Your help request is open" : "Your help request was resolved") : "Get help with this order"}</p>
          <p className="text-sm text-slate-500 font-medium">{t ? "Our team replies here." : "Late, missing or wrong item, quality, or a payment question."}</p>
        </div>
        {thread?.canOpen !== false ? <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className={`${btnGhost} shrink-0`}>{t ? "Reply" : "Get help"}</button> : null}
      </div>
      {loadError ? <InlineError>{loadError}</InlineError> : null}
      {t ? (
        <ul className="mt-4 grid gap-2" aria-label="Help conversation" aria-live="polite">
          {t.messages.map((m) => (
            <li key={m.id} className={`max-w-[88%] rounded-2xl px-4 py-2.5 text-sm font-medium break-words ${m.sender === "CUSTOMER" ? "justify-self-end bg-[#12865F] text-white rounded-br-md" : "justify-self-start bg-slate-50 ring-1 ring-slate-200 rounded-bl-md"}`}>
              <span className={`block text-[10px] font-extrabold uppercase tracking-wide mb-0.5 ${m.sender === "CUSTOMER" ? "text-white/70" : "text-[#12865F]"}`}>{m.sender === "CUSTOMER" ? "You" : "FreshBhoj support"}</span>
              {m.body}
              <span className={`block text-[10px] mt-1 ${m.sender === "CUSTOMER" ? "text-white/70" : "text-slate-400"}`}>{formatDateTime(m.createdAt)}</span>
            </li>
          ))}
          {t.status === "RESOLVED" && t.resolutionNote ? <li className="text-xs font-semibold text-slate-500 bg-slate-50 rounded-xl px-3 py-2">Resolved: {t.resolutionNote}</li> : null}
        </ul>
      ) : null}
      {open ? (
        <div className="mt-4 grid gap-3">
          {!t ? (
            <fieldset>
              <legend className="text-sm font-bold text-slate-700 mb-2">What went wrong?</legend>
              <div className="flex flex-wrap gap-2" role="radiogroup">
                {thread?.issueTypes.map((it) => (
                  <button key={it.value} type="button" role="radio" aria-checked={issue === it.value} onClick={() => setIssue(it.value)} className={`h-10 px-4 rounded-full text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#12865F] ${issue === it.value ? "bg-[#12865F] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"}`}>{it.label}</button>
                ))}
              </div>
            </fieldset>
          ) : null}
          <div>
            <label htmlFor="help-message" className="block text-sm font-bold text-slate-700 mb-1.5">{t ? "Your message" : "Tell us more"}</label>
            <textarea id="help-message" value={message} onChange={(e) => setMessage(e.target.value)} maxLength={1000} rows={3} className="w-full rounded-xl border border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 resize-none" />
            <p className="text-xs text-slate-400 text-right mt-1">{message.length}/1000</p>
          </div>
          <InlineError>{error}</InlineError>
          <button type="button" onClick={() => void submit()} disabled={busy} className={btnPrimary}>{busy ? <Spinner /> : <Send size={16} />} Send</button>
        </div>
      ) : null}
    </section>
  );
}
