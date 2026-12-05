"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Check, MapPin, MessageCircle, Phone, RotateCw, Send, Star, XCircle } from "lucide-react";
import { ordersApi, orderChatApi, reviewsApi } from "../../../../lib/commerceApi";
import { setCart } from "../../../../lib/useCartCount";
import { CustomerApiError } from "../../../../lib/customerApi";
import type { OrderChatMessage, OrderDetail, OrderTracking } from "../../../../lib/commerceTypes";
import { ErrorState, InlineError, Modal, Row, Skeleton, Spinner, StatusPill, Thumb, btnGhost, btnPrimary, card, errMsg, formatDateTime, humanize, inr } from "../../_commerce/ui";

const POLL_MS = 15_000;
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

  // Live tracking: poll while the order is moving and the tab is visible.
  const status = live?.status ?? order?.status;
  useEffect(() => {
    if (!order || (status && TERMINAL.has(status))) return;
    let alive = true;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const t = await ordersApi.tracking(id);
        if (!alive) return;
        setLive(t);
        if (TERMINAL.has(t.status)) void loadOrder(); // pull final totals / canReorder / isRated
      } catch {
        /* keep the last known state; next tick retries */
      }
    };
    const timer = setInterval(tick, POLL_MS);
    const onVisible = () => void tick();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [id, order, status, loadOrder]);

  useEffect(() => {
    if (order && window.location.hash === "#review") document.getElementById("review")?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [order?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!order) {
    if (error)
      return (
        <div>
          <BackLink />
          <ErrorState message={notFound ? "We couldn't find that order." : error} onRetry={notFound ? undefined : () => void loadOrder()} />
        </div>
      );
    return (
      <div aria-busy="true">
        <BackLink />
        <Skeleton className="h-10 w-72 mb-6" />
        <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
          <div className="grid gap-4"><Skeleton className="h-40" /><Skeleton className="h-72" /></div>
          <Skeleton className="h-80" />
        </div>
      </div>
    );
  }

  // Merge the freshest tracking snapshot over the full order.
  const view: OrderDetail = live ? { ...order, status: live.status, statusLabel: live.statusLabel, canCancel: live.canCancel, tracking: live.tracking, eta: live.eta, deliveryPartner: live.deliveryPartner, support: live.support } : order;
  const cancelled = view.tracking.isCancelled || view.status === "CANCELLED";
  const addr = view.address as Record<string, unknown>;
  const addrLine = [addr.line1, addr.line2, addr.locality, [addr.city, addr.pincode].filter(Boolean).join(" - ")].filter((x) => typeof x === "string" && x).join(", ");

  return (
    <div>
      <BackLink />
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <h1 className="text-2xl lg:text-3xl font-extrabold tracking-tight">Order #{view.orderNumber}</h1>
        <StatusPill status={view.status} label={view.statusLabel} />
        <span className="text-sm text-slate-500 font-semibold">Placed {formatDateTime(view.placedAt)}</span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] items-start">
        <div className="grid gap-5">
          <section className={`${card} p-5 lg:p-6`} aria-label="Order tracking" aria-live="polite">
            <div className="flex items-center justify-between gap-4 flex-wrap mb-5">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-slate-400">{cancelled ? "Order status" : view.status === "DELIVERED" ? "Delivered" : "Estimated delivery"}</p>
                <p className="text-2xl font-extrabold">{cancelled ? "Cancelled" : view.status === "DELIVERED" ? formatDateTime(view.deliveredAt) : view.eta.rangeLabel}</p>
                {view.slot.type === "SCHEDULED" && view.slot.scheduledFor && !cancelled ? <p className="text-sm text-slate-500 font-semibold mt-0.5">Scheduled for {formatDateTime(view.slot.scheduledFor)}</p> : null}
                {cancelled && view.cancelReason ? <p className="text-sm text-slate-500 font-medium mt-0.5">{view.cancelReason}</p> : null}
              </div>
              {!TERMINAL.has(view.status) ? <span className="inline-flex items-center gap-2 text-xs font-bold text-[#12865F]"><span className="w-2 h-2 rounded-full bg-[#12865F] animate-pulse" /> Updating live</span> : null}
            </div>
            <Timeline steps={view.tracking.steps} cancelled={cancelled} />
          </section>

          {view.deliveryPartner ? (
            <section className={`${card} p-5 flex items-center gap-4`} aria-label="Delivery partner">
              <Thumb src={view.deliveryPartner.photoUrl} size={56} />
              <div className="flex-1 min-w-0">
                <p className="font-extrabold">{view.deliveryPartner.name}</p>
                <p className="text-sm text-slate-500 font-medium">Your delivery partner{view.deliveryPartner.vehicleNumber ? ` · ${view.deliveryPartner.vehicleNumber}` : ""}</p>
              </div>
              <a href={`tel:${view.deliveryPartner.phone}`} className={btnGhost}><Phone size={16} /> Call</a>
            </section>
          ) : null}

          <section className={card} aria-label="Items">
            <div className="p-5 border-b border-slate-100 flex items-center gap-3">
              <Thumb src={view.kitchen.logoUrl} size={44} />
              <div className="min-w-0 flex-1">
                <p className="font-extrabold truncate">{view.kitchen.name}</p>
                <p className="text-xs text-slate-500 font-semibold">{view.kitchen.locality}</p>
              </div>
              <Link href={`/k/${view.kitchen.slug}`} className="text-sm font-extrabold text-[#12865F] hover:underline">View kitchen</Link>
            </div>
            <ul className="divide-y divide-slate-100">
              {view.items.map((it) => (
                <li key={it.id} className="flex gap-4 p-5">
                  <Thumb src={it.image} size={64} />
                  <div className="min-w-0 flex-1">
                    <p className="font-extrabold">{it.name}</p>
                    {it.customizations.length ? <p className="text-sm text-slate-500 font-medium">{it.customizations.map((c) => c.name).join(", ")}</p> : null}
                    {it.specialInstructions ? <p className="text-xs italic text-slate-400">&ldquo;{it.specialInstructions}&rdquo;</p> : null}
                    <p className="text-sm text-slate-500 font-semibold mt-1">{inr(it.unitPrice)} × {it.quantity}</p>
                  </div>
                  <p className="font-extrabold tabular-nums">{inr(it.lineTotal)}</p>
                </li>
              ))}
            </ul>
          </section>

          {view.status === "DELIVERED" ? <ReviewCard order={view} onDone={() => void loadOrder()} /> : null}
          {!cancelled ? <ChatCard orderId={id} kitchenName={view.kitchen.name} unread={live?.hasUnreadKitchenMessages ?? false} active={!TERMINAL.has(view.status)} /> : null}
        </div>

        <aside className="grid gap-5 lg:sticky lg:top-[92px]" aria-label="Order summary">
          <section className={`${card} p-5`} aria-label="Bill">
            <h2 className="font-extrabold text-lg mb-4">Bill details</h2>
            <div className="grid gap-2.5">
              <Row label="Items total" value={inr(view.pricing.itemsTotal)} />
              {view.pricing.couponDiscount > 0 ? <Row tone="green" label={`Coupon${view.pricing.couponCode ? ` (${view.pricing.couponCode})` : ""}`} value={`- ${inr(view.pricing.couponDiscount)}`} /> : null}
              {view.pricing.coinDiscount > 0 ? <Row tone="green" label={`FreshBhoj Coins (${view.pricing.coinsRedeemed})`} value={`- ${inr(view.pricing.coinDiscount)}`} /> : null}
              <Row label="GST and taxes" value={inr(view.pricing.taxes)} />
              <Row label="Delivery fee" value={view.pricing.deliveryFee ? inr(view.pricing.deliveryFee) : <span className="text-[#12865F] font-extrabold">Free</span>} />
              <div className="h-px bg-slate-100 my-1" />
              <Row strong label="Total" value={inr(view.pricing.totalAmount)} />
            </div>
            <p className="mt-4 text-xs font-bold text-slate-500 bg-slate-50 rounded-xl px-3 py-2">
              {view.paymentMethod === "COD" ? "Cash on delivery" : humanize(view.paymentMethod)} · {humanize(view.paymentStatus)}
            </p>
          </section>

          <section className={`${card} p-5`} aria-label="Delivery details">
            <h2 className="font-extrabold text-lg mb-3 flex items-center gap-2"><MapPin size={18} className="text-[#12865F]" /> Delivery address</h2>
            <p className="text-sm text-slate-600 font-medium">{addrLine || "Saved address"}</p>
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
    <Link href="/orders" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-500 hover:text-[#12865F] mb-3">
      <ArrowLeft size={16} /> All orders
    </Link>
  );
}

function Timeline({ steps, cancelled }: { steps: OrderDetail["tracking"]["steps"]; cancelled: boolean }) {
  return (
    <ol className="relative grid gap-0">
      {steps.map((s, i) => {
        const last = i === steps.length - 1;
        return (
          <li key={s.status} className="flex gap-4" aria-current={s.isCurrent ? "step" : undefined}>
            <div className="flex flex-col items-center">
              <span className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 border-2 ${s.isDone ? "bg-[#12865F] border-[#12865F] text-white" : s.isCurrent ? "border-[#12865F] bg-[#EEFBF4] text-[#12865F]" : "border-slate-200 bg-white text-slate-300"} ${s.isCurrent && !cancelled && !s.isDone ? "ring-4 ring-[#12865F]/15" : ""}`}>
                {s.isDone ? <Check size={18} strokeWidth={3} /> : <span className="w-2.5 h-2.5 rounded-full bg-current" />}
              </span>
              {!last ? <span className={`w-0.5 flex-1 min-h-[28px] ${s.isDone ? "bg-[#12865F]" : "bg-slate-200"}`} /> : null}
            </div>
            <div className="pb-6">
              <p className={`font-extrabold ${s.isDone || s.isCurrent ? "text-[#0D1B1E]" : "text-slate-400"}`}>{s.label}</p>
              <p className={`text-sm font-medium ${s.isDone || s.isCurrent ? "text-slate-500" : "text-slate-300"}`}>{s.description}</p>
              {s.at ? <p className="text-xs font-semibold text-slate-400 mt-0.5">{formatDateTime(s.at)}</p> : null}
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
  const [busy, setBusy] = useState<null | "cancel" | "reorder">(null);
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

  const wa = order.support.whatsapp?.replace(/\D/g, "");
  return (
    <section className={`${card} p-5 grid gap-3`} aria-label="Actions">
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
        <button type="button" onClick={() => setCancelOpen(true)} className="inline-flex items-center justify-center gap-2 h-11 rounded-full border-2 border-red-200 text-red-600 font-bold text-sm hover:bg-red-50">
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
        <p className="text-slate-600 text-sm">The kitchen has not started cooking yet. Any wallet payment or coins used are returned.</p>
        <label htmlFor="cancel-reason" className="block text-sm font-bold text-slate-700 mt-4 mb-1.5">Reason (optional)</label>
        <textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} rows={3} className="w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#12865F] resize-none" />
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
    <section id="review" className={`${card} p-5 lg:p-6`} aria-label="Rate your order">
      <h2 className="font-extrabold text-lg">How was your meal?</h2>
      <div className="flex items-center gap-1 mt-3" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onMouseEnter={() => setHover(n)} onClick={() => setRating(n)} className="p-1">
            <Star size={34} className={n <= shown ? "fill-[#FFC21A] text-[#FFC21A]" : "text-slate-300"} />
          </button>
        ))}
        {shown ? <span className="ml-3 text-sm font-bold text-slate-500">{RATING_COPY[shown]}</span> : null}
      </div>
      <div className="flex flex-wrap gap-2 mt-4">
        {TAGS.map((t) => (
          <button key={t} type="button" aria-pressed={tags.includes(t)} onClick={() => setTags((c) => (c.includes(t) ? c.filter((x) => x !== t) : [...c, t]))} className={`h-9 px-4 rounded-full border-2 text-sm font-bold ${tags.includes(t) ? "border-[#12865F] bg-[#EEFBF4] text-[#0C4A38]" : "border-slate-200 text-slate-600"}`}>
            {t}
          </button>
        ))}
      </div>
      <label htmlFor="review-comment" className="sr-only">Your review</label>
      <textarea id="review-comment" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} rows={3} placeholder="Tell others what you liked (optional)" className="mt-4 w-full rounded-2xl border-2 border-slate-200 px-4 py-3 text-[15px] font-semibold outline-none focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10 resize-none placeholder:text-slate-300 placeholder:font-medium" />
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
    <section className={`${card} p-5`} aria-label="Chat with the kitchen">
      <div className="flex items-center gap-3">
        <span className="relative w-11 h-11 rounded-full bg-[#EEFBF4] text-[#12865F] flex items-center justify-center">
          <MessageCircle size={20} />
          {unread && !open ? <span className="absolute top-0 right-0 w-3 h-3 rounded-full bg-[#FFC21A] ring-2 ring-white" aria-label="New message" /> : null}
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-extrabold">Chat with {kitchenName}</p>
          <p className="text-sm text-slate-500 font-medium">Ask about your order, spice level or delivery.</p>
        </div>
        <button type="button" onClick={() => setOpen((v) => !v)} className={btnGhost}>{open ? "Hide" : unread ? "New message" : "Open chat"}</button>
      </div>
      {open ? <ChatThread orderId={orderId} active={active} /> : null}
    </section>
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
    <div className="mt-4 border-t border-slate-100 pt-4">
      <div
        ref={listRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          nearBottom.current = el.scrollHeight - (el.scrollTop + el.clientHeight) < 80;
        }}
        className="h-72 overflow-y-auto rounded-2xl bg-slate-50 p-4 grid content-start gap-2"
        role="log"
        aria-live="polite"
      >
        {messages === null ? <Skeleton className="h-10 w-2/3" /> : messages.length === 0 ? <p className="text-sm text-slate-400 text-center my-auto">No messages yet. Say hello!</p> : null}
        {messages?.map((m) => (
          <div key={m.id} className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm font-medium ${m.sender === "CUSTOMER" ? "justify-self-end bg-[#12865F] text-white rounded-br-md" : "justify-self-start bg-white border border-slate-200 rounded-bl-md"}`}>
            {m.body}
            <span className={`block text-[10px] mt-1 ${m.sender === "CUSTOMER" ? "text-white/70" : "text-slate-400"}`}>{formatDateTime(m.createdAt)}</span>
          </div>
        ))}
      </div>
      <InlineError>{error}</InlineError>
      <form onSubmit={(e) => { e.preventDefault(); void send(); }} className="flex gap-2 mt-3">
        <label htmlFor="chat-draft" className="sr-only">Message</label>
        <input id="chat-draft" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={500} placeholder="Type a message" className="flex-1 rounded-full border-2 border-slate-200 px-5 h-12 text-[15px] font-semibold outline-none focus:border-[#12865F] focus:ring-4 focus:ring-[#12865F]/10" />
        <button type="submit" disabled={sending || !draft.trim()} aria-label="Send message" className="w-12 h-12 rounded-full bg-[#12865F] text-white flex items-center justify-center disabled:opacity-50">
          {sending ? <Spinner className="w-4 h-4" /> : <Send size={18} />}
        </button>
      </form>
    </div>
  );
}

